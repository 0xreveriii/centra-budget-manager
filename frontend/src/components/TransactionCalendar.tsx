import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Transaction } from "@/lib/api";
import { cents, dateKey, dayLabel, localDate, shiftMonth } from "@/lib/planner";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";

export function TransactionCalendar({ transactions, selected, onSelect }: {
  transactions: Transaction[]; selected: string; onSelect: (date: string) => void;
}) {
  const format = useCurrencyFormatter();
  const today = dateKey(new Date());
  const [month, setMonth] = useState((selected || today).slice(0, 7));
  const first = localDate(month);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const anchor = new Date(first);
  anchor.setDate(1 - first.getDay());
  const totals = useMemo(() => {
    const rows = new Map<string, { income: number; expense: number; count: number }>();
    for (const tx of transactions) {
      const key = dateKey(new Date(tx.dateoftrans));
      const day = rows.get(key) ?? { income: 0, expense: 0, count: 0 };
      day.count++;
      if (tx.type === "Income") day.income += cents(tx.amount);
      if (tx.type === "Expense") day.expense += cents(tx.amount);
      rows.set(key, day);
    }
    return rows;
  }, [transactions]);

  function changeMonth(next: string) {
    setMonth(next);
    onSelect(next);
  }

  const selectedTotals = totals.get(selected);
  return (
    <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-3 text-on-surface sm:p-5">
      <header className="flex flex-wrap items-center gap-0.5 sm:gap-2">
        <button aria-label="Previous month" className="p-2" onClick={() => changeMonth(shiftMonth(month, -1))}><ChevronLeft size={18} /></button>
        <strong className="min-w-28 text-center text-sm sm:min-w-32 sm:text-base">{first.toLocaleDateString("en-PH", { month: "long", year: "numeric" })}</strong>
        <button aria-label="Next month" className="p-2" onClick={() => changeMonth(shiftMonth(month, 1))}><ChevronRight size={18} /></button>
        <button onClick={() => { setMonth(today.slice(0, 7)); onSelect(today); }} className="ml-auto rounded-xl bg-surface-container-low px-2 py-2 text-sm font-semibold text-primary">Today</button>
      </header>
      <div className="my-3 grid grid-cols-7 gap-1 text-center text-xs">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => <span className="py-2 font-semibold" key={d}>{d}</span>)}
        {Array.from({ length: first.getDay() + daysInMonth }, (_, index) => {
          const date = new Date(anchor);
          date.setDate(anchor.getDate() + index);
          const key = dateKey(date);
          if (!key.startsWith(month)) return <div key={key} />;
          const activity = totals.get(key);
          const net = activity ? activity.income - activity.expense : 0;
          return (
            <button key={key} aria-label={dayLabel(key) + ", " + (activity?.count ?? 0) + " transactions"} aria-pressed={key === selected}
              onClick={() => onSelect(key === selected ? month : key)}
              className={"flex min-h-11 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-xl border py-1 sm:min-h-16 " +
                (key === selected ? "border-primary bg-primary text-on-primary" : key === today ? "border-primary text-primary" : "border-transparent bg-surface-container-low hover:border-primary")}>
              <span className="font-bold">{date.getDate()}</span>
              {activity && <>
                <span className="rounded-full bg-current px-1.5 py-0.5 text-[10px] font-semibold"><span className={selected === key ? "text-primary" : "text-surface-container-lowest"}>{activity.count}</span></span>
                <span className="hidden max-w-full truncate xl:block">{net > 0 ? "+" : ""}{format(net / 100)}</span>
              </>}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <strong>{selected.length === 10 ? dayLabel(selected) : "Full month"}</strong>
        {selectedTotals && <span>In {format(selectedTotals.income / 100)} · Out {format(selectedTotals.expense / 100)}</span>}
        {selected.length === 10 && <button className="ml-auto font-bold text-primary underline" onClick={() => onSelect(month)}>Show month</button>}
      </div>
    </section>
  );
}
