import { isWalletActive } from "@/lib/wallet-activity";
import { Link } from "react-router-dom";
import { RemovalDialog } from "@/components/RemovalDialog";
import { cents } from "@/lib/planner";
import React, { useMemo, useState } from "react";
import GoalCard from "../components/GoalCard";
import { BalanceAmount } from "@/components/FinanceSummary";
import { Plus } from "lucide-react";
import { useWallets, useTransactions, useGoals, useCreateGoal, useUpdateGoal, useDeleteGoal } from "../hooks/use-budget-data";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StyledSelect } from "@/components/ui/styled-select";
import { DatePicker } from "@/components/ui/date-picker";
import FieldError from "@/components/FieldError";
import { cn } from "@/lib/utils";
import { useCurrencyFormatter } from "@/hooks/use-currency-formatter";
import { useUiStore } from "@/stores/ui-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";

const CATEGORY_ICONS: Record<string, string> = {
  Emergency: "security",
  Travel:    "flight",
  Gadget:    "laptop",
  Housing:   "house",
  Vehicle:   "directions_car",
  Education: "school",
  Savings:   "savings",
};

interface GoalFieldErrors {
  title?: string;
  targetAmount?: string;
}

type GoalFilter = "in-progress" | "completed" | "all";

const GOAL_FILTER_OPTIONS = [
  { value: "in-progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All goals" },
] as const;

