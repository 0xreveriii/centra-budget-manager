import test from "node:test";
import assert from "node:assert/strict";
import { budgetProgress, monthlyPlan, personalInsights, dueDate, localDate, shiftMonth } from "../src/lib/planner.ts";
import { parseReceipt } from "../src/lib/receipt.ts";

const bill = { id: 1, name: "Rent", amount: "300.00", start: "2024-01-31", frequency: "monthly", occurrence: 0 };
const plan = { bills: [bill], budgets: [{ category: "food", amount: "100", month: "2024-02" }] };
const wallets = [{ status: "ACTIVE", calculated_balance: "1000.01" }, { status: "ARCHIVED", calculated_balance: "8000" }];
const tx = { type: "Expense", category: "Food", amount: "80", dateoftrans: localDate("2024-02-10").toISOString() };

test("recurrences clamp to February and recover their original day", () => {
  assert.equal(dueDate(bill, 1), "2024-02-29");
  assert.equal(dueDate(bill, 2), "2024-03-31");
  const yearly = { ...bill, start: "2024-02-29", frequency: "yearly" };
  assert.equal(dueDate(yearly, 1), "2025-02-28");
  assert.equal(dueDate(yearly, 4), "2028-02-29");
  assert.equal(shiftMonth("2024-01", -1), "2023-12");
});

test("daily estimate includes overdue and current occurrences, excludes archived funds and rounds down", () => {
  const result = monthlyPlan(plan, [tx], wallets, "2024-02-27");
  assert.equal(result.days, 3);
  assert.equal(result.available, 100001);
  assert.equal(result.reserved, 60000);
  assert.equal(result.daily, 13333);
  assert.equal(result.alerts.length, 1);
  assert.equal(result.bills[0].soon, true);
  assert.equal(monthlyPlan(plan, [], [], "2024-02-27").daily, 0);
});

test("weekly bills reserve every occurrence through the final day and preview next month", () => {
  const weekly = { ...bill, start: "2024-02-01", frequency: "weekly", occurrence: 2 };
  assert.equal(monthlyPlan({ ...plan, bills: [weekly] }, [], wallets, "2024-02-15").reserved, 90000);
  const next = monthlyPlan({ ...plan, bills: [{ ...weekly, occurrence: 5 }] }, [], wallets, "2024-02-29");
  assert.equal(next.reserved, 0);
  assert.equal(next.bills[0].soon, true);
});

test("limits exclude transfers, income and previous months, and update at alert thresholds", () => {
  const previous = { ...tx, dateoftrans: localDate("2024-01-10").toISOString() };
  const progress = budgetProgress(plan, [tx, previous, { ...tx, type: "Income" }, { ...tx, type: "Transfer" }], "2024-02");
  assert.equal(progress[0].ratio, 0.8);
  assert.equal(monthlyPlan(plan, [{ ...tx, amount: "79.99" }], wallets, "2024-02-27").alerts.length, 0);
  const full = monthlyPlan(plan, [{ ...tx, amount: "100" }], wallets, "2024-02-27");
  assert.equal(full.alerts[0].ratio, 1);
  const over = monthlyPlan(plan, [tx, tx], wallets, "2024-02-27");
  const notes = personalInsights(over, [tx, tx, previous], "2024-02-27", String);
  assert.match(notes.join(" "), /60 over budget/);
  assert.match(notes.join(" "), /80 more/);
});

test("receipt parsing prefers amount due over tax, subtotal, cash and change", () => {
  const result = parseReceipt("PUREGOLD\n2024-02-20\nSUBTOTAL 1100.00\nTAX 132.00\nAMOUNT DUE PHP 1,232.00\nCASH 1500.00\nCHANGE 268.00");
  assert.deepEqual(result, { description: "PUREGOLD", amount: "1232.00", date: "2024-02-20", category: "food" });
  assert.equal(parseReceipt("Mercury Drug\nTotal\n179.00").category, "health");
  assert.equal(parseReceipt("Taxi\nFare 90.00").amount, "");
  assert.equal(parseReceipt("No clue").category, "other");
});

test("money moved to a goal affects the allowance without using a category budget", () => {
  const deposit = { ...tx, amount: "80.00", category: "savings", type: "Transfer", savings_goal_id: 7 };
  const funded = [{ status: "ACTIVE", calculated_balance: "920.01" }];
  const result = monthlyPlan(plan, [tx, deposit], funded, "2024-02-27");
  assert.equal(result.available, 92001);
  assert.equal(result.daily, 10667);
  assert.deepEqual(budgetProgress(plan, [tx, deposit], "2024-02"), budgetProgress(plan, [tx], "2024-02"));
});
