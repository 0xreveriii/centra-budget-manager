import type { QueryClient } from "@tanstack/react-query";

export const budgetQueryKeys = {
  plan: ["plan"] as const,
  snapshot: ["budgetSnapshot"] as const,
  goals: ["goals"] as const,
  chatHistory: ["chatHistory"] as const,
};

export type BudgetSyncTopic = keyof typeof budgetQueryKeys;
const CHANNEL_NAME = "centra-budget-sync-v2";
const STORAGE_KEY = "centra-budget-sync-event-v2";
const sourceId = Math.random().toString(36).slice(2);
let channel: BroadcastChannel | null | undefined;

function getChannel() {
  if (channel !== undefined) return channel;
  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
  } catch {
    channel = null;
  }
  return channel;
}

// Ignore a read started before the write, including a first load without cached data.
export async function refreshBudget(
  client: QueryClient,
  accountId: number,
  topic: BudgetSyncTopic,
) {
  const filter = { queryKey: [...budgetQueryKeys[topic], accountId], exact: true };
  await client.cancelQueries(filter);
  await client.invalidateQueries(filter);
}

export function publishBudgetSync(accountId: number, topic: BudgetSyncTopic) {
  if (typeof window === "undefined") return;
  const message = { sourceId, accountId, topic, sentAt: Date.now() };
  try {
    const bus = getChannel();
    if (bus) {
      bus.postMessage(message);
      return;
    }
  } catch {
    // A closed channel can still fall back to storage.
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(message));
  } catch {
    // Browser storage may be disabled. A successful server write must still succeed locally.
  }
}

export function subscribeToBudgetSync(
  accountId: number,
  listener: (topic: BudgetSyncTopic) => void,
) {
  if (typeof window === "undefined") return () => undefined;

  function receive(value: unknown) {
    if (!value || typeof value !== "object") return;
    const { sourceId: sender, accountId: owner, topic } = value as Record<string, unknown>;
    if (typeof sender !== "string" || sender === sourceId || owner !== accountId) return;
    if (typeof topic === "string" && Object.hasOwn(budgetQueryKeys, topic)) {
      listener(topic as BudgetSyncTopic);
    }
  }

  const bus = getChannel();
  const onMessage = (event: MessageEvent<unknown>) => receive(event.data);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      receive(JSON.parse(event.newValue));
    } catch {
      // Ignore malformed storage events.
    }
  };
  bus?.addEventListener("message", onMessage);
  window.addEventListener("storage", onStorage);
  return () => {
    bus?.removeEventListener("message", onMessage);
    window.removeEventListener("storage", onStorage);
  };
}
