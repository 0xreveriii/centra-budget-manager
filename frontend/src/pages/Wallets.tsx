import { TransactionIcon } from "@/components/TransactionIcon";
import { RemovalDialog } from "@/components/RemovalDialog";
import { groupWalletActivity, isWalletActive } from "@/lib/wallet-activity";
import { useMemo, useState } from "react";
import { Archive, ArrowDownLeft, ArrowRightLeft, ArrowUpRight, ChevronRight, CloudOff, Ellipsis, Eye, EyeOff, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  useCreateWallet,
  useDeleteWallet,
  useTransactions,
  useUpdateWallet,
  useWallets,
  type Transaction,
  type Wallet,
} from "@/hooks/use-budget-data";
import { useUiStore } from "@/stores/ui-store";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FieldError from "@/components/FieldError";
import { cn } from "@/lib/utils";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";
import { BalanceAmount, FinanceSummary, Landscape } from "@/components/FinanceSummary";
import {
  WALLET_TYPES,
  WalletCardFace,
  WalletIdentity,
} from "@/components/wallets/WalletCardFace";
import { PageSkeleton } from "@/components/PageSkeleton";

type WalletFilter = "ALL" | "ACTIVE" | "ARCHIVED";

interface WalletFieldErrors {
  name?: string;
  initialBalance?: string;
}

function validateInitialBalance(value: string) {
  if (!value.trim()) return "";
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return "Enter zero or a positive starting balance.";
  return "";
}

const EMPTY_WALLETS: Wallet[] = [];
const EMPTY_TRANSACTIONS: Transaction[] = [];

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function transactionAmountLabel(
  transaction: Transaction,
  walletId: number,
  formatCurrency: (amount: number) => string,
) {
  const amount = formatCurrency(Number(transaction.amount));
  const credit = transaction.type === "Income" ||
    (transaction.type !== "Expense" && transaction.transfer_to_wallet_id === walletId);
  return credit
    ? { label: `+${amount}`, tone: "text-emerald-700 dark:text-emerald-300" }
    : { label: `-${amount}`, tone: "text-on-surface" };
}

const primary = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[999px] bg-on-surface px-3 text-[13px] font-semibold text-surface-container-lowest hover:opacity-85 disabled:opacity-50 pointer-coarse:min-h-11 sm:px-4";
const iconButton = "inline-flex size-9 items-center justify-center rounded-[999px] text-on-surface-variant hover:bg-on-surface/5 pointer-coarse:size-11";

function WalletOptions({ active, pending, onEdit, onArchive, onDelete }: {
  active: boolean;
  pending: boolean;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={event => {
      if (open && event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        event.currentTarget.querySelector("button")?.focus();
      }
    }}>
      <button className={iconButton} aria-label="Wallet options" aria-expanded={open} onClick={() => setOpen(!open)}><Ellipsis size={20} /></button>
      {open && (
        <div className="absolute right-0 z-10 w-44 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-1 shadow-lg [&>button]:flex [&>button]:min-h-10 [&>button]:w-full [&>button]:items-center [&>button]:gap-3 [&>button]:rounded-lg [&>button]:px-3 [&>button]:text-sm [&>button]:hover:bg-on-surface/5">
          <button onClick={onEdit}><Pencil size={16} /> Edit wallet</button>
          <button disabled={pending} onClick={() => { setOpen(false); onArchive(); }}><Archive size={16} /> {active ? "Archive" : "Restore"}</button>
          <button className="text-error" onClick={onDelete}><Trash2 size={16} /> Delete wallet</button>
        </div>
      )}
    </div>
  );
}