function validatePositiveAmount(value: string, label: string) {
  if (!value.trim()) return `Enter the ${label}.`;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return `Enter a ${label} greater than zero.`;
  if (amount > 9999999999.99 || cents(amount) / 100 !== amount) return "Use up to 10 whole digits and two decimal places.";
  return "";
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getMonthsRemaining(deadline: string): number {
  const now = new Date();
  const end = new Date(deadline);
  const m = (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());
  return Math.max(0, m);
}

// ─── Component ───────────────────────────────────────────────────────────────

const SavingsGoals: React.FC = () => {
  const formatCurrency = useCurrencyFormatter();
  const showCurrencySymbol = useUiStore((state) => state.showCurrencySymbol);
  const { data: goals = [], isPending, isLoadingError } = useGoals();
  const createGoalMut  = useCreateGoal();
  const updateGoalMut  = useUpdateGoal();
  const deleteGoalMut  = useDeleteGoal();

  // ── Add Goal State ──
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title,        setTitle]        = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [category,     setCategory]     = useState("Savings");
  const [priority,     setPriority]     = useState<number>(3);
  const [deadline,     setDeadline]     = useState("");
  const [goalFieldErrors, setGoalFieldErrors] = useState<GoalFieldErrors>({});
  const [goalFilter, setGoalFilter] = useState<GoalFilter>("in-progress");

  // ── Contribute State ──
  const [isContributeOpen, setIsContributeOpen]   = useState(false);
  const [selectedGoalId,   setSelectedGoalId]     = useState<number | null>(null);
  const [isGoalViewOpen,   setIsGoalViewOpen]      = useState(false);
  const [editingGoalId,    setEditingGoalId]       = useState<number | null>(null);
  const [contributeAmount, setContributeAmount]   = useState("");
  const [contributeNote,   setContributeNote]     = useState("");
  const [walletId, setWalletId] = useState("");
  const walletQuery = useWallets(isContributeOpen || isGoalViewOpen);
  const activeWallets = walletQuery.data?.filter(isWalletActive) ?? [];
  const source = walletId ? activeWallets.find(wallet => String(wallet.wallet_id) === walletId)
    : activeWallets.length === 1 ? activeWallets[0] : undefined;
  const activity = useTransactions(isGoalViewOpen);
  const [contributionError, setContributionError] = useState("");

  // ── Delete Confirm State ──
  const [deleteGoalId, setDeleteGoalId] = useState<number | null>(null);

  const selectedGoal = goals.find((goal) => goal.goal_id === selectedGoalId) ?? null;

  const available = source ? cents(source.calculated_balance) : 0;
  const remainingCents = selectedGoal ? Math.max(0, cents(selectedGoal.target_amount) - cents(selectedGoal.current_amount)) : 0;
  const maximum = Math.min(available, remainingCents);
  const deposit = cents(contributeAmount);
  const { totalSavings, totalTarget, completedGoals, upcomingGoal, totalMonthlyNeeded } = useMemo(() => {
    let totalSavings = 0, totalTarget = 0, completedGoals = 0, totalMonthlyNeeded = 0;
    let upcomingGoal: typeof goals[number] | undefined;
    for (const goal of goals) {
      const saved = Number(goal.current_amount);
      const target = Number(goal.target_amount);
      totalSavings += saved;
      totalTarget += target;
      if (saved >= target) {
        completedGoals++;
      } else if (goal.deadline) {
        if (!upcomingGoal?.deadline || goal.deadline < upcomingGoal.deadline) upcomingGoal = goal;
        const months = getMonthsRemaining(goal.deadline);
        if (months > 0) totalMonthlyNeeded += Math.ceil((target - saved) / months);
      }
    }
    return { totalSavings, totalTarget, completedGoals, upcomingGoal, totalMonthlyNeeded };
  }, [goals]);
  const totalRemaining = Math.max(0, totalTarget - totalSavings);
  const momentumPct = totalTarget > 0 ? (totalSavings / totalTarget) * 100 : 0;
  const activeGoals = goals.length - completedGoals;

  const visibleGoals = goals.filter((goal) => {
    const isCompleted = Number(goal.current_amount) >= Number(goal.target_amount);
    if (goalFilter === "completed") return isCompleted;
    if (goalFilter === "in-progress") return !isCompleted;
    return true;
  });

  const upcomingSummary = upcomingGoal
    ? (() => {
        const daysLeft = Math.max(0, Math.ceil((new Date(upcomingGoal.deadline!).getTime() - Date.now()) / 86400000));
        const months = getMonthsRemaining(upcomingGoal.deadline!);
        const remaining = Math.max(0, Number(upcomingGoal.target_amount) - Number(upcomingGoal.current_amount));
        return {
          daysLeft,
          monthlyNeeded: months > 0 ? Math.ceil(remaining / months) : remaining,
        };
      })()
    : null;

  // ── Handlers ──
  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const nextFieldErrors: GoalFieldErrors = {
      title: title.trim() ? "" : "Enter a title for this goal.",
      targetAmount: validatePositiveAmount(targetAmount, "target amount"),
    };
    setGoalFieldErrors(nextFieldErrors);

    const firstInvalidId = nextFieldErrors.title
      ? "goal-title"
      : nextFieldErrors.targetAmount
        ? "goal-target"
        : "";
    if (firstInvalidId) {
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    const onSuccess = () => {
      setIsAddOpen(false);
      setEditingGoalId(null);
      setTitle("");
      setTargetAmount("");
      setCategory("Savings");
      setPriority(3);
      setDeadline("");
      setGoalFieldErrors({});
    };

    if (editingGoalId !== null) {
      updateGoalMut.mutate(
        {
          goal_id: editingGoalId,
          title,
          target_amount: Number(targetAmount),
          category,
          priority,
          deadline: deadline || null,
        },
        { onSuccess },
      );
    } else {
      createGoalMut.mutate(
        {
          title,
          target_amount: Number(targetAmount),
          category,
          priority,
          deadline: deadline || undefined,
        },
        { onSuccess },
      );
    }
  };

  const handleContribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal || !source || updateGoalMut.isPending) return;
    const amountError = validatePositiveAmount(contributeAmount, "contribution amount") ||
      (deposit > available ? "This wallet has insufficient funds." :
        deposit > remainingCents ? "Enter no more than the remaining goal amount." : "");
    setContributionError(amountError);
    if (amountError) {
      document.getElementById("contribute-amount")?.focus();
      return;
    }

    updateGoalMut.mutate(
      { goal_id: selectedGoal.goal_id, add_amount: Number(contributeAmount), note: contributeNote,
        wallet_id: source.wallet_id, expected_amount: Number(selectedGoal.current_amount) },
      {
        onError: error => setContributionError(error.message),
        onSuccess: () => {
          setIsContributeOpen(false);
          setContributeAmount("");
          setContributeNote("");
          setContributionError("");
        },
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteGoalMut.reset();
    setDeleteGoalId(id);
  };

  const confirmDelete = () => {
    if (deleteGoalId) {
      deleteGoalMut.mutate(deleteGoalId, {
        onSuccess: () => {
          setDeleteGoalId(null);
          setSelectedGoalId(null);
        },
      });
    }
  };

  const openContribute = (id: number) => {
    setSelectedGoalId(id);
    setContributionError("");
    setWalletId("");
    setContributeAmount("");
    setContributeNote("");
    setIsContributeOpen(true);
  };

  const openGoalView = (id: number) => {
    setSelectedGoalId(id);
    setIsGoalViewOpen(true);
  };

  const openEditGoal = (goalId: number) => {
    const goal = goals.find((item) => item.goal_id === goalId);
    if (!goal) return;

    setIsGoalViewOpen(false);
    setTitle(goal.title);
    setTargetAmount(goal.target_amount);
    setCategory(goal.category || "Savings");
    setPriority(goal.priority);
    setDeadline(goal.deadline?.slice(0, 10) || "");
    setGoalFieldErrors({});
    setEditingGoalId(goal.goal_id);
    setIsAddOpen(true);
  };

  // Priority number → label
  function priorityLabel(p: number) {
    if (p >= 4) return "High";
    if (p <= 2) return "Low";
    return "Medium";
  }

  // ── Min date for deadline picker = today ──
  const todayStr = new Date().toISOString().split("T")[0];

  if (isLoadingError) return null; // The shared sync banner offers a retry.
  if (isPending) {
    return <PageSkeleton variant="goals" label="Loading savings goals" />;
  }

  return (
    <div className="flex min-h-full min-w-0 flex-col space-y-3 animate-fade-in">

      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-h1 text-h1 text-on-surface">Goals</h1>
        <div>
          <Dialog
            open={isAddOpen}
            onOpenChange={(open) => {
              setIsAddOpen(open);
              if (!open) {
                setEditingGoalId(null);
                setGoalFieldErrors({});
              }
            }}
          >
          <DialogTrigger asChild>
            <button type="button" onClick={() => {
              setEditingGoalId(null);
              setTitle("");
              setTargetAmount("");
              setCategory("Savings");
              setPriority(3);
              setDeadline("");
              setGoalFieldErrors({});
            }} className="flex min-h-9 items-center gap-1.5 rounded-[999px] bg-on-surface px-4 text-sm font-semibold text-surface-container-lowest hover:opacity-85 pointer-coarse:min-h-11">
              <Plus size={16} /> New goal
            </button>
          </DialogTrigger>

          {/* ── Add Goal Dialog ── */}
          <DialogContent
            className="max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto p-5 sm:max-w-[480px]"
            onInteractOutside={(event) => event.preventDefault()}
          >
            <form onSubmit={handleAddGoal} noValidate>
              <DialogHeader>
                <DialogTitle>{editingGoalId === null ? "Create New Goal" : "Edit Goal"}</DialogTitle>
                <DialogDescription>
                  {editingGoalId === null
                    ? "Set a title, target amount, priority, and an optional deadline."
                    : "Update this goal’s details and target date."}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3.5 py-4">
                {/* Title */}
                <div className="space-y-1.5">
                  <Label htmlFor="goal-title">Goal Title</Label>
                  <Input
                    id="goal-title"
                    placeholder="e.g. Emergency Fund, Japan Trip…"
                    value={title}
                    onChange={(event) => {
                      const value = event.target.value;
                      setTitle(value);
                      if (goalFieldErrors.title) {
                        setGoalFieldErrors((current) => ({
                          ...current,
                          title: value.trim() ? "" : "Enter a title for this goal.",
                        }));
                      }
                    }}
                    aria-invalid={Boolean(goalFieldErrors.title)}
                    aria-describedby={goalFieldErrors.title ? "goal-title-error" : undefined}
                    className={cn(
                      goalFieldErrors.title && "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-200",
                    )}
                    required
                  />
                  <FieldError id="goal-title-error" message={goalFieldErrors.title} />
                </div>

                {/* Target Amount */}
                <div className="space-y-1.5">
                  <Label htmlFor="goal-target">Target Amount{showCurrencySymbol ? " (₱)" : ""}</Label>
                  <Input
                    id="goal-target"
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="0.00"
                    value={targetAmount}
                    onChange={(event) => {
                      const value = event.target.value;
                      setTargetAmount(value);
                      if (goalFieldErrors.targetAmount) {
                        setGoalFieldErrors((current) => ({
                          ...current,
                          targetAmount: validatePositiveAmount(value, "target amount"),
                        }));
                      }
                    }}
                    aria-invalid={Boolean(goalFieldErrors.targetAmount)}
                    aria-describedby={goalFieldErrors.targetAmount ? "goal-target-error" : undefined}
                    className={cn(
                      goalFieldErrors.targetAmount && "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-200",
                    )}
                    required
                  />
                  <FieldError id="goal-target-error" message={goalFieldErrors.targetAmount} />
                </div>

                {/* Category + Priority row */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="goal-category">Category</Label>
                    <StyledSelect
                      id="goal-category"
                      value={category}
                      onChange={setCategory}
                      options={Object.keys(CATEGORY_ICONS).map((c) => ({ value: c, label: c }))}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="goal-priority">Priority</Label>
                    <StyledSelect
                      id="goal-priority"
                      value={String(priority)}
                      onChange={(value) => setPriority(Number(value))}
                      options={[
                        { value: "5", label: "High (Urgent)" },
                        { value: "4", label: "High" },
                        { value: "3", label: "Medium" },
                        { value: "2", label: "Low" },
                        { value: "1", label: "Very Low" },
                      ]}
                    />
                  </div>
                </div>

                {/* Deadline */}
                <div className="space-y-1.5">
                  <Label htmlFor="goal-deadline" className="flex items-center gap-2">
                    Target Date
                    <span className="text-[10px] text-on-surface-variant/70 font-normal">(optional)</span>
                  </Label>
                  <DatePicker
                    id="goal-deadline"
                    min={todayStr}
                    value={deadline}
                    onChange={setDeadline}
                    placeholder="Select a target date"
                    aria-label="Target date"
                  />
                  {deadline && targetAmount && Number(targetAmount) > 0 && (() => {
                    const months = getMonthsRemaining(deadline);
                    if (months > 0) {
                      const mo = Math.ceil(Number(targetAmount) / months);
                      return (
                        <p className="text-[12px] text-emerald-700 font-medium flex items-center gap-1 mt-1">
                          <span className="material-symbols-outlined text-[14px]">lightbulb</span>
                          You need to save <strong className="mx-1">{formatCurrency(mo)}/month</strong> to hit this target.
                        </p>
                      );
                    }
                    return (
                      <p className="text-[12px] text-rose-600 font-medium mt-1">
                        ⚠ Deadline is in the same month or past.
                      </p>
                    );
                  })()}
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setIsAddOpen(false); setEditingGoalId(null); }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createGoalMut.isPending || updateGoalMut.isPending}>
                  {createGoalMut.isPending || updateGoalMut.isPending
                    ? "Saving…"
                    : editingGoalId === null
                      ? "Create Goal"
                      : "Save changes"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
          </Dialog>
        </div>
      </header>

      <section className="min-w-0 py-2 text-on-surface">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm text-on-surface-variant">Total saved</h2>
            <BalanceAmount value={formatCurrency(totalSavings)} />
          </div>
          <div className="w-40">
            <StyledSelect id="goal-filter" value={goalFilter} onChange={value => setGoalFilter(value as GoalFilter)} options={GOAL_FILTER_OPTIONS} aria-label="Filter goals" />
          </div>
        </div>
        <details className="text-xs leading-6 text-on-surface-variant">
          <summary className="w-fit cursor-pointer">{activeGoals} in progress · {completedGoals} completed</summary>
          <p>{momentumPct.toFixed(1)}% of all targets · {formatCurrency(totalRemaining)} remaining</p>
          {totalMonthlyNeeded > 0 && <p>{formatCurrency(totalMonthlyNeeded)} per month across upcoming deadlines</p>}
          {upcomingGoal && upcomingSummary && <p className="[overflow-wrap:anywhere]">Next goal · {upcomingGoal.title} · {upcomingSummary.daysLeft} days · {formatCurrency(upcomingSummary.monthlyNeeded)}/month</p>}
        </details>
      </section>

      {/* ── Goal Cards ─────────────────────────────────────────── */}
      <section>
        {goals.length === 0 ? (
          <div className="text-center py-20 text-on-surface-variant">
            <span className="material-symbols-outlined text-[56px] text-on-surface-variant/35">savings</span>
            <p className="mt-4 font-bold text-on-surface">No goals yet</p>
            <p className="text-body-sm mt-1">Click "New Goal" to set your first financial milestone.</p>
          </div>
        ) : visibleGoals.length === 0 ? (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-6 py-16 text-center">
            <span className="material-symbols-outlined text-[48px] text-on-surface-variant/35">filter_alt_off</span>
            <p className="mt-4 font-bold text-on-surface">No {goalFilter === "completed" ? "completed" : "in-progress"} goals</p>
            <p className="mt-1 text-body-sm text-on-surface-variant">Switch the filter to see the other goals.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 text-on-surface">
            {visibleGoals.map(goal => (
              <GoalCard
                key={goal.goal_id}
                title={goal.title}
                targetAmount={Number(goal.target_amount)}
                currentAmount={Number(goal.current_amount)}
                category={goal.category || "Savings"}
                deadline={goal.deadline}
                onContribute={() => openContribute(goal.goal_id)}
                onView={() => openGoalView(goal.goal_id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Goal Details Dialog ────────────────────────────────── */}
      <Dialog
        open={isGoalViewOpen && Boolean(selectedGoal)}
        onOpenChange={(open) => {
          setIsGoalViewOpen(open);
          if (!open) setSelectedGoalId(null);
        }}
      >
        {selectedGoal ? (() => {
          const targetAmount = Number(selectedGoal.target_amount);
          const currentAmount = Number(selectedGoal.current_amount);
          const remaining = Math.max(0, targetAmount - currentAmount);
          const progressPct = currentAmount >= targetAmount ? 100 : Math.min(99, Math.round((currentAmount / targetAmount) * 100));
          const priority = priorityLabel(selectedGoal.priority);
          const months = selectedGoal.deadline ? getMonthsRemaining(selectedGoal.deadline) : 0;
          const monthlyNeeded = selectedGoal.deadline && months > 0
            ? Math.ceil(remaining / months)
            : null;

          return (
            <DialogContent
              className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-[480px] overflow-y-auto p-5"
              onPointerDownOutside={(event) => event.preventDefault()}
            >
              <DialogHeader className="text-left">
                <div className="flex items-start justify-between gap-4 pr-8">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-primary">
                      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                        {currentAmount >= targetAmount ? "check_circle" : CATEGORY_ICONS[selectedGoal.category || "Savings"] || "savings"}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <DialogTitle className="text-lg [overflow-wrap:anywhere]">{selectedGoal.title}</DialogTitle>
                      <DialogDescription>{priority} priority</DialogDescription>
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-3 [overflow-wrap:anywhere]">
                <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant/70">Saved</p>
                      <p className="mt-1 text-xl font-semibold tabular-nums text-on-surface">{formatCurrency(currentAmount)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant/70">Target</p>
                      <p className="mt-1 text-sm font-bold tabular-nums text-on-surface-variant">{formatCurrency(targetAmount)}</p>
                    </div>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-container-high">
                    <div
                      className={`h-full rounded-full ${currentAmount >= targetAmount ? "bg-emerald-400" : "bg-primary"}`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs font-medium text-on-surface-variant">
                    <span>{progressPct}% complete</span>
                    <span>{formatCurrency(remaining)} left</span>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 py-2">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant/70">Category</dt>
                    <dd className="mt-1 text-sm font-bold text-on-surface">{selectedGoal.category || "Savings"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant/70">Target date</dt>
                    <dd className="mt-1 text-sm font-bold text-on-surface">
                      {selectedGoal.deadline ? new Date(selectedGoal.deadline).toLocaleDateString("en-PH", { month: "short", year: "numeric" }) : "Not set"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant/70">Monthly needed</dt>
                    <dd className="mt-1 text-sm font-bold text-on-surface">{monthlyNeeded !== null ? `${formatCurrency(monthlyNeeded)}/mo` : "Not set"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant/70">Status</dt>
                    <dd className="mt-1 text-sm font-bold text-on-surface">{currentAmount >= targetAmount ? "Complete" : "In progress"}</dd>
                  </div>
                </dl>
              </div>

              {currentAmount > 0 && (
                <div className="space-y-2 text-sm">
                  <h3 className="font-semibold">Saved from</h3>
                  {activity.isPending ? <p role="status">Loading deposits…</p> : activity.isError ? <p>Couldn’t load deposits.</p> : (() => {
                    const deposits = activity.data.filter(tx => tx.savings_goal_id === selectedGoal.goal_id);
                    const manual = cents(currentAmount) - deposits.reduce((sum, tx) => sum + cents(tx.amount), 0);
                    return <ul className="max-h-40 divide-y divide-outline-variant/50 overflow-auto">
                      {deposits.map(tx => <li key={tx.trans_id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate">{tx.wallet_type}</p>
                          <p className="text-xs text-on-surface-variant">{new Date(tx.dateoftrans).toLocaleDateString("en-PH", { dateStyle: "medium" })}</p>
                        </div>
                        <strong>{formatCurrency(Number(tx.amount))}</strong>
                      </li>)}
                      {manual > 0 && <li className="flex justify-between gap-2 py-2"><span>Earlier manual savings</span><strong>{formatCurrency(manual / 100)}</strong></li>}
                    </ul>;
                  })()}
                </div>
              )}
              <DialogFooter className="-mx-5 -mb-5 grid grid-cols-2 gap-0 border-t border-outline-variant/40 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => openEditGoal(selectedGoal.goal_id)}
                  className="min-h-12 text-xs font-bold text-on-surface-variant transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsGoalViewOpen(false);
                    handleDelete(selectedGoal.goal_id);
                  }}
                  className="min-h-12 border-l border-outline-variant/40 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose-500 dark:text-rose-300 dark:hover:bg-rose-950"
                >
                  Delete
                </button>
              </DialogFooter>
            </DialogContent>
          );
        })() : null}
      </Dialog>

      {/* ── Contribute Dialog ──────────────────────────────────── */}
      <Dialog
        open={isContributeOpen}
        onOpenChange={(open) => {
          if (updateGoalMut.isPending) return;
          setIsContributeOpen(open);
          if (!open) setContributionError("");
        }}
      >
        <DialogContent
          showCloseButton={!updateGoalMut.isPending}
          className="max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto p-5 sm:max-w-[420px]"
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <form onSubmit={handleContribute} noValidate>
            <DialogHeader>
              <DialogTitle>Add savings</DialogTitle>
              <DialogDescription className="[overflow-wrap:anywhere]">{selectedGoal?.title} · {formatCurrency(remainingCents / 100)} left to save</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="source-wallet">From wallet</Label>
                {!walletQuery.data ? <p role="status" className="text-sm">{walletQuery.isError ? "Wallets unavailable. Retry the refresh." : "Loading wallets…"}</p>
                  : !activeWallets.length ? <Link to="/wallets" className="block text-sm font-semibold text-primary underline">Add or activate a wallet to start saving</Link>
                  : <select id="source-wallet" required value={source?.wallet_id ?? ""}
                      onChange={event => { setWalletId(event.target.value); setContributionError(""); }}
                      className="block h-11 w-full min-w-0 truncate rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm">
                      <option value="" disabled>Choose a wallet</option>
                      {activeWallets.map(wallet => <option key={wallet.wallet_id} value={wallet.wallet_id}>
                        {wallet.name} · {formatCurrency(Number(wallet.calculated_balance))}
                      </option>)}
                    </select>}
                <p className="text-xs text-on-surface-variant">Moves money to this goal without counting it as an expense.</p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                <Label htmlFor="contribute-amount">Amount{showCurrencySymbol ? " (₱)" : ""}</Label>
                {source && maximum > 0 && <button type="button" className="py-1 text-xs font-semibold text-primary"
                  onClick={() => { setContributeAmount((maximum / 100).toFixed(2)); setContributionError(""); }}>Max {formatCurrency(maximum / 100)}</button>}
                </div>
                <Input
                  id="contribute-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={contributeAmount}
                  onChange={(event) => {
                    const value = event.target.value;
                    setContributeAmount(value);
                    if (contributionError) {
                      setContributionError(validatePositiveAmount(value, "contribution amount"));
                    }
                  }}
                  aria-invalid={Boolean(contributionError)}
                  aria-describedby={contributionError ? "contribute-amount-error" : undefined}
                  className={cn(
                    contributionError && "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-200",
                  )}
                  required
                />
                <FieldError id="contribute-amount-error" message={contributionError} />
                {source && <p className="text-xs text-on-surface-variant">
                  {available <= 0 ? "No available funds in this wallet." : deposit > 0 && deposit <= maximum
                    ? "Wallet after saving · " + formatCurrency((available - deposit) / 100)
                    : "Available · " + formatCurrency(available / 100)}
                </p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contribute-note">
                  Note
                  <span className="text-[10px] text-on-surface-variant/70 font-normal ml-2">(optional)</span>
                </Label>
                <Input
                  id="contribute-note"
                  maxLength={500}
                  placeholder="e.g. Monthly allocation"
                  value={contributeNote}
                  onChange={e => setContributeNote(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" disabled={updateGoalMut.isPending} onClick={() => setIsContributeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!source || maximum <= 0 || updateGoalMut.isPending}>
                {updateGoalMut.isPending ? "Adding…" : "Add savings"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirmation Dialog ─────────────────────────── */}
      <RemovalDialog
        open={deleteGoalId !== null}
        title="Delete this goal?"
        description="Wallet deposits will return to their original wallets and the linked transfers will be removed. Earlier manual savings and notes will be deleted without changing any wallet."
        pending={deleteGoalMut.isPending}
        error={deleteGoalMut.error?.message ?? ""}
        action="Delete goal"
        onCancel={() => setDeleteGoalId(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

export default SavingsGoals;
