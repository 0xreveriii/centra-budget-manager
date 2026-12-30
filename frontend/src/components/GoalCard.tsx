import { Check, ChevronRight, GraduationCap, House, Car, PiggyBank, Plus } from "lucide-react";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";
import { localDate } from "@/lib/planner";
import travel from "@/assets/travel.svg";
import emergency from "@/assets/emergency.svg";
import gadget from "@/assets/gadget.svg";

interface GoalCardProps {
  title: string;
  targetAmount: number;
  currentAmount: number;
  category: string;
  deadline?: string | null;
  onContribute: () => void;
  onView: () => void;
}

function GoalArt({ category }: { category: string }) {
  const image = category === "Travel" ? travel : category === "Emergency" ? emergency : category === "Gadget" ? gadget : null;
  const Icon = category === "Education" ? GraduationCap : category === "Housing" ? House : category === "Vehicle" ? Car : PiggyBank;
  return (
    <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-emerald-700/10 text-emerald-800 sm:h-20 sm:w-26 dark:text-emerald-300" aria-hidden="true">
      {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <Icon size={36} strokeWidth={1.5} />}
    </span>
  );
}

export default function GoalCard({ title, targetAmount, currentAmount, category, deadline, onContribute, onView }: GoalCardProps) {
  const format = useCurrencyFormatter({ minimumFractionDigits: 0 });
  const complete = currentAmount >= targetAmount;
  const percent = complete ? 100 : Math.min(99, Math.round(currentAmount / targetAmount * 100));
  const date = deadline && localDate(deadline.slice(0, 10)).toLocaleDateString("en-PH", { month: "long", year: "numeric" });

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-[18px] border border-outline-variant/60 bg-surface-container-lowest p-4 sm:flex-row sm:items-center sm:gap-6 sm:px-5">
      <button type="button" onClick={onView} className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left sm:gap-5">
        <GoalArt category={category} />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span className="flex items-center gap-1 text-base font-semibold tracking-tight group-hover:underline sm:text-lg">
            {title}<ChevronRight size={15} className="shrink-0" />
          </span>
          <span className="block text-xs text-on-surface-variant">{complete ? "Completed" : date ? "By " + date : category}</span>
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-on-surface/6">
            <span className="block h-full rounded-full bg-[#25846e] transition-[width] dark:bg-emerald-400" style={{ width: percent + "%" }} />
          </span>
          <span className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-xs text-on-surface-variant">
            <span><strong>{format(currentAmount)}</strong> of {format(targetAmount)}</span>
            <strong className="text-emerald-800 dark:text-emerald-300">{percent}%</strong>
          </span>
        </span>
      </button>
      <button type="button" onClick={onContribute} disabled={complete} aria-label={complete ? "Goal complete" : "Add savings to " + title}
        className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-[999px] bg-emerald-700/10 px-4 text-[13px] font-semibold text-emerald-800 enabled:hover:bg-emerald-700/15 pointer-coarse:min-h-11 dark:text-emerald-300">
        {complete ? <><Check size={16} /> Saved</> : <><Plus size={16} /> Add savings</>}
      </button>
    </article>
  );
}
