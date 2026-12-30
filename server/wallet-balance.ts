import type { NeonQueryFunction } from '@neondatabase/serverless';

// Shared by wallet reads and balance-checked writes. The description fallback
// supports transfers recorded before Centra stored source and destination IDs.
export function walletBalance(db: NeonQueryFunction<false, false>) {
  return db`(w.initial_balance + COALESCE(SUM(CASE
    WHEN t.type = 'Income' AND t.wallet_id = w.wallet_id THEN t.amount
    WHEN t.type = 'Expense' AND t.wallet_id = w.wallet_id THEN -t.amount
    WHEN t.type = 'Transfer' AND t.transfer_to_wallet_id = w.wallet_id THEN t.amount
    WHEN t.type = 'Transfer' AND t.transfer_from_wallet_id = w.wallet_id THEN -t.amount
    WHEN t.type = 'Transfer' AND t.wallet_id = w.wallet_id AND t.transfer_to_wallet_id IS NULL
      AND (t.description ILIKE 'Transfer from%' OR t.description ILIKE 'Transfer In from%') THEN t.amount
    WHEN t.type = 'Transfer' AND t.wallet_id = w.wallet_id AND t.transfer_from_wallet_id IS NULL
      AND (t.description ILIKE 'Transfer to%' OR t.description ILIKE 'Transfer Out to%') THEN -t.amount
    ELSE 0 END), 0))`;
}

// Evaluate after the wallet row lock so a waiting transfer sees the latest deposits.
export function fundedWallet(db: NeonQueryFunction<false, false>, owner: number, id: number, amount: number) {
  return db`SELECT w.wallet_id, w.name
    FROM wallets w LEFT JOIN transactions t ON t.account_id = w.account_id
    WHERE w.account_id = ${owner} AND w.wallet_id = ${id} AND UPPER(w.status) = 'ACTIVE'
    GROUP BY w.wallet_id
    HAVING ${walletBalance(db)} >= ${amount}`;
}
