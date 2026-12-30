import { Link } from "react-router-dom";
import { TransactionIcon } from "@/components/TransactionIcon";
import { TransactionCalendar } from "@/components/TransactionCalendar";
import { dateKey } from "@/lib/planner";
import { walletHasTransaction } from "@/lib/wallet-activity";
import { useEffect, useMemo, useState } from "react";
import {
  useDeleteTransaction,
  useTransactions,
  useWallets,
} from "@/hooks/use-budget-data";
import { useUiStore } from "@/stores/ui-store";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";
import { Button } from "@/components/ui/button";
import { StyledSelect } from "@/components/ui/styled-select";
import { PageSkeleton } from "@/components/PageSkeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ITEMS_PER_PAGE = 10;

const Transactions = () => {
  const formatCurrency = useCurrencyFormatter();
  const { data: transactions = [], isPending: transactionsLoading, isLoadingError } = useTransactions();
  const { data: wallets = [], isPending: walletsLoading } = useWallets();

  const deleteTx = useDeleteTransaction();

  const search = useUiStore((s) => s.txSearch);
  const typeFilter = useUiStore((s) => s.txTypeFilter);
  const walletFilter = useUiStore((s) => s.txWalletFilter);
  const requestedPage = useUiStore((s) => s.txPage);
  const setSearch = useUiStore((s) => s.setTxSearch);
  const setTypeFilter = useUiStore((s) => s.setTxTypeFilter);
  const setWalletFilter = useUiStore((s) => s.setTxWalletFilter);
  const setPage = useUiStore((s) => s.setTxPage);

  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    if (!walletsLoading && !isLoadingError && walletFilter !== "All Wallets" &&
        !wallets.some((wallet) => String(wallet.wallet_id) === walletFilter)) {
      setWalletFilter("All Wallets");
    }
  }, [walletsLoading, isLoadingError, wallets, walletFilter, setWalletFilter]);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarPeriod, setPeriod] = useState(() => dateKey(new Date()).slice(0, 7));
  const period = calendarOpen ? calendarPeriod : "";
  function choosePeriod(value: string) {
    setPeriod(value);
    setPage(1);
  }

  // Filtering
  const matching = useMemo(() => {
    return transactions.filter((tx) => {
      if (
        search &&
        !tx.description.toLowerCase().includes(search.toLowerCase())
      )
        return false;
      if (typeFilter !== "All Types" && tx.type !== typeFilter) return false;
      if (walletFilter !== "All Wallets" && !walletHasTransaction(tx, Number(walletFilter)))
        return false;
      return true;
    });
  }, [transactions, search, typeFilter, walletFilter]);

  const filtered = period ? matching.filter(tx => dateKey(new Date(tx.dateoftrans)).startsWith(period)) : matching;

  // Pagination
  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const page = Math.max(1, Math.min(totalPages, requestedPage));
  useEffect(() => {
    if (!transactionsLoading && !isLoadingError && requestedPage !== page) setPage(page);
  }, [isLoadingError, page, requestedPage, setPage, transactionsLoading]);

  const paginated = filtered.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE,
  );

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteTx.mutateAsync(deleteId);
      setDeleteId(null);
    } catch (err) {
      console.error("Delete failed:", err);
    }
  }

  if (transactionsLoading || walletsLoading) {
    return <PageSkeleton variant="transactions" label="Loading transactions" />;
  }

  if (isLoadingError) return null; // The shared sync banner offers a retry.

  return (
    <div className="space-y-3 animate-fade-in">
      {/* HEADER */}
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="font-h1 text-h1 text-on-surface">Transactions</h2>
        </div>
        <div className="relative isolate grid grid-cols-2 rounded-xl border border-outline-variant bg-surface-container-low p-1 text-[13px] font-semibold" role="group" aria-label="History view">
          <span aria-hidden className={"pointer-events-none absolute inset-y-1 left-1 -z-10 w-[calc(50%-4px)] rounded-lg bg-surface-container-lowest shadow-sm ring-1 ring-black/5 motion-safe:transition-transform motion-safe:duration-300 " + (calendarOpen ? "translate-x-full" : "")} />
          {["List", "Calendar"].map(mode => {
            const active = (mode === "Calendar") === calendarOpen;
            return <button key={mode} type="button" aria-pressed={active}
              className={"rounded-lg px-2.5 py-2 transition-colors sm:px-4 pointer-coarse:min-h-10 " + (active ? "text-primary" : "text-on-surface-variant")}
              onClick={() => { if (!active) { setCalendarOpen(!calendarOpen); setPage(1); } }}>{mode}</button>;
          })}
        </div>
      </header>

      {/* FILTERS */}
      <section className="grid grid-cols-2 items-center gap-2 lg:grid-cols-[minmax(0,1fr)_170px_170px]">
        <div className="relative col-span-2 min-w-0 lg:col-span-1">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[16px] text-on-surface-variant/70">
            search
          </span>
          <input
            className="h-11 md:pointer-fine:h-9 w-full rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2 pl-10 text-sm font-semibold text-on-surface shadow-none transition-colors placeholder:text-on-surface-variant/70 hover:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary/20"
            placeholder="Search transactions..."
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <StyledSelect
          value={typeFilter}
          onChange={setTypeFilter}
          options={["All Types", "Expense", "Income", "Transfer"].map((option) => ({ value: option, label: option }))}
          className="w-full min-w-0 h-11 md:pointer-fine:h-9 rounded-xl bg-surface-container-low text-sm font-semibold text-on-surface shadow-none hover:bg-surface-container-lowest"
          aria-label="Transaction type filter"
        />
        <StyledSelect
          value={walletFilter}
          onChange={setWalletFilter}
          options={[{ value: "All Wallets", label: "All Wallets" }, ...wallets.map((w) => ({ value: String(w.wallet_id), label: w.name }))]}
          className="w-full min-w-0 h-11 md:pointer-fine:h-9 rounded-xl bg-surface-container-low text-sm font-semibold text-on-surface shadow-none hover:bg-surface-container-lowest"
          aria-label="Wallet filter"
        />
      </section>

      <div inert={!calendarOpen} className={"grid motion-safe:transition-[grid-template-rows,opacity,margin] motion-safe:duration-300 motion-safe:ease-in-out " +
        (calendarOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 -mb-3")}>
        <div className="min-h-0 overflow-hidden">
          <TransactionCalendar transactions={matching} selected={calendarPeriod} onSelect={choosePeriod} />
        </div>
      </div>

      {/* DATA TABLE */}
      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden shadow-sm">
        <div className="divide-y divide-outline-variant/60 lg:hidden">
          {!paginated.length && <p className="p-6 text-center text-sm text-on-surface-variant">No transactions found</p>}
          {paginated.map(tx => (
              <details key={tx.trans_id} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-3 text-sm [&::-webkit-details-marker]:hidden">
                  <TransactionIcon category={tx.category} description={tx.description} type={tx.type} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-on-surface group-open:whitespace-normal group-open:[overflow-wrap:anywhere]">{tx.description || tx.category || tx.type}</span>
                    <span className="mt-0.5 block truncate text-xs text-on-surface-variant">{formatDate(tx.dateoftrans)} · {tx.wallet_type}</span>
                  </span>
                  <span className={`max-w-[42%] text-right font-semibold tabular-nums [overflow-wrap:anywhere] ${tx.type === "Income" ? "text-emerald-700 dark:text-emerald-300" : "text-on-surface"}`}>
                    {tx.type === "Income" ? "+" : tx.type === "Expense" ? "−" : "↔ "}{formatCurrency(Number(tx.amount))}
                  </span>
                  <span aria-hidden="true" className="material-symbols-outlined shrink-0 text-[16px] text-on-surface-variant group-open:rotate-180">expand_more</span>
                </summary>
                <div className="flex items-center justify-between gap-2 bg-on-surface/3 px-3 py-1 text-xs text-on-surface-variant">
                  <span className="[overflow-wrap:anywhere]">{tx.type} · {tx.wallet_type} · {formatTime(tx.dateoftrans)}</span>
                  {tx.savings_goal_id ? <Link to="/goals" className="py-3 font-semibold text-primary underline">Goals</Link> : <button type="button" aria-label={`Delete transaction: ${tx.description}`} onClick={() => setDeleteId(tx.trans_id)} className="min-h-11 shrink-0 px-2 font-semibold text-error">Delete</button>}
                </div>
              </details>
          ))}
        </div>
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-4 py-2.5 text-left font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest whitespace-nowrap">
                  Date
                </th>
                <th className="px-4 py-2.5 text-left font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest whitespace-nowrap">
                  Description
                </th>
                <th className="px-4 py-2.5 text-left font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest whitespace-nowrap">
                  Wallet
                </th>
                <th className="px-4 py-2.5 text-left font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest whitespace-nowrap">
                  Type
                </th>
                <th className="px-4 py-2.5 text-right font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest whitespace-nowrap">
                  Amount
                </th>
                <th className="px-4 py-2.5 text-center font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {paginated.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-on-surface-variant"
                  >
                    No transactions found
                  </td>
                </tr>
              ) : (
                paginated.map((tx) => {
                  const amt = Number(tx.amount);
                  return (
                    <tr
                      key={tx.trans_id}
                      className="transition-colors hover:bg-surface-container-low/70"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <p className="text-body-sm font-bold text-on-surface">
                          {formatDate(tx.dateoftrans)}
                        </p>
                        <p className="text-[11px] font-medium text-on-surface-variant/70 mt-0.5">
                          {formatTime(tx.dateoftrans)}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <TransactionIcon category={tx.category} description={tx.description} type={tx.type} />
                          <div className="font-bold text-on-surface">
                            {tx.description}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-body-sm text-on-surface-variant font-bold whitespace-nowrap">
                        {tx.wallet_type}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`px-3 py-1 rounded-full text-[12px] font-bold border ${
                            tx.type === "Income"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                              : tx.type === "Transfer"
                                ? "bg-blue-50 text-blue-700 border-blue-100"
                                : "bg-rose-50 text-rose-700 border-rose-100"
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-bold whitespace-nowrap ${
                          tx.type === "Income"
                            ? "text-emerald-600"
                            : tx.type === "Transfer"
                              ? "text-blue-600"
                              : "text-error"
                        }`}
                      >
                        {tx.type === "Income"
                          ? "+"
                          : tx.type === "Expense"
                            ? "-"
                            : ""}
                        {formatCurrency(amt)}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {tx.savings_goal_id ? <Link to="/goals" className="font-semibold text-primary underline">Goals</Link> : (
                        <button
                          type="button"
                          aria-label={`Delete transaction: ${tx.description}`}
                          onClick={() => setDeleteId(tx.trans_id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/30 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[20px]">
                            delete
                          </span>
                        </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-outline-variant flex flex-wrap gap-3 items-center justify-between">
            <p className="text-body-sm text-on-surface-variant font-medium">
              Showing{" "}
              <span className="text-on-surface font-bold">
                {(page - 1) * ITEMS_PER_PAGE + 1}-
                {Math.min(page * ITEMS_PER_PAGE, filtered.length)}
              </span>{" "}
              of{" "}
              <span className="text-on-surface font-bold">
                {filtered.length}
              </span>{" "}
              transactions
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="px-4 py-2 border border-outline-variant rounded-xl text-body-sm font-bold text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <div className="hidden lg:flex gap-1">
                {Array.from(
                  { length: Math.min(totalPages, 5) },
                  (_, i) => Math.max(1, Math.min(page - 2, totalPages - 4)) + i,
                ).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-9 h-9 flex items-center justify-center rounded-xl font-bold text-sm cursor-pointer ${p === page ? "bg-primary text-on-primary dark:bg-[#006b52] dark:text-white" : "hover:bg-surface-container-high text-on-surface-variant"}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="px-4 py-2 border border-outline-variant rounded-xl text-body-sm font-bold text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <Dialog
        open={deleteId !== null}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <DialogContent className="max-w-[384px] text-center" showCloseButton={false}>
          <div className="w-16 h-16 rounded-full bg-error-container/20 flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-error text-[32px]">
              delete
            </span>
          </div>
          <DialogHeader className="text-center sm:text-center">
            <DialogTitle>Delete Transaction?</DialogTitle>
            <DialogDescription>This action cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-center gap-3">
            <Button
              variant="outline"
              className="flex-1 rounded-xl"
              onClick={() => setDeleteId(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1 rounded-xl"
              onClick={handleDelete}
              disabled={deleteTx.isPending}
            >
              {deleteTx.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Transactions;
