import { Banknote, ChartNoAxesCombined, CreditCard, Landmark, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const themes = [
  { type: "E-Wallet", icon: Wallet, tone: "bg-blue-500/10 text-blue-600 dark:text-blue-300" },
  { type: "Bank Account", icon: Landmark, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  { type: "Cash", icon: Banknote, tone: "bg-emerald-600/10 text-emerald-700 dark:text-emerald-300" },
  { type: "Credit Card", icon: CreditCard, tone: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300" },
  { type: "Investment", icon: ChartNoAxesCombined, tone: "bg-purple-500/10 text-purple-700 dark:text-purple-300" },
];

export const WALLET_TYPES = themes.map(({ type }) => ({ value: type, label: type }));

export function WalletIdentity({ name, type, status, preview }: {
  name: string;
  type: string;
  status?: string;
  preview?: boolean;
}) {
  const { icon: Icon, tone } = themes.find(theme => theme.type === type) ?? themes[0];
  const archived = status?.toUpperCase() === "ARCHIVED";
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone)}>
        <Icon size={21} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold tracking-tight [overflow-wrap:anywhere]">{name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-normal text-on-surface-variant">
          {type}
          <span className="inline-flex items-center gap-1">
            <span className={cn("size-1.5 rounded-full", archived ? "bg-outline" : "bg-[#25846e]")} />
            {archived ? "Archived" : preview ? "Preview" : "Active"}
          </span>
        </span>
      </span>
    </span>
  );
}

export function WalletCardFace({ name, type, balance, status, formatCurrency, preview, className }: {
  name: string;
  type: string;
  balance: number;
  status?: string;
  formatCurrency: (amount: number) => string;
  preview?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2", className)}>
      <WalletIdentity name={name} type={type} status={status} preview={preview} />
      <span className="font-semibold tabular-nums [overflow-wrap:anywhere]">{formatCurrency(balance)}</span>
    </span>
  );
}
