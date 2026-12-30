import { fundedWallet } from '../server/wallet-balance.js';
import { neon } from '@neondatabase/serverless';
import { requireAccount } from './auth-helper.js';
import {
  createTransactionSchema,
  deleteTransactionSchema,
  transferFundsSchema,
  updateTransactionSchema,
} from './schemas.js';
import { parseBody } from './validate.js';
import type { VercelRequest, VercelResponse } from '../server/http-types.js';

interface ColumnRow {
  column_name: string;
}

interface RegClassRow {
  reg: string | null;
}

interface WalletRow {
  wallet_id: number;
  name: string;
  status: string | null;
}

const sql = neon(process.env.DATABASE_URL!);
const SCHEMA_CACHE_TTL_MS = 5 * 60 * 1000;

let txSchemaValidatedAt = 0;
let txSchemaValidationPromise: Promise<void> | null = null;

const EXPECTED_TRANSACTION_COLUMNS = [
  'trans_id',
  'description',
  'type',
  'wallet_type',
  'wallet_id',
  'category',
  'transfer_from_wallet_id',
  'transfer_to_wallet_id',
  'savings_goal_id',
  'amount',
  'account_id',
  'dateoftrans'
];

async function getTransactionColumns(): Promise<Set<string>> {
  const cols = await sql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'transactions'
  ` as ColumnRow[];
  return new Set(cols.map(c => String(c.column_name).toLowerCase()));
}

async function createActivityIndexes() {
  await sql.transaction([
    sql`CREATE INDEX IF NOT EXISTS idx_transactions_account_date ON transactions(account_id, dateoftrans DESC, trans_id DESC)`,
    sql`CREATE INDEX IF NOT EXISTS idx_transactions_wallet_id ON transactions(wallet_id)`,
    sql`CREATE INDEX IF NOT EXISTS idx_transactions_transfer_from_wallet_id ON transactions(transfer_from_wallet_id)`,
    sql`CREATE INDEX IF NOT EXISTS idx_transactions_transfer_to_wallet_id ON transactions(transfer_to_wallet_id)`,
  ]);
}

async function ensureTransactionsSchema(): Promise<void> {
  const reg = await sql`SELECT to_regclass('public.transactions') AS reg` as RegClassRow[];
  const exists = Boolean(reg?.[0]?.reg);

  if (!exists) {
    await sql`
      CREATE TABLE IF NOT EXISTS transactions (
        trans_id SERIAL PRIMARY KEY,
        description TEXT NOT NULL,
        type TEXT NOT NULL,
        wallet_type TEXT NOT NULL,
        wallet_id INTEGER REFERENCES wallets(wallet_id),
        category TEXT,
        transfer_from_wallet_id INTEGER REFERENCES wallets(wallet_id),
        transfer_to_wallet_id INTEGER REFERENCES wallets(wallet_id),
        savings_goal_id INTEGER,
        amount NUMERIC(12,2) NOT NULL,
        account_id INTEGER NOT NULL REFERENCES accounts(acc_id),
        dateoftrans TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    return createActivityIndexes();
  }

  const cols = await getTransactionColumns();
  if (!cols.has('savings_goal_id')) {
    await sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS savings_goal_id INTEGER`;
    cols.add('savings_goal_id');
  }
  if (EXPECTED_TRANSACTION_COLUMNS.every(key => cols.has(key))) return createActivityIndexes();

  const tryExec = async (q: Promise<unknown>): Promise<boolean> => {
    try {
      await q;
      return true;
    } catch {
      return false;
    }
  };

  if (!cols.has('trans_id') && cols.has('id')) {
    await tryExec(sql`ALTER TABLE transactions RENAME COLUMN id TO trans_id`);
  }
  if (!cols.has('description') && cols.has('title')) {
    await tryExec(sql`ALTER TABLE transactions RENAME COLUMN title TO description`);
  }
  if (!cols.has('wallet_type') && cols.has('wallet')) {
    await tryExec(sql`ALTER TABLE transactions RENAME COLUMN wallet TO wallet_type`);
  }
  if (!cols.has('dateoftrans') && cols.has('date')) {
    await tryExec(sql`ALTER TABLE transactions RENAME COLUMN date TO dateoftrans`);
  }

  const cols2 = await getTransactionColumns();
  if (!cols2.has('description')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN description TEXT`);
  }
  if (!cols2.has('type')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN type TEXT`);
  }
  if (!cols2.has('wallet_type')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN wallet_type TEXT`);
  }
  if (!cols2.has('amount')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN amount NUMERIC(12,2)`);
  }
  if (!cols2.has('account_id')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN account_id INTEGER REFERENCES accounts(acc_id)`);
  }
  if (!cols2.has('dateoftrans')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN dateoftrans TIMESTAMPTZ`);
  }
  if (!cols2.has('wallet_id')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN wallet_id INTEGER REFERENCES wallets(wallet_id)`);

    await tryExec(sql`
      UPDATE transactions t
      SET wallet_id = w.wallet_id
      FROM wallets w
      WHERE t.wallet_type = w.name AND t.account_id = w.account_id AND t.wallet_id IS NULL
    `);
  }
  if (!cols2.has('category')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN category TEXT`);
  }
  if (!cols2.has('transfer_from_wallet_id')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN transfer_from_wallet_id INTEGER REFERENCES wallets(wallet_id)`);
  }
  if (!cols2.has('transfer_to_wallet_id')) {
    await tryExec(sql`ALTER TABLE transactions ADD COLUMN transfer_to_wallet_id INTEGER REFERENCES wallets(wallet_id)`);
  }

  await tryExec(sql`ALTER TABLE transactions ADD PRIMARY KEY (trans_id)`);
  await tryExec(sql`ALTER TABLE transactions ALTER COLUMN amount TYPE NUMERIC(12,2) USING amount::numeric`);
  await tryExec(sql`ALTER TABLE transactions ALTER COLUMN account_id TYPE INTEGER USING account_id::integer`);
  await tryExec(sql`ALTER TABLE transactions ALTER COLUMN dateoftrans TYPE TIMESTAMPTZ USING dateoftrans::timestamptz`);
  await tryExec(sql`ALTER TABLE transactions ALTER COLUMN trans_id ADD GENERATED BY DEFAULT AS IDENTITY`);
  await createActivityIndexes();
}

