import { selectTransactions } from "@/lib/wallet-activity";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import {
  budgetQueryKeys,
  publishBudgetSync,
  refreshBudget,
  type BudgetSyncTopic,
} from "@/lib/budget-sync";
import {
  clearChatHistory,
  createTransaction,
  createWallet,
  deleteTransaction,
  deleteWallet,
  fetchChatHistory,
  fetchGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  fetchBudgetSnapshot,
  fetchPlan,
  savePlan,
  type BudgetSnapshot,
  transferFunds,
  updateWallet,
  type Transaction,
  type Wallet,
} from "@/lib/api";

function useBudgetSnapshot<T>(select: (data: BudgetSnapshot) => T, enabled = true) {
  const { user, isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: [...budgetQueryKeys.snapshot, user?.acc_id],
    queryFn: ({ signal }) => fetchBudgetSnapshot(signal),
    enabled: enabled && !!user && isAuthenticated && !isLoading,
    select,
    refetchOnMount: true,
  });
}

const selectWallets = (snapshot: BudgetSnapshot) => snapshot.wallets;

export function useWallets(enabled = true) {
  return useBudgetSnapshot(selectWallets, enabled);
}

export function useTransactions(enabled = true) {
  return useBudgetSnapshot(selectTransactions, enabled);
}

function goalOptions(accountId: number | undefined) {
  return queryOptions({
    queryKey: [...budgetQueryKeys.goals, accountId],
    queryFn: ({ signal }) => fetchGoals(signal),
    enabled: accountId != null,
    staleTime: 30_000,
    gcTime: 30 * 60_000,
    refetchOnMount: true,
  });
}

export function useGoals() {
  const { user } = useAuth();
  return useQuery(goalOptions(user?.acc_id));
}

export function usePrefetchGoals() {
  const client = useQueryClient();
  const { user } = useAuth();
  return () => {
    if (!user) return;
    void import("../pages/SavingsGoals").catch(() => undefined);
    void client.prefetchQuery(goalOptions(user.acc_id));
  };
}

export function useChatHistory(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...budgetQueryKeys.chatHistory, user?.acc_id],
    queryFn: ({ signal }) => fetchChatHistory(signal),
    enabled: enabled && !!user,
  });
}

// Scope refreshes to the account that submitted the mutation. Never patch other
// accounts or apply a transfer to only one half of the wallet/transaction view.
function useBudgetMutation<TData, TVariables = void>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  topic: BudgetSyncTopic,
  movesSavings?: (variables: TVariables) => boolean,
) {
  const client = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn,
    onMutate: () => user?.acc_id,
    onSuccess: async (_, variables, accountId) => {
      if (accountId == null) return;
      const topics: BudgetSyncTopic[] = movesSavings?.(variables) ? [topic, "snapshot"] : [topic];
      await Promise.all(topics.map(key => {
        publishBudgetSync(accountId, key);
        return refreshBudget(client, accountId, key);
      }));
    },
    onError: async (_, variables, accountId) => {
      if (accountId == null || !movesSavings?.(variables)) return;
      await Promise.all([refreshBudget(client, accountId, topic), refreshBudget(client, accountId, "snapshot")]);
    },
  });
}

export const useCreateTransaction = () => useBudgetMutation(createTransaction, "snapshot");
export const useDeleteTransaction = () => useBudgetMutation(deleteTransaction, "snapshot");
export const useCreateWallet = () => useBudgetMutation(createWallet, "snapshot");
export const useUpdateWallet = () => useBudgetMutation(updateWallet, "snapshot");
export const useDeleteWallet = () => useBudgetMutation(deleteWallet, "snapshot");
export const useTransferFunds = () => useBudgetMutation(transferFunds, "snapshot");
export const useClearChatHistory = () => useBudgetMutation(clearChatHistory, "chatHistory");
export const useCreateGoal = () => useBudgetMutation(createGoal, "goals");
export const useUpdateGoal = () => useBudgetMutation(updateGoal, "goals", change => change.add_amount != null);
export const useDeleteGoal = () => useBudgetMutation(deleteGoal, "goals", () => true);

export type { Transaction, Wallet };

export function usePlan() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...budgetQueryKeys.plan, user?.acc_id],
    queryFn: ({ signal }) => fetchPlan(signal),
    enabled: !!user,
    refetchOnMount: true,
  });
}

export function useSavePlan() {
  const client = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: savePlan,
    onMutate: () => user?.acc_id,
    onSuccess: async (_, change, owner) => {
      if (owner == null) return;
      const topics: BudgetSyncTopic[] = ["plan"];
      if (change.action === "advance" && change.walletId) topics.push("snapshot");
      await Promise.all(topics.map(topic => {
        publishBudgetSync(owner, topic);
        return refreshBudget(client, owner, topic);
      }));
    },
    onError: (_, __, owner) => {
      if (owner != null) void refreshBudget(client, owner, "plan");
    },
  });
}
