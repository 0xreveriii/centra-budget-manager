import { PlanSummary } from "@/components/PlanSummary";
import { walletHasTransaction } from "@/lib/wallet-activity";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, RefreshCw, WalletCards, ArrowDownLeft, ArrowUpRight, PiggyBank } from "lucide-react";
import { DATE_RANGE_OPTIONS, getDateRangeBounds, type DateRangeOption } from "@/lib/dashboard-period";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  useTransactions,
  useWallets,
  type Transaction,
  type Wallet,
} from "@/hooks/use-budget-data";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { StyledSelect } from "@/components/ui/styled-select";
import { useUiStore } from "@/stores/ui-store";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";
import { PageSkeleton } from "@/components/PageSkeleton";
import { getTransactionStyle } from "@/lib/transaction-style";

const EMPTY_WALLETS: Wallet[] = [];
const EMPTY_TRANSACTIONS: Transaction[] = [];


function formatDisplayName(username?: string | null): string {
  if (!username) return "User";
  const firstName = username.replace(/[_-]+/g, " ").trim().split(/\s+/)[0] || "User";
  return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function periodLabel(range: DateRangeOption, { start, end }: ReturnType<typeof getDateRangeBounds>) {
  const date = (value: Date) => value.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (range === "Day") return date(start);
  if (range === "Week") return date(start) + " – " + date(end);
  if (range === "Month") return start.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  if (range === "Quarter") return "Q" + (1 + start.getMonth() / 3) + " " + start.getFullYear();
  return String(start.getFullYear());
}

function buildCashflowData(
  range: DateRangeOption,
  transactions: Array<{ dateoftrans: string; amount: string; type: string }>,
  start: Date,
  end: Date,
) {
  if (range === "Day") {
    const data = Array.from({ length: 24 }, (_, hour) => ({
      label: new Date(2024, 0, 1, hour).toLocaleTimeString("en-US", { hour: "numeric" }),
      fullLabel: new Date(start.getFullYear(), start.getMonth(), start.getDate(), hour).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
      Income: 0,
      Expenses: 0,
      Net: 0,
    }));

    transactions.forEach((tx) => {
      const txDate = new Date(tx.dateoftrans);
      if (txDate < start || txDate > end) return;
      const bucket = data[txDate.getHours()];
      if (!bucket) return;
      if (tx.type === "Income") bucket.Income += Number(tx.amount);
      if (tx.type === "Expense") bucket.Expenses += Number(tx.amount);
      bucket.Net = bucket.Income - bucket.Expenses;
    });

    return data;
  }

  if (range === "Week") {
    const data = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return {
        label: date.toLocaleDateString("en-US", { weekday: "short" }),
        fullLabel: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        Income: 0,
        Expenses: 0,
        Net: 0,
      };
    });

    transactions.forEach((tx) => {
      const txDate = new Date(tx.dateoftrans);
      if (txDate < start || txDate > end) return;
      const diffDays = (txDate.getDay() - start.getDay() + 7) % 7;
      const bucket = data[diffDays];
      if (!bucket) return;
      if (tx.type === "Income") bucket.Income += Number(tx.amount);
      if (tx.type === "Expense") bucket.Expenses += Number(tx.amount);
      bucket.Net = bucket.Income - bucket.Expenses;
    });

    return data;
  }

  if (range === "Month") {
    const daysInMonth = end.getDate();
    const data = Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      const date = new Date(start.getFullYear(), start.getMonth(), day);
      return {
        label: String(day),
        fullLabel: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        Income: 0,
        Expenses: 0,
        Net: 0,
      };
    });

    transactions.forEach((tx) => {
      const txDate = new Date(tx.dateoftrans);
      if (txDate < start || txDate > end) return;
      const bucket = data[txDate.getDate() - 1];
      if (!bucket) return;
      if (tx.type === "Income") bucket.Income += Number(tx.amount);
      if (tx.type === "Expense") bucket.Expenses += Number(tx.amount);
      bucket.Net = bucket.Income - bucket.Expenses;
    });

    return data;
  }

  if (range === "Quarter") {
    const data = Array.from({ length: 3 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth() + index, 1);
      return {
        label: date.toLocaleDateString("en-US", { month: "short" }),
        fullLabel: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        Income: 0,
        Expenses: 0,
        Net: 0,
      };
    });

    transactions.forEach((tx) => {
      const txDate = new Date(tx.dateoftrans);
      if (txDate < start || txDate > end) return;
      const bucket = data[txDate.getMonth() - start.getMonth()];
      if (!bucket) return;
      if (tx.type === "Income") bucket.Income += Number(tx.amount);
      if (tx.type === "Expense") bucket.Expenses += Number(tx.amount);
      bucket.Net = bucket.Income - bucket.Expenses;
    });

    return data;
  }

  const data = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(start.getFullYear(), index, 1);
    return {
      label: date.toLocaleDateString("en-US", { month: "short" }),
      fullLabel: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      Income: 0,
      Expenses: 0,
      Net: 0,
    };
  });

  transactions.forEach((tx) => {
    const txDate = new Date(tx.dateoftrans);
    if (txDate < start || txDate > end) return;
    const bucket = data[txDate.getMonth()];
    if (!bucket) return;
    if (tx.type === "Income") bucket.Income += Number(tx.amount);
    if (tx.type === "Expense") bucket.Expenses += Number(tx.amount);
    bucket.Net = bucket.Income - bucket.Expenses;
  });

  return data;
}