async function requireActiveWallet(
  accountId: number,
  walletId: number | null,
  name: string | null,
  res: VercelResponse,
): Promise<WalletRow | null> {
  const rows = walletId != null
    ? await sql`
      SELECT wallet_id, name, status
      FROM wallets
      WHERE account_id = ${accountId} AND wallet_id = ${walletId}
      LIMIT 1
    ` as WalletRow[]
    : await sql`
      SELECT wallet_id, name, status
      FROM wallets
      WHERE account_id = ${accountId} AND LOWER(name) = LOWER(${name})
      LIMIT 1
    ` as WalletRow[];

  const wallet = rows[0];
  if (!wallet) {
    res.status(404).json({ error: 'Wallet not found' });
    return null;
  }
  if (String(wallet.status || '').toUpperCase() !== 'ACTIVE') {
    res.status(400).json({ error: `Wallet "${wallet.name}" is archived` });
    return null;
  }
  return wallet;
}

function normalizeType(value: unknown): string {
  const t = String(value || '').trim();
  if (!t) return '';
  const lower = t.toLowerCase();
  if (lower === 'income' || lower === 'expense' || lower === 'transfer') return lower[0].toUpperCase() + lower.slice(1);
  return t;
}

export async function ensureTransactionsSchemaCached(): Promise<void> {
  const now = Date.now();
  if (now - txSchemaValidatedAt < SCHEMA_CACHE_TTL_MS) return;

  if (!txSchemaValidationPromise) {
    txSchemaValidationPromise = (async () => {
      const existing = await getTransactionColumns();
      if (EXPECTED_TRANSACTION_COLUMNS.every(key => existing.has(key))) {
        txSchemaValidatedAt = Date.now();
        return;
      }
      await ensureTransactionsSchema();
      const cols = await getTransactionColumns();
      const missing = EXPECTED_TRANSACTION_COLUMNS.filter(c => !cols.has(c));
      if (missing.length > 0) {
        throw new Error(`Unsupported transactions schema. Missing: ${missing.join(', ')}`);
      }
      txSchemaValidatedAt = Date.now();
    })();
  }

  try {
    await txSchemaValidationPromise;
  } finally {
    txSchemaValidationPromise = null;
  }
}

