import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { requireAccount } from "./auth-helper.js";
import type { VercelRequest, VercelResponse } from "../server/http-types.js";
import { parseBody } from "./validate.js";

const sql = neon(process.env.DATABASE_URL!);
const amount = z.number().positive().max(9999999999.99).multipleOf(0.01);
const id = z.number().int().positive();
const month = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/);
const category = z.enum(["food", "transport", "travel", "shopping", "bills", "health", "other"]);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("budget"), month, category, amount }),
  z.object({ action: z.literal("removeBudget"), month, category }),
  z.object({
    action: z.literal("bill"), id: id.optional(), version: id.optional(), preserveSchedule: z.boolean().optional(), name: z.string().trim().min(1).max(80),
    start: z.iso.date().refine(s => s.startsWith("20")), amount,
    frequency: z.enum(["weekly", "monthly", "yearly"]),
  }),
  z.object({ action: z.literal("removeBill"), id }),
  z.object({ action: z.literal("advance"), id, version: id, walletId: id.optional() }),
]);

let ready: Promise<void> | undefined;
async function init() {
  await sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS monthly_budgets (
      account_id INTEGER REFERENCES accounts(acc_id) ON DELETE CASCADE,
      month TEXT NOT NULL, category TEXT NOT NULL, amount NUMERIC(12,2) NOT NULL,
      PRIMARY KEY (account_id, month, category)
    )`,
    sql`CREATE TABLE IF NOT EXISTS recurring_bills (
      id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(acc_id) ON DELETE CASCADE,
      name TEXT NOT NULL, amount NUMERIC(12,2) NOT NULL, start_date DATE NOT NULL,
      frequency TEXT NOT NULL, occurrence INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1
    )`,
  ]);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const account = await requireAccount(req, res);
    if (!account) return;
    const owner = account.acc_id;
    ready ??= init().catch(error => { ready = undefined; throw error; });
    await ready;
    res.setHeader("Cache-Control", "private, no-store");
    if (req.method === "GET") {
      const [budgets, bills] = await sql.transaction([
        sql`SELECT month, category, amount FROM monthly_budgets WHERE account_id = ${owner} ORDER BY category`,
        sql`SELECT id, name, amount, to_char(start_date, 'YYYY-MM-DD') AS "start", frequency, occurrence, version
            FROM recurring_bills WHERE account_id = ${owner} ORDER BY id`,
      ], { readOnly: true, isolationLevel: "RepeatableRead" });
      return res.status(200).json({ budgets, bills });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const data = parseBody(actionSchema, req.body, res);
    if (!data) return;

    switch (data.action) {
      case "budget":
        await sql`INSERT INTO monthly_budgets (account_id, month, category, amount)
          VALUES (${owner}, ${data.month}, ${data.category}, ${data.amount})
          ON CONFLICT (account_id, month, category) DO UPDATE SET amount = EXCLUDED.amount`;
        break;
      case "removeBudget":
        await sql`DELETE FROM monthly_budgets WHERE account_id = ${owner} AND month = ${data.month} AND category = ${data.category}`;
        break;
      case "bill":
        if (data.id) {
          if (!data.version) return res.status(400).json({ error: "Missing reminder version." });
          const keep = data.preserveSchedule ?? false;
          const changed = await sql`UPDATE recurring_bills SET name = ${data.name}, amount = ${data.amount},
            frequency = ${data.frequency}, start_date = CASE WHEN ${keep} THEN start_date ELSE ${data.start}::date END,
            occurrence = CASE WHEN ${keep} THEN occurrence ELSE 0 END, version = version + 1
            WHERE account_id = ${owner} AND id = ${data.id} AND version = ${data.version} RETURNING id`;
          if (!changed.length) return res.status(409).json({ error: "Reminder changed. Close this form and reopen it." });
        } else {
          await sql`INSERT INTO recurring_bills (account_id, name, amount, start_date, frequency)
            VALUES (${owner}, ${data.name}, ${data.amount}, ${data.start}, ${data.frequency})`;
        }
        break;
      case "removeBill":
        await sql`DELETE FROM recurring_bills WHERE account_id = ${owner} AND id = ${data.id}`;
        break;
      case "advance": {
        // A single statement records the expense and advances one occurrence, even on concurrent clicks.
        const updated = data.walletId ? await sql`
          WITH paid AS (
            UPDATE recurring_bills b SET occurrence = occurrence + 1, version = version + 1
            FROM wallets w WHERE b.account_id = ${owner} AND b.id = ${data.id} AND b.version = ${data.version}
              AND w.account_id = b.account_id AND w.wallet_id = ${data.walletId} AND UPPER(w.status) = 'ACTIVE'
            RETURNING b.name, b.amount, w.name AS wallet_name, w.wallet_id
          )
          INSERT INTO transactions (description, type, wallet_type, wallet_id, category, amount, account_id, dateoftrans)
          SELECT name, 'Expense', wallet_name, wallet_id, 'bills', amount, ${owner}, NOW() FROM paid RETURNING trans_id`
          : await sql`UPDATE recurring_bills SET occurrence = occurrence + 1, version = version + 1
              WHERE account_id = ${owner} AND id = ${data.id} AND version = ${data.version} RETURNING id`;
        if (!updated.length) return res.status(409).json({ error: "This reminder or wallet changed. Refresh and try again." });
        break;
      }
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Planner action failed", error);
    return res.status(500).json({ error: "Planner unavailable. Refresh before retrying." });
  }
}