const Dashboard = () => {
  const { user } = useAuth();
  const showCurrencySymbol = useUiStore((state) => state.showCurrencySymbol);
  const formatCurrency = useCurrencyFormatter();
  const walletQuery = useWallets();
  const transactionQuery = useTransactions();
  const wallets = walletQuery.data ?? EMPTY_WALLETS;
  const transactions = transactionQuery.data ?? EMPTY_TRANSACTIONS;
  const [selectedWalletId, setSelectedWalletId] = useState<string>("all");
  const [selectedDateRange, setSelectedDateRange] = useState<DateRangeOption>("Month");
  const displayName = formatDisplayName(user?.username);

  const selectedWallet = useMemo(() => {
    if (selectedWalletId === "all") return null;
    return wallets.find((wallet) => String(wallet.wallet_id) === selectedWalletId) || null;
  }, [selectedWalletId, wallets]);

  const visibleWallets = useMemo(() => {
    return selectedWallet ? [selectedWallet] : wallets;
  }, [selectedWallet, wallets]);

  const [offset, setOffset] = useState(0);
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const midnight = new Date(today);
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setToday(new Date()), midnight.getTime() - Date.now());
    return () => window.clearTimeout(timer);
  }, [today]);

  const rangeBounds = useMemo(() => getDateRangeBounds(selectedDateRange, offset, today), [selectedDateRange, offset, today]);
  const previous = getDateRangeBounds(selectedDateRange, offset - 1, today);

  const walletActivity = useMemo(() => selectedWallet
    ? transactions.filter((tx) => walletHasTransaction(tx, selectedWallet.wallet_id))
    : transactions, [selectedWallet, transactions]);
  const filteredTransactions = useMemo(() => walletActivity.filter((tx) => {
    const date = new Date(tx.dateoftrans);
    return date >= rangeBounds.start && date <= rangeBounds.end;
  }), [walletActivity, rangeBounds]);

  const prior = { Income: 0, Expense: 0 };
  for (const tx of walletActivity) {
    const date = new Date(tx.dateoftrans);
    if (date >= previous.start && date <= previous.end && (tx.type === "Income" || tx.type === "Expense")) {
      prior[tx.type] += Number(tx.amount);
    }
  }

  const totalBalance = visibleWallets.reduce(
    (sum, wallet) => sum + Number(wallet.calculated_balance || 0),
    0,
  );

  const periodIncome = filteredTransactions
    .filter((tx) => tx.type === "Income")
    .reduce((sum, tx) => sum + Number(tx.amount), 0);

  const periodExpenses = filteredTransactions
    .filter((tx) => tx.type === "Expense")
    .reduce((sum, tx) => sum + Number(tx.amount), 0);

  const netCashFlow = periodIncome - periodExpenses;
  const savingsRate = periodIncome > 0 ? (netCashFlow / periodIncome) * 100 : 0;

  const cashflowData = useMemo(() => {
    return buildCashflowData(selectedDateRange, filteredTransactions, rangeBounds.start, rangeBounds.end);
  }, [selectedDateRange, filteredTransactions, rangeBounds]);

  const topCategories = useMemo(() => {
    const categoryTotals: Record<string, number> = {};
    filteredTransactions
      .filter((tx) => tx.type === "Expense")
      .forEach((tx) => {
        const key = (tx.category || tx.description.split(" ")[0] || "Other").trim() || "Other";
        categoryTotals[key] = (categoryTotals[key] || 0) + Number(tx.amount);
      });

    return Object.entries(categoryTotals)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 4)
      .map(([label, amount]) => {
        const style = getTransactionStyle(label, label, "Expense");
        const percent = periodExpenses > 0 ? Math.round((amount / periodExpenses) * 100) : 0;
        return {
          label,
          amount: formatCurrency(amount),
          icon: style.icon,
          bg: style.iconBg,
          text: style.iconColor,
          percent: String(percent) + "%",
        };
      });
  }, [filteredTransactions, formatCurrency, periodExpenses]);

  const recentTx = [...filteredTransactions]
    .sort((a, b) => new Date(b.dateoftrans).getTime() - new Date(a.dateoftrans).getTime())
    .slice(0, 5);

  useEffect(() => {
    if (
      selectedWalletId !== "all" &&
      !wallets.some((wallet) => String(wallet.wallet_id) === selectedWalletId)
    ) {
      setSelectedWalletId("all");
    }
  }, [selectedWalletId, wallets]);

  const selectedWalletLabel = selectedWallet ? selectedWallet.name : "All wallets";
  const priorLabel = periodLabel(selectedDateRange, previous);
  const metrics = [
    { label: "Current balance", Icon: WalletCards, amount: totalBalance, detail: selectedWalletLabel, color: "text-emerald-200" },
    { label: "Income", Icon: ArrowDownLeft, amount: periodIncome, detail: priorLabel + " · " + formatCurrency(prior.Income), color: "text-emerald-600" },
    { label: "Expenses", Icon: ArrowUpRight, amount: periodExpenses, detail: priorLabel + " · " + formatCurrency(prior.Expense), color: "text-error" },
    { label: "Net cash flow", Icon: PiggyBank, amount: netCashFlow, detail: periodIncome > 0 ? savingsRate.toFixed(1) + "% savings rate" : "No income recorded", color: "text-primary" },
  ];

  if (walletQuery.isPending || transactionQuery.isPending) {
    return <PageSkeleton variant="dashboard" label="Loading dashboard" />;
  }

  if (walletQuery.isLoadingError || transactionQuery.isLoadingError) {
    return (
      <section className="mx-auto mt-20 max-w-[576px] rounded-2xl border border-rose-200 bg-surface-container-lowest p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
          <span className="material-symbols-outlined">cloud_off</span>
        </div>
        <h1 className="mt-5 text-xl font-bold text-on-surface">
          Dashboard data is unavailable
        </h1>
        <p className="mt-2 text-sm text-on-surface-variant">
          Your saved data is safe. The dashboard will reconnect automatically.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-col items-start justify-between gap-4 xl:flex-row xl:items-center">
        <div className="min-w-0">
          <h1 className="font-h1 text-h1 text-on-background [overflow-wrap:anywhere] max-sm:text-2xl">Welcome back, {displayName}</h1>
        </div>

        <div className="grid w-full min-w-0 grid-cols-2 gap-3 xl:max-w-[384px]">
          <div className="relative min-w-0">
            <StyledSelect
              value={selectedDateRange}
              onChange={(value) => { setSelectedDateRange(value as DateRangeOption); setOffset(0); }}
              options={DATE_RANGE_OPTIONS.map((option) => ({ value: option, label: option }))}
              className="h-11 md:h-10 rounded-xl bg-surface-container-low pl-9 pr-2 text-sm font-semibold text-on-surface shadow-none hover:bg-surface-container-lowest"
              aria-label="Date range"
            />
            <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-on-surface-variant">
              calendar_month
            </span>
          </div>

          <div className="relative min-w-0">
            <StyledSelect
              value={selectedWalletId}
              onChange={setSelectedWalletId}
              options={[{ value: "all", label: "All Wallets" }, ...wallets.map((wallet) => ({ value: String(wallet.wallet_id), label: wallet.name }))]}
              className="h-11 md:h-10 rounded-xl bg-surface-container-low pl-9 pr-2 text-sm font-semibold text-on-surface shadow-none hover:bg-surface-container-lowest"
              aria-label="Wallet filter"
            />
            <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-on-surface-variant">
              account_balance_wallet
            </span>
          </div>
        </div>
      </section>

      <section aria-label="Reporting period" className="flex flex-wrap items-center gap-2 text-sm">
        <div className="flex items-center rounded-xl border border-outline-variant bg-surface-container-lowest">
          <button aria-label="Previous period" className="rounded-xl p-3 hover:bg-surface-container-low" onClick={() => setOffset(offset - 1)}>
            <ChevronLeft size={18} />
          </button>
          <strong aria-live="polite" className="min-w-28 text-center text-xs sm:text-sm">{periodLabel(selectedDateRange, rangeBounds)}</strong>
          <button aria-label="Next period" disabled={offset === 0} className="rounded-xl p-3 enabled:hover:bg-surface-container-low disabled:opacity-30" onClick={() => setOffset(offset + 1)}>
            <ChevronRight size={18} />
          </button>
        </div>
        {offset !== 0 && <button className="p-2 font-semibold text-primary underline" onClick={() => setOffset(0)}>Back to current period</button>}
        <button
          type="button"
          onClick={() => void walletQuery.refetch()}
          disabled={walletQuery.isFetching || walletQuery.isPaused}
          className="ml-auto flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-low"
          aria-label="Refresh balances and transactions"
        >
          <RefreshCw size={15} className={walletQuery.isFetching ? "motion-safe:animate-spin" : ""} />
          {walletQuery.isFetching ? "Refreshing…" : walletQuery.isPaused ? "Offline" : "Updated " + new Date(walletQuery.dataUpdatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
        </button>
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-5">
        {metrics.map(({ label, amount, Icon, detail, color }, index) => (
          <div key={label} className={`min-w-0 rounded-2xl border p-4 shadow-sm [overflow-wrap:anywhere] lg:p-5 ${index === 0
            ? "border-transparent bg-linear-to-br from-[#003527] to-[#09664d] text-white"
            : "border-outline-variant bg-surface-container-lowest text-on-surface"}`}>
            <div className="flex items-center justify-between gap-1 text-sm font-semibold">
              {label}
              <Icon className={color + " shrink-0"} size={19} aria-hidden />
            </div>
            <div className="my-2 text-lg font-bold tracking-tight tabular-nums sm:text-2xl">
              {formatCurrency(amount)}
            </div>
            <div className={index === 0 ? "text-xs text-emerald-100" : "text-xs text-on-surface-variant"}>{detail}</div>
          </div>
        ))}
      </section>

      <PlanSummary />

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:p-lg">
          <div className="mb-lg flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-h3 text-h3 text-primary">Cash flow</h3>
            <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
              <span className="size-2 rounded-full bg-[#10b981]" /> Income
              <span className="ml-2 size-2 rounded-full bg-[#f43f5e]" /> Expenses
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashflowData} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-outline-variant)" strokeOpacity={0.45} />
                <XAxis
                  dataKey="label"
                  interval="equidistantPreserveStart"
                  minTickGap={12}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--color-on-surface-variant)", fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--color-on-surface-variant)", fontSize: 12 }}
                  tickFormatter={(val) => `${showCurrencySymbol ? "₱" : ""}${Number(val) > 1000 ? `${(Number(val) / 1000).toFixed(0)}k` : Number(val)}`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "16px",
                    border: "1px solid var(--color-outline-variant)",
                    backgroundColor: "var(--color-surface-container-lowest)",
                    color: "var(--color-on-surface)",
                    boxShadow: "0 20px 40px rgba(15, 23, 42, 0.16)",
                  }}
                  labelStyle={{ color: "var(--color-on-surface)" }}
                  itemStyle={{ color: "var(--color-on-surface)" }}
                  formatter={(value: number | string, name) => {
                    const label = name === "Income" ? "Income" : "Expenses";
                    return [formatCurrency(Number(value)), label];
                  }}
                  labelFormatter={(_, payload) => {
                    if (Array.isArray(payload) && payload[0] && payload[0].payload) {
                      return payload[0].payload.fullLabel;
                    }
                    return "";
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Income"
                  stroke="#10b981"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorIncome)"
                  isAnimationActive={false}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="Expenses"
                  stroke="#f43f5e"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorExpense)"
                  isAnimationActive={false}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:p-lg">
          <div className="mb-lg flex items-center justify-between">
            <h3 className="font-h3 text-h3 text-primary">Top spending categories</h3>
          </div>
          <div className="space-y-5">
            {topCategories.length === 0 ? (
              <p className="py-8 text-center text-body-sm text-on-surface-variant">
                No expenses in this period
              </p>
            ) : (
              topCategories.map((category) => (
                <div
                  key={category.label}
                  className="flex items-center gap-4 py-2"
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${category.bg} ${category.text}`}>
                    <span className="material-symbols-outlined">{category.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-end justify-between gap-x-2">
                      <span className="truncate font-bold text-on-background">{category.label}</span>
                      <span className="text-body-sm font-bold text-on-background"><span className="mr-2 text-xs font-medium text-on-surface-variant">{category.percent}</span>{category.amount}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                      <div
                        className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
                        style={{ width: category.percent }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-outline-variant/40 p-4 sm:p-lg">
          <h3 className="font-h3 text-h3 text-primary">Recent activity</h3>
          <Link to="/transactions" onClick={() => {
            const store = useUiStore.getState();
            store.resetTxFilters();
            if (selectedWallet) store.setTxWalletFilter(String(selectedWallet.wallet_id));
          }} className="text-sm font-semibold text-primary hover:underline">{selectedWallet ? "Wallet transactions" : "All transactions"} →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left max-lg:[&_td]:px-3 max-lg:[&_th]:px-3">
            <thead>
              <tr className="border-b border-outline-variant/40 bg-surface-container-low">
                <th className="px-lg py-3 font-label-caps text-label-caps uppercase text-on-surface-variant">
                  Transaction
                </th>
                <th className="hidden lg:table-cell px-lg py-3 font-label-caps text-label-caps uppercase text-on-surface-variant">
                  Type
                </th>
                <th className="hidden lg:table-cell px-lg py-3 font-label-caps text-label-caps uppercase text-on-surface-variant">
                  Wallet
                </th>
                <th className="hidden lg:table-cell px-lg py-3 font-label-caps text-label-caps uppercase text-on-surface-variant">
                  Date
                </th>
                <th className="px-lg py-3 text-right font-label-caps text-label-caps uppercase text-on-surface-variant">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {recentTx.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-lg py-8 text-center text-body-sm text-on-surface-variant">
                    No transactions in this period
                  </td>
                </tr>
              ) : (
                recentTx.map((tx) => {
                  const style = getTransactionStyle(tx.category, tx.description, tx.type);
                  const amount = Number(tx.amount);

                  return (
                    <tr key={tx.trans_id} className="transition-colors hover:bg-surface-container-low/70">
                      <td className="px-lg py-4">
                        <div className="flex items-center gap-3">
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${style.iconBg} ${style.iconColor}`}>
                            <span className="material-symbols-outlined">{style.icon}</span>
                          </div>
                          <div>
                            <div className="font-bold text-on-background [overflow-wrap:anywhere]">{tx.description}</div>
                            <div className="text-xs text-on-surface-variant lg:hidden">{formatDate(tx.dateoftrans)} · {tx.wallet_type} · {tx.type}</div>
                            {tx.category ? (
                              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant/70">
                                {tx.category}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-lg py-4 whitespace-nowrap lg:table-cell">
                        <span
                          className={`rounded-full border px-3 py-1 text-[12px] font-bold ${
                            tx.type === "Income"
                              ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                              : tx.type === "Transfer"
                                ? "border-blue-100 bg-blue-50 text-blue-700"
                                : "border-rose-100 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td className="hidden px-lg py-4 lg:table-cell text-body-sm font-bold text-on-surface-variant">
                        {tx.wallet_type}
                      </td>
                      <td className="hidden px-lg py-4 lg:table-cell text-body-sm text-on-surface-variant">
                        {formatDate(tx.dateoftrans)}
                      </td>
                      <td
                        className={`px-lg py-4 text-right font-bold whitespace-nowrap max-lg:text-sm ${
                          tx.type === "Income"
                            ? "text-emerald-600"
                            : tx.type === "Transfer"
                              ? "text-blue-600"
                              : "text-error"
                        }`}
                      >
                        {tx.type === "Income" ? "+" : tx.type === "Expense" ? "-" : ""}
                        {formatCurrency(amount)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
