import {
  ArrowRightLeft, Banknote, BriefcaseBusiness, Car, Ellipsis, Gift, HeartPulse,
  Landmark, PiggyBank, Plane, ReceiptText, ShoppingBag, Undo2, Utensils,
} from "lucide-react";

const styles = {
  food: { icon: Utensils, tone: "bg-orange-500/10 text-orange-700 dark:text-orange-300" },
  transport: { icon: Car, tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  travel: { icon: Plane, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  shopping: { icon: ShoppingBag, tone: "bg-purple-500/10 text-purple-700 dark:text-purple-300" },
  bills: { icon: ReceiptText, tone: "bg-blue-500/10 text-blue-700 dark:text-blue-300" },
  health: { icon: HeartPulse, tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300" },
  other: { icon: Ellipsis, tone: "bg-on-surface/5 text-on-surface-variant" },
  salary: { icon: Banknote, tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  bonus: { icon: Gift, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  freelance: { icon: BriefcaseBusiness, tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
  refund: { icon: Undo2, tone: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300" },
  savings: { icon: PiggyBank, tone: "bg-teal-500/10 text-teal-700 dark:text-teal-300" },
  other_income: { icon: Landmark, tone: "bg-on-surface/5 text-on-surface-variant" },
  transfer: { icon: ArrowRightLeft, tone: "bg-on-surface/5 text-on-surface-variant" },
};

type CategoryKey = keyof typeof styles;
const aliases: [RegExp, CategoryKey][] = [
  [/\b(food|dining|lunch|grocer(?:y|ies)|coffee|restaurant)\b/, "food"],
  [/\b(transpo(?:rt(?:ation)?)?|commute|grab|gas|fuel|taxi|jeepney|fare|mrt|lrt|bus|angkas)\b/, "transport"],
  [/\b(travel|trip|flight)\b/, "travel"],
  [/\b(bills?|electric(?:ity)?|internet|subscriptions?|netflix)\b/, "bills"],
  [/\b(shopping|game)\b/, "shopping"],
  [/\b(health|gym|pharmacy)\b/, "health"],
  [/\b(salary|income|cash|money)\b/, "salary"],
  [/\bbonus\b/, "bonus"],
  [/\brefund\b/, "refund"],
  [/\bfreelance\b/, "freelance"],
  [/\bsavings\b/, "savings"],
];

export function getTransactionStyle(
  category: string | null | undefined,
  description: string | null | undefined,
  type: string,
) {
  if (type.toLowerCase() === "transfer") return category === "savings" ? styles.savings : styles.transfer;
  const key = category?.trim().toLowerCase().replaceAll(" ", "_");

  // A saved category always wins. Only infer from descriptions for older, uncategorized rows.
  if (key && Object.hasOwn(styles, key)) return styles[key as CategoryKey];
  const source = (key || description || "").toLowerCase().replaceAll("_", " ");
  const alias = aliases.find(([pattern]) => pattern.test(source));
  return alias ? styles[alias[1]] : type.toLowerCase() === "income" ? styles.other_income : styles.other;
}
