import { selectTransactions } from "@/lib/wallet-activity";
import {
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
  type Goal,
} from "@/lib/api";

export { budgetQueryKeys } from "@/lib/budget-sync";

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

export function useTransactions() {
  return useBudgetSnapshot(selectTransactions);
}

export function useGoals() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...budgetQueryKeys.goals, user?.acc_id],
    queryFn: ({ signal }) => fetchGoals(signal),
    enabled: !!user,
    staleTime: 30_000,
    gcTime: 30 * 60_000,
  });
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
) {
  const client = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn,
    onMutate: () => user?.acc_id,
    onSuccess: async (_result, _variables, accountId) => {
      if (accountId == null) return;
      publishBudgetSync(accountId, topic);
      await refreshBudget(client, accountId, topic);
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
export const useUpdateGoal = () => useBudgetMutation(updateGoal, "goals");
export const useDeleteGoal = () => useBudgetMutation(deleteGoal, "goals");

export type { Transaction, Wallet, Goal };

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
