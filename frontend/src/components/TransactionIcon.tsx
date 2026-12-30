import { getTransactionStyle } from "@/lib/transaction-style";

interface TransactionIconProps {
  category?: string | null;
  description?: string | null;
  type?: string;
  compact?: boolean;
}

export function TransactionIcon({ category, description, type = "Expense", compact }: TransactionIconProps) {
  const { icon: Icon, tone } = getTransactionStyle(category, description, type);
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-[50%] ${compact ? "size-7" : "size-9"} ${tone}`}
    >
      <Icon size={compact ? 16 : 18} strokeWidth={1.8} />
    </span>
  );
}
