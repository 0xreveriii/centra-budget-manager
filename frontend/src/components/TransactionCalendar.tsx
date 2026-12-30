import { useMemo } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Transaction } from "@/lib/api";
import { cents, dateKey, dayLabel, localDate, shiftMonth } from "@/lib/planner";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";

export function TransactionCalendar({ transactions, selected, onSelect }: {
  transactions: Transaction[]; selected: string; onSelect: (date: string) => void;
}) {
  const format = useCurrencyFormatter();
  const today = dateKey(new Date());
  const month = selected.slice(0, 7);
  const first = localDate(month);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const anchor = new Date(first);
  anchor.setDate(1 - first.getDay());
  const totals = useMemo(() => {
    const summary = { income: 0, expense: 0, count: 0 };
    const rows = new Map<string, { income: number; expense: number; count: number }>();
    for (const tx of transactions) {
      const key = dateKey(new Date(tx.dateoftrans));
      if (!key.startsWith(month)) continue;
      const day = rows.get(key) ?? { income: 0, expense: 0, count: 0 };
      day.count++;
      if (tx.type === "Income") day.income += cents(tx.amount);
      if (tx.type === "Expense") day.expense += cents(tx.amount);
      rows.set(key, day);
    }
    for (const day of rows.values()) {
      summary.count += day.count;
      summary.income += day.income;
      summary.expense += day.expense;
    }
    return { rows, summary };
  }, [transactions, month]);


  const selectedDay = selected.length === 10;
  const info = selectedDay ? totals.rows.get(selected) : totals.summary;
  const nav = "grid size-9 place-items-center rounded-full transition-colors hover:bg-primary/10 pointer-coarse:size-11";
  return (
    <section aria-label="Transaction calendar" className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest text-on-surface">
      <header className="flex flex-wrap items-center justify-between gap-x-2 bg-linear-to-r from-emerald-500/15 via-teal-400/8 to-sky-400/10 px-2 py-2 sm:px-4">
        <div className="flex items-center">
          <button type="button" className={nav} aria-label="Previous month" onClick={() => onSelect(shiftMonth(month, -1))}><ChevronLeft size={17} /></button>
          <h3 aria-live="polite" className="min-w-28 text-center text-[13px] font-bold sm:min-w-36 sm:text-base">
            {first.toLocaleDateString("en-PH", { month: "long", year: "numeric" })}
          </h3>
          <button type="button" className={nav} aria-label="Next month" onClick={() => onSelect(shiftMonth(month, 1))}><ChevronRight size={17} /></button>
        </div>
        <button type="button" onClick={() => onSelect(today)} className="ml-auto rounded-full border border-primary/15 bg-surface-container-lowest px-3 py-2 text-xs font-semibold text-primary hover:border-primary/50">Today</button>
      </header>
      <div className="grid grid-cols-7 gap-0.5 px-1 pb-2 text-center text-xs sm:gap-1 sm:px-3 sm:pb-3">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d =>
          <span className="py-3 font-semibold text-on-surface-variant" key={d}>{d}</span>)}
        {Array.from({ length: Math.ceil((first.getDay() + daysInMonth) / 7) * 7 }, (_, index) => {
          const date = new Date(anchor);
          date.setDate(anchor.getDate() + index);
          const key = dateKey(date);
          if (!key.startsWith(month)) return <span key={key} className="pt-3 text-on-surface/30">{date.getDate()}</span>;
          const day = totals.rows.get(key);
          const active = key === selected;
          const weekend = date.getDay() === 0 || date.getDay() === 6;
          const net = day ? day.income - day.expense : 0;
          const tint = active ? "border-primary bg-primary/10" : day
            ? net > 0 ? "border-transparent bg-emerald-500/10" : net < 0 ? "border-transparent bg-rose-500/8" : "border-transparent bg-sky-500/10"
            : weekend ? "border-transparent bg-emerald-500/6" : "border-outline-variant/50";
          return (
            <button type="button" key={key} aria-label={dayLabel(key) + ", " + (day?.count ?? 0) + " transactions"}
              aria-current={key === today ? "date" : undefined} aria-pressed={active}
              onClick={() => onSelect(active ? month : key)}
              className={"flex min-h-12 min-w-0 flex-col items-center gap-0.5 rounded-xl border py-1 transition-colors hover:border-primary/60 sm:min-h-16 sm:items-start sm:px-2 " + tint}>
              <span className={"grid size-6 place-items-center rounded-full font-semibold " + (key === today || active ? "bg-primary text-on-primary" : "")}>{date.getDate()}</span>
              {day && <div className="flex w-full items-center justify-center gap-1 sm:justify-start">
                {day.income > 0 && <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />}
                {day.expense > 0 && <span className="size-1.5 shrink-0 rounded-full bg-rose-500" />}
                {!day.income && !day.expense && <span className="size-1.5 shrink-0 rounded-full bg-sky-500" />}
                <span className="hidden truncate text-[11px] font-semibold tabular-nums md:block">
                  {day.income || day.expense ? (net > 0 ? "+" : "") + format(net / 100) : "Transfer"}
                </span>
              </div>}
            </button>
          );
        })}
      </div>
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-outline-variant/60 bg-on-surface/2 px-4 py-3 text-xs" aria-live="polite">
        <strong>{selectedDay ? dayLabel(selected) : "Full month"} · {info?.count ?? 0} {(info?.count === 1) ? "entry" : "entries"}</strong>
        {selectedDay && <button type="button" className="font-semibold text-primary underline underline-offset-2" onClick={() => onSelect(month)}>Show month</button>}
        <div className="flex w-full flex-wrap gap-x-3 gap-y-1 sm:ml-auto sm:w-auto">
          <span className="inline-flex items-center gap-1"><ArrowDownLeft size={15} className="text-emerald-600" /> In {format((info?.income ?? 0) / 100)}</span>
          <span className="inline-flex items-center gap-1"><ArrowUpRight size={15} className="text-rose-500" /> Out {format((info?.expense ?? 0) / 100)}</span>
        </div>
      </footer>
    </section>
  );
}
