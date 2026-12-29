import { useEffect, useSyncExternalStore } from "react";
import { focusManager, onlineManager, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { budgetQueryKeys, refreshBudget, subscribeToBudgetSync } from "@/lib/budget-sync";

export function BudgetRealtimeSync() {
  const client = useQueryClient();
  const { user } = useAuth();
  const accountId = user?.acc_id;
  const cache = client.getQueryCache();
  const online = useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline(),
  );
  const filters = {
    type: "active" as const,
    predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
      queryKey[1] === accountId &&
      (queryKey[0] === budgetQueryKeys.plan[0] || queryKey[0] === budgetQueryKeys.snapshot[0] || queryKey[0] === budgetQueryKeys.goals[0]),
  };
  const failed = useSyncExternalStore(
    (listener) => cache.subscribe(listener),
    () => cache.findAll(filters).some((query) => query.state.status === "error"),
  );

  useEffect(() => {
    if (accountId == null) return;
    return subscribeToBudgetSync(accountId, (topic) => {
      void refreshBudget(client, accountId, topic);
    });
  }, [client, accountId]);

  // Catch changes made on another device, or missed while storage was blocked.
  useEffect(() => {
    if (accountId == null || !online) return;
    const timer = window.setInterval(() => {
      if (!focusManager.isFocused()) return;
      for (const key of [budgetQueryKeys.snapshot, budgetQueryKeys.goals, budgetQueryKeys.plan]) {
        void client.refetchQueries(
          { queryKey: [...key, accountId], exact: true, type: "active", stale: true },
          { cancelRefetch: false },
        );
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [accountId, client, online]);

  if (accountId == null || (online && !failed)) return null;
  return (
    <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-sm text-on-surface">
      {online ? "Budget refresh failed. Figures may be out of date." : "You’re offline. Centra will refresh when you reconnect."}
      {online && (
        <button className="shrink-0 font-semibold text-primary underline" onClick={() => void client.refetchQueries(filters)}>
          Retry
        </button>
      )}
    </div>
  );
}