const Wallets = () => {
  const formatCurrency = useCurrencyFormatter();
  const showCurrencySymbol = useUiStore((state) => state.showCurrencySymbol);
  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const display = (amount: number) => hidden ? "••••" : formatCurrency(amount);
  const walletQuery = useWallets();
  const transactionQuery = useTransactions();
  const wallets = walletQuery.data ?? EMPTY_WALLETS;
  const transactions = transactionQuery.data ?? EMPTY_TRANSACTIONS;

  const createWallet = useCreateWallet();
  const updateWallet = useUpdateWallet();
  const deleteWallet = useDeleteWallet();

  const openEntry = useUiStore((state) => state.openEntry);

  const [filter, setFilter] = useState<WalletFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedWalletId, setSelectedWalletId] = useState<number | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [removalOpen, setRemovalOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    type: "E-Wallet",
    initial_balance: "",
  });
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<WalletFieldErrors>({});
  const [actionError, setActionError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const activeWallets = useMemo(
    () => wallets.filter(isWalletActive),
    [wallets],
  );
  const totalBalance = wallets.reduce(
    (sum, wallet) => sum + Number(wallet.calculated_balance || 0),
    0,
  );
  const activeBalance = activeWallets.reduce(
    (sum, wallet) => sum + Number(wallet.calculated_balance || 0),
    0,
  );

  const activity = useMemo(() => groupWalletActivity(transactions), [transactions]);

  const visibleWallets = useMemo(() => {
    const term = search.trim().toLowerCase();
    return wallets.filter((wallet) => {
      const matchesFilter =
        filter === "ALL" ||
        (filter === "ACTIVE" && isWalletActive(wallet)) ||
        (filter === "ARCHIVED" && !isWalletActive(wallet));
      const matchesSearch =
        !term ||
        wallet.name.toLowerCase().includes(term) ||
        wallet.type.toLowerCase().includes(term);
      return matchesFilter && matchesSearch;
    });
  }, [filter, search, wallets]);

  const selectedWallet =
    wallets.find((wallet) => wallet.wallet_id === selectedWalletId) ?? null;
  const selectedActivity = selectedWallet && activity.get(selectedWallet.wallet_id);
  const selectedTransactions = selectedActivity?.transactions ?? EMPTY_TRANSACTIONS;

  function openCreate() {
    setEditingWallet(null);
    setForm({ name: "", type: "E-Wallet", initial_balance: "" });
    setFormError("");
    setFieldErrors({});
    setFormOpen(true);
  }

  function openEdit(wallet: Wallet) {
    setEditingWallet(wallet);
    setForm({
      name: wallet.name,
      type: wallet.type,
      initial_balance: String(Number(wallet.initial_balance)),
    });
    setFormError("");
    setFieldErrors({});
    setFormOpen(true);
  }

  async function saveWallet(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    const nextFieldErrors: WalletFieldErrors = {
      name: form.name.trim() ? "" : "Enter a name for this wallet.",
      initialBalance: validateInitialBalance(form.initial_balance),
    };
    setFieldErrors(nextFieldErrors);

    const firstInvalidId = nextFieldErrors.name
      ? "wallet-name"
      : nextFieldErrors.initialBalance
        ? "wallet-balance"
        : "";
    if (firstInvalidId) {
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    const initialBalance = Number(form.initial_balance || 0);

    try {
      if (editingWallet) {
        await updateWallet.mutateAsync({
          wallet_id: editingWallet.wallet_id,
          name: form.name.trim(),
          type: form.type,
          status: isWalletActive(editingWallet) ? "ACTIVE" : "ARCHIVED",
          initial_balance: initialBalance,
        });
      } else {
        await createWallet.mutateAsync({
          name: form.name.trim(),
          type: form.type,
          initial_balance: initialBalance,
        });
      }
      setFormOpen(false);
    } catch (error: unknown) {
      setFormError(error instanceof Error ? error.message : "Could not save wallet");
    }
  }

  async function toggleWalletStatus(wallet: Wallet) {
    setActionError("");
    try {
      await updateWallet.mutateAsync({
        wallet_id: wallet.wallet_id,
        name: wallet.name,
        type: wallet.type,
        status: isWalletActive(wallet) ? "ARCHIVED" : "ACTIVE",
      });
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : "Could not update wallet status",
      );
    }
  }

  const walletToDelete = removalOpen ? selectedWallet : null;
  const linked = walletToDelete && (selectedTransactions.length > 0 ||
    transactions.some(tx => tx.wallet_id == null && tx.wallet_type === walletToDelete.name));

  async function confirmDelete() {
    if (!walletToDelete || deleteWallet.isPending || updateWallet.isPending) return;
    setDeleteError("");
    try {
      if (linked) {
        if (!isWalletActive(walletToDelete)) return;
        await updateWallet.mutateAsync({
          wallet_id: walletToDelete.wallet_id,
          name: walletToDelete.name,
          type: walletToDelete.type,
          status: "ARCHIVED",
        });
      } else {
        await deleteWallet.mutateAsync(walletToDelete.wallet_id);
      }
      setRemovalOpen(false);
      setSelectedWalletId(null);
    } catch (error: unknown) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete wallet");
    }
  }

  if (walletQuery.isPending || transactionQuery.isPending) {
    return <PageSkeleton variant="wallets" label="Loading wallets" />;
  }

  if (walletQuery.isLoadingError || transactionQuery.isLoadingError) {
    return (
      <section className="mx-auto mt-20 max-w-[576px] rounded-2xl border border-rose-200 bg-surface-container-lowest p-8 text-center shadow-sm dark:border-rose-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-200">
          <CloudOff aria-hidden size={20} />
        </div>
        <h1 className="mt-5 text-xl font-bold text-on-surface">
          Wallet data is unavailable
        </h1>
        <p className="mt-2 text-sm text-on-surface-variant">
          Your saved data is safe. The account list will reconnect automatically.
        </p>
      </section>
    );
  }

  const visibilityButton = (
    <button className={iconButton} aria-label={hidden ? "Show amounts" : "Hide amounts"} onClick={() => setHidden(!hidden)}>
      {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  );

  return (
    <div className="w-full min-w-0 space-y-4 text-on-surface animate-fade-in">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-h1 text-h1">Wallets</h1>
        <div className="flex gap-1">
          <button aria-label="Transfer" className="inline-flex min-h-9 items-center gap-1.5 rounded-[999px] px-3 text-sm font-medium hover:bg-on-surface/5 disabled:opacity-45 pointer-coarse:min-h-11" onClick={() => openEntry("Transfer")} disabled={activeWallets.length < 2}>
            <ArrowRightLeft size={16} /> <span className="max-[370px]:hidden">Transfer</span>
          </button>
          <button className={primary} onClick={openCreate}><Plus size={16} /> Add wallet</button>
        </div>
      </header>
      <FinanceSummary label={<span className="flex h-6 items-center gap-1">Total balance {visibilityButton}</span>} value={display(activeBalance)} caption="Across active wallets">
        <div><dt>All wallets</dt><dd>{display(totalBalance)}</dd></div>
        <div><dt>Active accounts</dt><dd>{activeWallets.length} of {wallets.length}</dd></div>
        <div><dt>Transactions</dt><dd>{transactions.length}</dd></div>
      </FinanceSummary>
      <section aria-labelledby="accounts-heading" className="rounded-[20px] border border-outline-variant/60 bg-surface-container-lowest p-4 sm:px-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 id="accounts-heading" className="text-lg font-semibold tracking-tight">My wallets</h2>
          <div className="flex min-w-0 flex-wrap gap-2">
            <label className="relative min-w-0 flex-1 basis-32 max-[375px]:basis-full sm:w-44 sm:basis-44">
              <span className="sr-only">Search wallets</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
              <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search" className="pl-9 shadow-none" />
            </label>
            <div className="inline-flex items-stretch rounded-xl bg-on-surface/5 p-1" role="group" aria-label="Wallet filters">
              {([["ALL", "All"], ["ACTIVE", "Active"], ["ARCHIVED", "Archived"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
                  className="min-h-7 rounded-lg px-2.5 text-xs font-medium text-on-surface-variant aria-pressed:bg-surface-container-lowest aria-pressed:text-on-surface aria-pressed:shadow-sm pointer-coarse:min-h-10">
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {visibleWallets.length ? visibleWallets.map(wallet => {
          const count = activity.get(wallet.wallet_id)?.transactions.length ?? 0;
          return (
            <button key={wallet.wallet_id} type="button" aria-haspopup="dialog"
              className="flex w-full items-center gap-3 rounded-xl py-3 text-left text-sm hover:bg-on-surface/4 sm:px-2"
              onClick={() => { setSelectedWalletId(wallet.wallet_id); setExpanded(false); setActionError(""); setDetailsOpen(true); }}>
              <WalletCardFace name={wallet.name} type={wallet.type} balance={Number(wallet.calculated_balance)} status={wallet.status} formatCurrency={display} />
              <span className="hidden w-28 text-right text-xs text-on-surface-variant sm:block">{count} {count === 1 ? "transaction" : "transactions"}</span>
              <ChevronRight size={16} className="shrink-0 text-on-surface-variant" />
            </button>
          );
        }) : (
          <div className="py-10 text-center">
            <p className="mb-3 text-sm text-on-surface-variant">{wallets.length ? "No matching accounts" : "Add a wallet to start tracking your balance."}</p>
            <Button variant="outline" onClick={wallets.length ? () => { setSearch(""); setFilter("ALL"); } : openCreate}>
              {wallets.length ? "Clear filters" : "Add wallet"}
            </Button>
          </div>
        )}
      </section>
      <Dialog open={detailsOpen && !!selectedWallet} onOpenChange={setDetailsOpen}>
        {selectedWallet && (
          <DialogContent onInteractOutside={event => event.preventDefault()} showCloseButton={false} className="block max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-[660px] overflow-y-auto border-0 p-0">
            <div className="relative isolate max-sm:[&>img]:bottom-12 max-sm:[&>img]:w-[52%] bg-linear-to-br from-transparent to-emerald-600/5 p-4 sm:px-7 sm:py-5 sm:[&>img]:w-[60%]">
              <Landscape />
              <div className="flex items-center justify-between gap-2">
                <DialogTitle className="min-w-0 text-base sm:text-lg">
                  <WalletIdentity name={selectedWallet.name} type={selectedWallet.type} status={selectedWallet.status} />
                </DialogTitle>
                <DialogDescription className="sr-only">Wallet balance, actions and recent activity</DialogDescription>
                <div className="flex items-center">
                  <WalletOptions
                    active={isWalletActive(selectedWallet)}
                    pending={updateWallet.isPending}
                    onEdit={() => { setDetailsOpen(false); openEdit(selectedWallet); }}
                    onArchive={() => toggleWalletStatus(selectedWallet)}
                    onDelete={() => { setDetailsOpen(false); setDeleteError(""); setRemovalOpen(true); }}
                  />
                  <DialogClose aria-label="Close" className={iconButton}><X size={19} /></DialogClose>
                </div>
              </div>
              <div className="my-3">
                <div className="flex items-center gap-1 text-[13px] text-on-surface-variant">
                  Available balance
                  {visibilityButton}
                </div>
                <BalanceAmount value={display(Number(selectedWallet.calculated_balance))} />
              </div>
              {isWalletActive(selectedWallet) ? (
                <div className="flex flex-wrap gap-2">
                  <button className={primary} onClick={() => { setDetailsOpen(false); openEntry("Expense", String(selectedWallet.wallet_id)); }}><Plus size={16} /> Add transaction</button>
                  <button className={cn(primary, "bg-slate-100 text-on-surface dark:bg-surface-container-high")} disabled={activeWallets.length < 2} onClick={() => { setDetailsOpen(false); openEntry("Transfer", String(selectedWallet.wallet_id)); }}><ArrowRightLeft size={16} /> Transfer</button>
                </div>
              ) : <button className={primary} disabled={updateWallet.isPending} onClick={() => toggleWalletStatus(selectedWallet)}>Restore wallet</button>}
              {actionError && <p role="alert" className="mt-3 text-sm text-error">{actionError}</p>}
            </div>
            <dl className="grid grid-cols-2 gap-3 border-b border-outline-variant/50 p-4 sm:grid-cols-4 sm:px-7 sm:py-5">
              {[
                ["Starting balance", display(Number(selectedWallet.initial_balance))],
                ["Share of funds", hidden ? "•••" : totalBalance > 0 ? ((Number(selectedWallet.calculated_balance) / totalBalance) * 100).toFixed(1) + "%" : "0.0%"],
                ["Money in", display(selectedActivity?.in ?? 0)],
                ["Money out", display(selectedActivity?.out ?? 0)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="flex items-center gap-1 text-xs text-on-surface-variant">
                    {label === "Money in" && <ArrowDownLeft size={14} className="text-emerald-700 dark:text-emerald-300" />}
                    {label === "Money out" && <ArrowUpRight size={14} />}{label}
                  </dt>
                  <dd className="mt-1 font-semibold tracking-tight [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="p-4 sm:px-7 sm:py-5">
              <div className="mb-1 flex items-center justify-between">
                <h3 className="text-base font-semibold tracking-tight">{expanded ? "All activity" : "Recent activity"}</h3>
                {selectedTransactions.length > 3 && (
                  <button className="min-h-9 text-xs font-semibold text-primary pointer-coarse:min-h-11" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    {expanded ? "Show less" : "View all"}
                  </button>
                )}
              </div>
              {selectedTransactions.length ? (
                <ul>
                  {selectedTransactions.slice(0, expanded ? undefined : 3).map(transaction => {
                    const amount = transactionAmountLabel(transaction, selectedWallet.wallet_id, display);
                    return (
                      <li key={transaction.trans_id} className="flex items-center gap-3 py-2 text-sm">
                        <TransactionIcon category={transaction.category} description={transaction.description} type={transaction.type} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{transaction.description || transaction.type}</p>
                          <p className="mt-0.5 text-xs text-on-surface-variant">{formatDate(transaction.dateoftrans)}</p>
                        </div>
                        <span className={cn("max-w-[48%] font-semibold tabular-nums [overflow-wrap:anywhere]", amount.tone)}>{amount.label}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="py-3 text-sm text-on-surface-variant">No transactions yet.</p>}
            </div>
          </DialogContent>
        )}
      </Dialog>
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          className="max-h-[92dvh] max-w-[480px] overflow-y-auto p-0"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <form onSubmit={saveWallet} noValidate>
            <DialogHeader className="border-b border-outline-variant/40 bg-surface-container-low px-6 py-5 text-left">
              <DialogTitle className="text-xl font-extrabold text-on-surface">{editingWallet ? "Edit wallet" : "Add wallet"}</DialogTitle>
              <DialogDescription className="text-on-surface-variant">{editingWallet ? "Update this account's name, type, or starting balance." : "Create an account to track its balance and activity."}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 px-5 py-4">
              {formError ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">{formError}</div> : null}
              <WalletCardFace
                name={form.name || "Your wallet"}
                type={form.type}
                balance={Number(form.initial_balance || 0)}
                status={editingWallet?.status ?? "ACTIVE"}
                formatCurrency={formatCurrency}
                preview
                className="rounded-xl bg-on-surface/4 p-3 text-sm"
              />
              <div className="space-y-2">
                <Label htmlFor="wallet-name">Wallet name</Label>
                <Input
                  id="wallet-name"
                  required
                  autoFocus
                  value={form.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    setForm({ ...form, name });
                    if (fieldErrors.name) {
                      setFieldErrors((current) => ({
                        ...current,
                        name: name.trim() ? "" : "Enter a name for this wallet.",
                      }));
                    }
                  }}
                  placeholder="Everyday wallet or payroll account"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "wallet-name-error" : undefined}
                  className={cn(
                    "h-11 md:pointer-fine:h-9",
                    fieldErrors.name && "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-200",
                  )}
                />
                <FieldError id="wallet-name-error" message={fieldErrors.name} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wallet-type">Account type</Label>
                <select
                  id="wallet-type"
                  className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-base font-semibold text-on-surface focus:ring-2 focus:ring-primary/20"
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value })}
                >
                  {WALLET_TYPES.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="wallet-balance">Starting balance</Label>
                <div className="relative">
                  {showCurrencySymbol ? <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-on-surface-variant/70">₱</span> : null}
                  <Input
                    id="wallet-balance"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.initial_balance}
                    onChange={(event) => {
                      const initialBalance = event.target.value;
                      setForm({ ...form, initial_balance: initialBalance });
                      if (fieldErrors.initialBalance) {
                        setFieldErrors((current) => ({
                          ...current,
                          initialBalance: validateInitialBalance(initialBalance),
                        }));
                      }
                    }}
                    placeholder="0.00"
                    aria-invalid={Boolean(fieldErrors.initialBalance)}
                    aria-describedby={fieldErrors.initialBalance ? "wallet-balance-error" : "wallet-balance-help"}
                    className={cn(
                      showCurrencySymbol ? "h-11 pl-8 md:pointer-fine:h-9" : "h-11 md:pointer-fine:h-9",
                      fieldErrors.initialBalance && "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-200",
                    )}
                  />
                </div>
                <FieldError id="wallet-balance-error" message={fieldErrors.initialBalance} />
                {!fieldErrors.initialBalance ? (
                  <p id="wallet-balance-help" className="text-xs leading-5 text-on-surface-variant">Use the balance from when you began tracking this account.</p>
                ) : null}
              </div>
            </div>
            <DialogFooter className="border-t border-outline-variant/40 px-6 py-4">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createWallet.isPending || updateWallet.isPending || !form.name.trim()}>
                {createWallet.isPending || updateWallet.isPending ? "Saving..." : editingWallet ? "Save changes" : "Add wallet"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {walletToDelete && (
        <RemovalDialog
          open
          title={linked ? "This wallet has activity" : "Delete wallet?"}
          description={linked
            ? isWalletActive(walletToDelete)
              ? "Wallets with linked transactions can’t be deleted. Archive this wallet to hide it from active balances and keep its history."
              : "This archived wallet still has linked transactions. Remove those links before deleting the wallet."
            : "This permanently removes the wallet and its starting balance from Centra. You can’t undo this."}
          action={linked ? (isWalletActive(walletToDelete) ? "Archive wallet" : undefined) : "Delete wallet"}
          pending={deleteWallet.isPending || updateWallet.isPending}
          destructive={!linked}
          error={deleteError}
          onCancel={() => { setRemovalOpen(false); setDetailsOpen(true); }}
          onConfirm={confirmDelete}
        >
          <div className="border-y border-outline-variant/60 py-3 text-sm">
            <WalletCardFace name={walletToDelete.name} type={walletToDelete.type} status={walletToDelete.status}
              balance={Number(walletToDelete.calculated_balance)} formatCurrency={display} />
          </div>
        </RemovalDialog>
      )}
    </div>
  );
};

export default Wallets;
