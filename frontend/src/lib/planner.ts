import type { Transaction, Wallet } from "./api";

export const categories = ["food", "transport", "travel", "shopping", "bills", "health", "other"] as const;
export type Category = typeof categories[number];
export type Frequency = "weekly" | "monthly" | "yearly";
export type Limit = { month: string; category: Category; amount: string };
export type Bill = {
  id: number; name: string; amount: string; start: string; frequency: Frequency;
  occurrence: number; version: number;
};
export type Plan = { budgets: Limit[]; bills: Bill[] };
export type PlannerAction =
  | { action: "budget"; month: string; category: Category; amount: number }
  | { action: "removeBudget"; month: string; category: Category }
  | { action: "bill"; id?: number; version?: number; preserveSchedule?: boolean; name: string; start: string; frequency: Frequency; amount: number }
  | { action: "removeBill"; id: number }
  | { action: "advance"; id: number; version: number; walletId?: number };

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-");
}

export function localDate(key: string) {
  const [year, month, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function shiftMonth(key: string, delta: number) {
  const date = localDate(key);
  date.setMonth(date.getMonth() + delta, 1);
  return dateKey(date).slice(0, 7);
}

export function dayLabel(key: string) {
  return localDate(key).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}

export function dueDate(bill: Bill, index = bill.occurrence) {
  const date = localDate(bill.start);
  if (bill.frequency === "weekly") date.setDate(date.getDate() + index * 7);
  else {
    // Always use the original day so a February clamp does not move March's bill.
    const day = date.getDate();
    date.setMonth(date.getMonth() + index * (bill.frequency === "yearly" ? 12 : 1), 1);
    date.setMonth(date.getMonth() + 1, 0);
    date.setDate(Math.min(day, date.getDate()));
  }
  return dateKey(date);
}

export const cents = (value: string | number) => Math.round(Number(value) * 100);

export function spendingByCategory(transactions: Transaction[], month: string, through = 31) {
  const amounts = new Map<Category, number>();
  for (const tx of transactions) {
    if (tx.type !== "Expense") continue;
    const date = new Date(tx.dateoftrans);
    if (!dateKey(date).startsWith(month) || date.getDate() > through) continue;
    const key = tx.category?.trim().toLowerCase() as Category;
    const category = categories.includes(key) ? key : "other";
    amounts.set(category, (amounts.get(category) ?? 0) + cents(tx.amount));
  }
  return amounts;
}

export function budgetProgress(plan: Plan, transactions: Transaction[], month: string) {
  const amounts = spendingByCategory(transactions, month);
  return plan.budgets.filter(b => b.month === month).map(b => {
    const spent = amounts.get(b.category) ?? 0;
    const limit = cents(b.amount);
    return { ...b, spent, limit, ratio: spent / limit };
  }).sort((a, b) => b.ratio - a.ratio);
}

export function monthlyPlan(plan: Plan, transactions: Transaction[], wallets: Wallet[], today: string) {
  const month = today.slice(0, 7);
  const end = localDate(month);
  end.setMonth(end.getMonth() + 1, 0);
  const days = end.getDate() - localDate(today).getDate() + 1;
  const soon = localDate(today);
  soon.setDate(soon.getDate() + 7);
  const available = wallets.filter(w => w.status.toUpperCase() === "ACTIVE")
    .reduce((total, w) => total + cents(w.calculated_balance), 0);
  let reserved = 0;
  const bills = plan.bills.map(bill => {
    const due = dueDate(bill);
    for (let i = bill.occurrence; dueDate(bill, i) <= dateKey(end); i++) {
      reserved += cents(bill.amount);
    }
    return { ...bill, due, soon: due <= dateKey(soon) };
  }).sort((a, b) => a.due.localeCompare(b.due));
  const daily = Math.max(0, Math.floor((available - reserved) / days));
  const limits = budgetProgress(plan, transactions, month);
  const alerts = limits.filter(b => b.ratio >= 0.8);
  return { month, available, days, reserved, daily, bills, limits, alerts };
}

export function personalInsights(plan: ReturnType<typeof monthlyPlan>, transactions: Transaction[], today: string,
  format: (amount: number) => string) {
  const money = (amount: number) => format(amount / 100);
  const { month, alerts, available, reserved, bills, daily, days } = plan;
  const day = localDate(today).getDate();
  const current = spendingByCategory(transactions, month, day);
  const previous = spendingByCategory(transactions, shiftMonth(month, -1), day);
  const top = [...current.entries()].sort((a, b) => b[1] - a[1])[0];
  const notes: string[] = [];
  if (alerts.length) {
    const { category, spent, limit } = alerts[0];
    notes.push(spent > limit ? `Your ${category} spending is ${money(spent - limit)} over budget.`
      : `You have ${money(limit - spent)} left for ${category}, or ${money(Math.floor((limit - spent) / days))} per day through month-end.`);
  }
  if (reserved > available && reserved > 0) notes.push(`Unpaid bills through month-end exceed your active balances by ${money(reserved - available)}. Review ${bills[0].name} first.`);
  else if (available > 0) notes.push(`After setting aside ${money(reserved)} for bills, your daily estimate is ${money(daily)} for the next ${days} days, including today.`);
  if (top) {
    const [category, spent] = top;
    const prior = previous.get(category);
    const comparison = prior === undefined ? "" : prior === spent ? " That matches the same point last month."
      : ` That's ${money(Math.abs(spent - prior))} ${spent > prior ? "more" : "less"} than at this point last month.`;
    notes.push(`Your largest spending category this month is ${category} at ${money(spent)}.${comparison}`);
  }
  if (!notes.length) notes.push("Add a funded wallet or record an expense to see your spending patterns here.");
  return notes;
}
