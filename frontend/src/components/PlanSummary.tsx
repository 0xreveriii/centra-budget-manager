import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BellRing, CalendarDays, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { usePlan, useTransactions, useWallets } from "@/hooks/use-budget-data";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";
import { dateKey, dayLabel, monthlyPlan, personalInsights } from "@/lib/planner";

export function useMonthlyPlan() {
  const [today, setToday] = useState(() => dateKey(new Date()));
  useEffect(() => {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setToday(dateKey(new Date())), midnight.getTime() - Date.now());
    return () => window.clearTimeout(timer);
  }, [today]);
  const plan = usePlan();
  const { data: transactions, isLoadingError } = useTransactions();
  const { data: wallets } = useWallets();
  const summary = useMemo(() => plan.data && transactions && wallets
    ? monthlyPlan(plan.data, transactions, wallets, today) : null,
    [plan.data, transactions, wallets, today]);
  return { summary, today, plan: plan.data, transactions, wallets, failed: isLoadingError || plan.isLoadingError };
}

export function PlanSummary() {
  const { summary, today } = useMonthlyPlan();
  const format = useCurrencyFormatter();
  if (!summary) return null;
  const { daily, days, reserved, alerts, bills } = summary;
  const reminders = bills.filter(b => b.soon);
  const messages = [
    ...alerts.map(b => b.category + " · " + (b.ratio >= 1 ? "limit reached" : Math.floor(b.ratio * 100) + "% used")),
    ...reminders.map(b => b.name + (b.due < today ? " overdue" : b.due === today ? " due today" : " due " + dayLabel(b.due))),
  ];
  return (
    <Link to="/planner" className="flex flex-wrap items-center gap-2 rounded-2xl sm:gap-4 border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface shadow-sm hover:border-primary">
      <CalendarDays size={22} className="text-primary" />
      <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-2rem)]">
        <div className="text-sm font-semibold">Safe to spend today<span className="sr-only sm:not-sr-only"> · All active wallets</span></div>
        <div className="text-xl font-bold text-primary">{format(daily / 100)}</div>
        <p className="text-xs text-on-surface-variant">{days} days left this month · {format(reserved / 100)} reserved for bills</p>
      </div>
      {messages.length > 0 && (
        <div role="status" className="flex min-w-0 items-center gap-2 rounded-xl bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-900 max-sm:max-w-[68%] dark:bg-amber-950 dark:text-amber-200">
          <BellRing size={17} className="shrink-0" />
          <span className="truncate first-letter:uppercase">{messages[0]}</span>
          {messages.length > 1 && <span>+{messages.length - 1}</span>}
        </div>
      )}
      <span className="ml-auto flex items-center gap-1 text-[13px] font-semibold text-primary">Planner <ArrowUpRight size={16} /></span>
    </Link>
  );
}

export function KwartaInsights({ onAsk }: { onAsk: (message: string) => void }) {
  const { summary, today, transactions } = useMonthlyPlan();
  const format = useCurrencyFormatter();
  if (!summary || !transactions) return null;
  const notes = personalInsights(summary, transactions, today, format);
  return (
    <details className="border-b border-outline-variant bg-surface-container-lowest text-sm text-on-surface">
      <summary className="flex cursor-pointer items-center gap-2 px-5 py-3 font-bold text-primary">
        <Sparkles size={16} /> My monthly insights <span className="ml-auto text-xs font-medium">View details</span>
      </summary>
      <div className="max-h-52 space-y-3 overflow-auto px-5 pb-4">
        {notes.map(note => <p key={note}>{note}</p>)}
        <button className="font-semibold text-primary underline" onClick={event => {
          event.currentTarget.closest("details")?.removeAttribute("open");
          onAsk("Help me plan the rest of the month using these figures. " + notes.join(" "));
        }}>
          Ask Kwarta about my plan
        </button>
      </div>
    </details>
  );
}
