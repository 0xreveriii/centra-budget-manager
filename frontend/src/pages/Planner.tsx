import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { BellRing, ChevronLeft, ChevronRight, Pencil, Plus, Repeat2, Sparkles, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMonthlyPlan } from "@/components/PlanSummary";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";
import { useSavePlan } from "@/hooks/use-budget-data";
import { budgetProgress, categories, dayLabel, dueDate, localDate, shiftMonth,
  type Bill, type Category, type Frequency, type Limit, type PlannerAction } from "@/lib/planner";

type Editor =
  | { kind: "budget"; limit?: Limit }
  | { kind: "bill"; bill?: Bill }
  | { kind: "pay"; bill: Bill }
  | { kind: "remove"; name: string; action: PlannerAction };

const card = "min-w-0 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6";
const button = "inline-flex min-h-10 items-center justify-center gap-1 rounded-xl bg-primary px-3 py-2 text-sm font-bold text-on-primary disabled:opacity-50";
const field = "mt-1 block h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-base font-medium text-on-surface";
const icon = "inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-low";

export default function Planner() {
  const { summary, today, plan, transactions, wallets } = useMonthlyPlan();
  const [monthChoice, setMonthChoice] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const save = useSavePlan();
  const format = useCurrencyFormatter();
  const money = (value: number) => format(value / 100);
  const month = monthChoice || today.slice(0, 7);
  const monthName = localDate(month).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const limits = plan && transactions ? budgetProgress(plan, transactions, month) : [];
  const active = wallets?.filter(w => w.status.toUpperCase() === "ACTIVE") ?? [];
  const remaining = categories.filter(category => !limits.some(l => l.category === category));
  const openEditor = (value: Editor) => { save.reset(); setEditor(value); };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || save.isPending) return;
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    let action: PlannerAction;
    if (editor.kind === "budget") {
      action = { action: "budget", amount, month, category: editor.limit?.category ?? form.get("category") as Category };
    } else if (editor.kind === "bill") {
      const preserveSchedule = editor.bill && dueDate(editor.bill) === form.get("start") && editor.bill.frequency === form.get("frequency");
      action = { action: "bill", id: editor.bill?.id, version: editor.bill?.version, preserveSchedule, amount, name: String(form.get("name")),
        start: String(form.get("start")), frequency: form.get("frequency") as Frequency };
    } else if (editor.kind === "pay") {
      action = { action: "advance", id: editor.bill.id, version: editor.bill.version, walletId: Number(form.get("wallet")) || undefined };
    } else action = editor.action;
    save.mutate(action, { onSuccess: () => setEditor(null) });
  }

  if (!summary) return <p role="status" className="text-on-surface-variant">Waiting for planner data…</p>;
  const { available, reserved, daily, days, bills } = summary;
  const shortage = Math.max(0, reserved - available);
  return (
    <div className="space-y-5 text-on-surface">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-h1 text-h1">Planner</h1>
        <Link to="/kwarta-ai" className="flex items-center gap-2 text-sm font-semibold text-primary"><Sparkles size={16} /> My monthly insights</Link>
      </header>
      <section className="rounded-2xl bg-linear-to-br from-[#003527] to-[#09664d] p-6 text-white">
        <div className="grid items-center gap-5 lg:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-emerald-100">Safe to spend today</h2>
            <div className="my-1 text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{money(daily)}</div>
            <p className="text-sm text-emerald-100">Daily estimate for {days} days, including today</p>
          </div>
          <dl className="space-y-2 rounded-xl bg-white/10 p-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><dt>Active balances</dt><dd>{money(available)}</dd></div>
            <div className="flex flex-wrap justify-between gap-2"><dt>Unpaid bills through month-end</dt><dd>−{money(reserved)}</dd></div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-white/25 pt-2 font-bold"><dt>{shortage ? "Shortfall" : "Left this month"}</dt><dd>{money(Math.abs(available - reserved))}</dd></div>
          </dl>
        </div>
        <p className="mt-4 text-xs text-emerald-100">Includes overdue bills and scheduled repeats. Category limits and savings goals don't reserve funds.</p>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Monthly budgets</h2>
            {remaining.length > 0 && <button className={button} onClick={() => openEditor({ kind: "budget" })}><Plus size={16} /> Set limit</button>}
          </div>
          <div className="my-4 flex items-center justify-between rounded-xl bg-surface-container-low">
            <button aria-label="Previous month" className={icon} disabled={month === "2000-01"} onClick={() => setMonthChoice(shiftMonth(month, -1))}><ChevronLeft size={17} /></button>
            <strong className="text-sm">{monthName}</strong>
            <button aria-label="Next month" className={icon} disabled={month === "2099-12"} onClick={() => setMonthChoice(shiftMonth(month, 1))}><ChevronRight size={17} /></button>
          </div>
          <p className="text-sm text-on-surface-variant">Track expenses across all wallets. Alerts appear at 80% and 100% of each limit.</p>
          {!limits.length && <p className="py-8 text-center text-sm text-on-surface-variant">No limits set for {monthName}.</p>}
          {limits.map(limit => (
            <div key={limit.category} className="mt-5">
              <div className="flex items-center justify-between">
                <strong className="capitalize">{limit.category}</strong>
                <div>
                  <button className={icon} aria-label={"Edit " + limit.category} onClick={() => openEditor({ kind: "budget", limit })}><Pencil size={15} /></button>
                  <button className={icon} aria-label={"Remove " + limit.category} onClick={() => openEditor({ kind: "remove", name: limit.category + " limit", action: { action: "removeBudget", category: limit.category, month } })}><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="my-2 h-2 overflow-hidden rounded-full bg-surface-container-high">
                <div className={"h-full rounded-full " + (limit.ratio >= 1 ? "bg-error" : limit.ratio >= 0.8 ? "bg-amber-500" : "bg-primary")} style={{ width: Math.min(100, limit.ratio * 100) + "%" }} />
              </div>
              <div className="flex flex-wrap justify-between gap-1 text-sm">
                <span>{money(limit.spent)} of {money(limit.limit)}</span>
                <strong className={limit.ratio >= 1 ? "text-error" : "text-on-surface"}>
                  {limit.ratio >= 0.8 && <BellRing size={14} className="mr-1 inline" />}
                  {limit.ratio > 1 ? money(limit.spent - limit.limit) + " over" : limit.ratio === 1 ? "Limit reached" : Math.floor(limit.ratio * 100) + "% used"}
                </strong>
              </div>
            </div>
          ))}
        </section>

        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Bills & subscriptions</h2>
            <button className={button} onClick={() => openEditor({ kind: "bill" })}><Plus size={16} /> Add bill</button>
          </div>
          <p className="my-4 text-sm text-on-surface-variant">Reminders appear here and on your dashboard seven days before each due date.</p>
          {!bills.length && <div className="py-8 text-center text-sm text-on-surface-variant"><Repeat2 className="mx-auto mb-2" /> Add a recurring bill to reserve its cost.</div>}
          {bills.map(bill => (
            <div key={bill.id} className="border-t border-outline-variant/60 py-4">
              <div className="flex flex-wrap justify-between gap-2 font-bold [overflow-wrap:anywhere]">
                <span>{bill.name}</span><span>{format(Number(bill.amount))}</span>
              </div>
              <p className={"mt-1 text-sm " + (bill.due < today ? "text-error" : bill.soon ? "font-bold text-primary" : "text-on-surface-variant")}>
                {bill.soon && <BellRing size={14} className="mr-1 inline" />}
                {bill.due < today ? "Overdue since " + dayLabel(bill.due) : bill.due === today ? "Due today" : "Due " + dayLabel(bill.due)} · {bill.frequency}
              </p>
              <div className="mt-2 flex items-center">
                <button className="mr-auto rounded-xl bg-surface-container-low px-3 py-2 text-sm font-semibold text-primary" onClick={() => openEditor({ kind: "pay", bill })}>Mark paid</button>
                <button className={icon} aria-label={"Edit " + bill.name} onClick={() => openEditor({ kind: "bill", bill })}><Pencil size={15} /></button>
                <button className={icon} aria-label={"Remove " + bill.name} onClick={() => openEditor({ kind: "remove", name: bill.name, action: { action: "removeBill", id: bill.id } })}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </section>
      </div>
      <Dialog open={!!editor} onOpenChange={open => { if (!open && !save.isPending) setEditor(null); }}>
        {editor && <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
          <DialogTitle className="pr-8 text-xl font-bold">{editor.kind === "budget" ? "Set monthly limit" : editor.kind === "bill" ? "Recurring bill" : editor.kind === "pay" ? "Mark paid" : "Remove " + editor.name + "?"}</DialogTitle>
          <DialogDescription>{editor.kind === "budget" ? monthName + " · All wallets" : editor.kind === "bill" ? "Choose the next unpaid date. This creates an in-app reminder." : editor.kind === "pay" ? editor.bill.name + " · " + format(Number(editor.bill.amount)) + " due " + dayLabel(dueDate(editor.bill)) : "Past transactions will be kept."}</DialogDescription>
          <form className="space-y-4 text-sm font-semibold" onSubmit={submit}>
            {editor.kind === "budget" && <label className="block">Category
              <select className={field + " capitalize"} name="category" disabled={!!editor.limit}>
                {(editor.limit ? [editor.limit.category] : remaining).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>}
            {editor.kind === "bill" && <>
              <label className="block">Bill name<input className={field} name="name" placeholder="Internet" defaultValue={editor.bill?.name} maxLength={80} required /></label>
              <label className="block">Next due date<input className={field} type="date" name="start" min="2000-01-01" max="2099-12-31" defaultValue={editor.bill ? dueDate(editor.bill) : today} required /></label>
              <label className="block">Repeat<select className={field} name="frequency" defaultValue={editor.bill?.frequency ?? "monthly"}>
                <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
              </select></label>
            </>}
            {(editor.kind === "bill" || editor.kind === "budget") && <label className="block">Amount (PHP)
              <input type="number" className={field} min="0.01" step="0.01" max="9999999999.99" name="amount" defaultValue={editor.kind === "bill" ? editor.bill?.amount : editor.limit?.amount} required />
            </label>}
            {editor.kind === "pay" && <>
              <label className="block">Record this payment<select className={field} required name="wallet" defaultValue="">
                <option value="" disabled>Choose how to record it</option>
                {active.map(w => <option key={w.wallet_id} value={w.wallet_id}>Log expense in {w.name}</option>)}
                <option value="0">Already recorded · Skip expense</option>
              </select></label>
              <p className="font-normal">This records a payment you made. No money is sent. Next due {dayLabel(dueDate(editor.bill, editor.bill.occurrence + 1))}.</p>
            </>}
            {save.error && <p role="alert" className="text-error">{save.error.message}</p>}
            <button type="submit" disabled={save.isPending} className={button + " w-full"}>{save.isPending ? "Saving…" : editor.kind === "remove" ? "Remove" : editor.kind === "pay" ? "Confirm payment record" : "Save"}</button>
          </form>
        </DialogContent>}
      </Dialog>
    </div>
  );
}