export function accountTransactions(db: typeof sql, accountId: number) {
  return db`
    SELECT trans_id, description, type, wallet_type, wallet_id, category, transfer_from_wallet_id, transfer_to_wallet_id, savings_goal_id, amount, account_id, dateoftrans
    FROM transactions
    WHERE account_id = ${accountId}
    ORDER BY dateoftrans DESC, trans_id DESC
  `;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { method } = req;

  try {
    const account = await requireAccount(req, res);
    if (!account) return;

    await ensureTransactionsSchemaCached();

    if (method === 'GET') {
      const rows = await accountTransactions(sql, account.acc_id);
      return res.status(200).json(rows);

    } else if (method === 'POST') {
      const action = String(req.query?.action || '').toLowerCase();

      if (action === 'transfer') {
        const body = parseBody(transferFundsSchema, req.body, res);
        if (!body) return;

        const fromWalletId = body.from_wallet_id;
        const toWalletId = body.to_wallet_id;
        const amountNum = body.amount;

        // Lock both sides in ID order. Read Committed gives the next statement
        // a fresh balance after a concurrent transfer or savings deposit finishes.
        const [walletRows, transferRows] = await sql.transaction([
          sql`SELECT wallet_id, status FROM wallets
              WHERE account_id = ${account.acc_id} AND wallet_id IN (${fromWalletId}, ${toWalletId})
              ORDER BY wallet_id FOR UPDATE`,
          sql`WITH source AS (${fundedWallet(sql, account.acc_id, fromWalletId, amountNum)})
              INSERT INTO transactions (description, type, wallet_type, wallet_id, category,
                transfer_from_wallet_id, transfer_to_wallet_id, amount, account_id, dateoftrans)
              SELECT 'Transfer ' || s.name || ' to ' || d.name, 'Transfer', s.name, s.wallet_id,
                'transfer', s.wallet_id, d.wallet_id, ${amountNum}, d.account_id, NOW()
              FROM source s CROSS JOIN wallets d
              WHERE d.account_id = ${account.acc_id} AND d.wallet_id = ${toWalletId}
                AND UPPER(d.status) = 'ACTIVE'
              RETURNING *`,
        ], { isolationLevel: 'ReadCommitted' });
        if (walletRows.length !== 2) return res.status(404).json({ error: 'One or both wallets not found' });
        if (walletRows.some(row => String(row.status).toUpperCase() !== 'ACTIVE')) {
          return res.status(400).json({ error: 'Choose two active wallets.' });
        }
        if (!transferRows.length) return res.status(400).json({ error: 'Insufficient funds in source wallet.' });

        return res.status(201).json({
          success: true,
          message: 'Transfer completed successfully',
          row: transferRows[0]
        });
      }

      const postBody = parseBody(createTransactionSchema, req.body, res);
      if (!postBody) return;

      const description = String(postBody.description ?? postBody.title ?? '').trim();
      const type = normalizeType(postBody.type);
      const category = String(postBody.category ?? '').trim() || null;
      const amountNum = postBody.amount;

      const wallet = await requireActiveWallet(
        account.acc_id, postBody.wallet_id ?? null, postBody.wallet_type ?? postBody.wallet ?? null, res,
      );
      if (!wallet) return;

      const now = postBody.occurred_at ? new Date(postBody.occurred_at) : new Date();
      if (now.getTime() > Date.now() + 60000) {
        return res.status(400).json({ error: 'Choose today or a past date.' });
      }

      const inserted = await sql`
        INSERT INTO transactions (description, type, wallet_type, wallet_id, category, transfer_from_wallet_id, transfer_to_wallet_id, amount, account_id, dateoftrans)
        VALUES (${description}, ${type}, ${wallet.name}, ${wallet.wallet_id}, ${category}, NULL, NULL, ${amountNum}, ${account.acc_id}, ${now})
        RETURNING trans_id, description, type, wallet_type, wallet_id, category, transfer_from_wallet_id, transfer_to_wallet_id, amount, account_id, dateoftrans
      `;
      return res.status(201).json(inserted[0]);

    } else if (method === 'PUT') {
      const putBody = parseBody(updateTransactionSchema, req.body, res);
      if (!putBody) return;

      const id = putBody.trans_id ?? putBody.id;
      if (!id) return res.status(400).json({ error: 'Transaction ID required' });

      const patchDescription = putBody.description ?? putBody.title ?? null;
      const patchType = putBody.type ? normalizeType(putBody.type) : null;
      const requestedWalletName = putBody.wallet_type ?? putBody.wallet ?? null;
      const requestedWalletId = putBody.wallet_id ?? null;
      const patchCategory = putBody.category ?? null;
      const patchAmount = putBody.amount ?? null;

      let patchWallet = requestedWalletName;
      let patchWalletId = requestedWalletId;
      if (requestedWalletId != null || requestedWalletName != null) {
        const wallet = await requireActiveWallet(account.acc_id, requestedWalletId, requestedWalletName, res);
        if (!wallet) return;
        patchWalletId = wallet.wallet_id;
        patchWallet = wallet.name;
      }

      const updated = await sql`
        UPDATE transactions
        SET description = COALESCE(${patchDescription}, description),
            type = COALESCE(${patchType}, type),
            wallet_type = COALESCE(${patchWallet}, wallet_type),
            wallet_id = COALESCE(${patchWalletId}, wallet_id),
            category = COALESCE(${patchCategory}, category),
            amount = COALESCE(${patchAmount}, amount)
        WHERE trans_id = ${id} AND account_id = ${account.acc_id} AND savings_goal_id IS NULL
        RETURNING trans_id, description, type, wallet_type, wallet_id, category, transfer_from_wallet_id, transfer_to_wallet_id, amount, account_id, dateoftrans
      `;
      if (!updated.length) return res.status(404).json({ error: 'Transaction unavailable. Manage savings from Goals.' });
      return res.status(200).json(updated[0]);

    } else if (method === 'DELETE') {
      const deleteBody = parseBody(deleteTransactionSchema, req.body, res);
      if (!deleteBody) return;

      const id = deleteBody.trans_id ?? deleteBody.id;
      if (!id) return res.status(400).json({ error: 'Transaction ID required' });

      const deleted = await sql`
        DELETE FROM transactions
        WHERE trans_id = ${id} AND account_id = ${account.acc_id} AND savings_goal_id IS NULL
        RETURNING trans_id, description, type, wallet_type, wallet_id, category, transfer_from_wallet_id, transfer_to_wallet_id, amount, account_id, dateoftrans
      `;
      if (!deleted.length) return res.status(404).json({ error: 'Transaction unavailable. Manage savings from Goals.' });
      return res.status(200).json(deleted[0]);

    } else {
      res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
    }
  } catch (err: unknown) {
    console.error('Transactions API error:', {
      method,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined
    });
    res.status(500).json({ error: 'Internal server error' });
  }
}
