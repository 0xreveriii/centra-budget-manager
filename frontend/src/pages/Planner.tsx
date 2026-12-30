import { PageSkeleton } from "@/components/PageSkeleton";
import { TransactionIcon } from "@/components/TransactionIcon";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { BellRing, ChevronLeft, ChevronRight, Plus, Repeat2, Sparkles, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FinanceSummary } from "@/components/FinanceSummary";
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

const card = "min-w-0 rounded-[18px] border border-outline-variant/60 bg-surface-container-lowest p-4 sm:px-5";
const link = "inline-flex min-h-10 items-center gap-1 text-[13px] font-semibold pointer-coarse:min-h-11 text-emerald-800 hover:underline dark:text-emerald-300";
const button = "inline-flex min-h-10 items-center justify-center gap-1 rounded-full bg-on-surface px-3 py-2 text-sm font-semibold text-surface-container-lowest disabled:opacity-50";
const field = "mt-1 block h-11 md:pointer-fine:h-9 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-base md:text-sm font-medium text-on-surface";
const icon = "inline-flex size-10 pointer-coarse:size-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-low";

export default function Planner() {
  const { summary, today, plan, transactions, wallets, failed } = useMonthlyPlan();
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

  if (failed) return null; // BudgetRealtimeSync provides the retry action.
  if (!summary) return <PageSkeleton variant="planner" label="Loading planner" />;
  const { available, reserved, daily, days, bills } = summary;
  const shortage = Math.max(0, reserved - available);
  return (
    <div className="space-y-4 text-on-surface">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-h1 text-h1">Planner</h1>
        <Link to="/kwarta-ai" className={link}><Sparkles size={16} /> Monthly insights</Link>
      </header>
      <FinanceSummary
        label="Safe to spend today"
        value={money(daily)}
        caption={days === 1 ? "Last day of the month" : days + " days left in " + localDate(today).toLocaleDateString("en-US", { month: "long" })}
      >
        <div><dt>Active wallets</dt><dd>{money(available)}</dd></div>
        <div><dt>Unpaid bills this month</dt><dd>−{money(reserved)}</dd></div>
        <div className={"border-t border-outline-variant/60 pt-3 " + (shortage ? "text-error" : "")}>
          <dt>{shortage ? "Shortfall" : "Left this month"}</dt><dd>{money(Math.abs(available - reserved))}</dd>
        </div>
      </FinanceSummary>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <h2 className="text-lg font-semibold tracking-tight">Monthly budgets</h2>
            {remaining.length > 0 && <button className={link} onClick={() => openEditor({ kind: "budget" })}><Plus size={16} /> Set limit</button>}
          </div>
          <div className="flex items-center text-[13px] text-on-surface-variant">
            <span className="mr-auto">{monthName}</span>
            <button aria-label="Previous month" className={icon} disabled={month === "2000-01"} onClick={() => setMonthChoice(shiftMonth(month, -1))}><ChevronLeft size={17} /></button>
            <button aria-label="Next month" className={icon} disabled={month === "2099-12"} onClick={() => setMonthChoice(shiftMonth(month, 1))}><ChevronRight size={17} /></button>
          </div>
          {!limits.length && <p className="py-8 text-center text-sm text-on-surface-variant">No limits set for {monthName}.</p>}
          {limits.map(limit => (
            <button key={limit.category} className="group block w-full rounded-lg py-3 text-left" aria-label={"Edit " + limit.category + " budget"} onClick={() => openEditor({ kind: "budget", limit })}>
              <span className="flex flex-wrap items-center justify-between gap-1">
                <span className="flex items-center gap-2 text-sm font-semibold capitalize group-hover:underline"><TransactionIcon category={limit.category} compact />{limit.category}</span>
                <span className={"text-xs " + (limit.ratio >= 1 ? "text-error" : limit.ratio >= 0.8 ? "text-amber-700 dark:text-amber-300" : "text-on-surface-variant")}>
                  {limit.ratio >= 0.8 && <BellRing size={14} className="mr-1 inline" />}
                  {limit.ratio > 1 ? money(limit.spent - limit.limit) + " over" : limit.ratio === 1 ? "Limit reached" : Math.floor(limit.ratio * 100) + "% used"}
                </span>
              </span>
              <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-on-surface/6">
                <span className={"block h-full rounded-full " + (limit.ratio >= 1 ? "bg-error" : limit.ratio >= 0.8 ? "bg-amber-500" : "bg-[#25846e] dark:bg-emerald-400")} style={{ width: Math.min(100, limit.ratio * 100) + "%" }} />
              </span>
              <span className="mt-1.5 block text-xs text-on-surface-variant">{money(limit.spent)} of {money(limit.limit)}</span>
            </button>
          ))}
        </section>

        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <h2 className="text-lg font-semibold tracking-tight">Bills &amp; subscriptions</h2>
            <button className={link} onClick={() => openEditor({ kind: "bill" })}><Plus size={16} /> Add bill</button>
          </div>
          <p className="flex h-10 items-center text-[13px] text-on-surface-variant">{bills.length} recurring {bills.length === 1 ? "bill" : "bills"}</p>
          {!bills.length && <div className="py-8 text-center text-sm text-on-surface-variant"><Repeat2 className="mx-auto mb-2" /> Add a recurring bill to reserve its cost.</div>}
          {bills.map(bill => (
            <button key={bill.id} className="group flex w-full items-center gap-3 rounded-xl py-4 text-left text-sm" onClick={() => openEditor({ kind: "bill", bill })}>
              <time dateTime={bill.due} className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-on-surface/5 text-xs text-on-surface-variant">
                {localDate(bill.due).toLocaleDateString("en-US", { month: "short" })}
                <strong className="text-base leading-5 text-on-surface">{localDate(bill.due).getDate()}</strong>
              </time>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="font-semibold group-hover:underline">{bill.name}</span>
                <span className={"mt-1 block text-xs " + (bill.due < today ? "text-error" : bill.soon ? "text-primary" : "text-on-surface-variant")}>
                  {bill.soon && <BellRing size={13} className="mr-1 inline" />}
                  {bill.due < today ? "Overdue" : bill.due === today ? "Due today" : "Due " + dayLabel(bill.due)} · {bill.frequency}
                </span>
              </span>
              <span className="max-w-[42%] font-semibold [overflow-wrap:anywhere]">{format(Number(bill.amount))}</span>
              <ChevronRight className="shrink-0 text-on-surface-variant" size={15} />
            </button>
          ))}
        </section>
      </div>
      <details className="text-xs leading-6 text-on-surface-variant">
        <summary className="w-fit cursor-pointer">How the daily allowance and reminders work</summary>
        <p>We subtract overdue and upcoming bills through month-end from active balances and divide by the days left, including today. Budgets and goals don’t reserve funds.</p>
        <p>Budget alerts appear at 80% and 100%. Bill reminders start seven days before each due date.</p>
      </details>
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
          {editor.kind === "budget" && editor.limit && (
            <button disabled={save.isPending} className="min-h-10 text-sm text-error" onClick={() => openEditor({ kind: "remove", name: editor.limit!.category + " limit", action: { action: "removeBudget", category: editor.limit!.category, month } })}>Remove limit</button>
          )}
          {editor.kind === "bill" && editor.bill && (
            <div className="flex justify-between">
              <button disabled={save.isPending} className={link} onClick={() => openEditor({ kind: "pay", bill: editor.bill! })}>Mark paid</button>
              <button disabled={save.isPending} className="flex items-center gap-2 text-sm text-error" onClick={() => openEditor({ kind: "remove", name: editor.bill!.name, action: { action: "removeBill", id: editor.bill!.id } })}><Trash2 size={15} /> Remove bill</button>
            </div>
          )}
        </DialogContent>}
      </Dialog>
    </div>
  );
}
