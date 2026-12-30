import { test } from "node:test";
import assert from "node:assert/strict";
import { QueryClient, QueryObserver, onlineManager } from "@tanstack/react-query";
import { budgetQueryKeys, refreshBudget, subscribeToBudgetSync, publishBudgetSync } from "../src/lib/budget-sync.ts";
import { isWalletActive, groupWalletActivity, selectTransactions, walletHasTransaction } from "../src/lib/wallet-activity.ts";

const queryKey = [...budgetQueryKeys.snapshot, 1];

test("wallet activity preserves order and counts each side of a transfer once", () => {
  const deposit = { type: "Income", wallet_id: 4, amount: "100.00" };
  const payment = { type: "Expense", wallet_id: 7, amount: "8.50" };
  const transfer = { type: "Transfer", wallet_id: 4, transfer_from_wallet_id: 4, transfer_to_wallet_id: 7, amount: "30.25" };
  const history = groupWalletActivity([payment, transfer, deposit, { wallet_id: null, type: "Expense", amount: "15" }]);
  assert.equal(history.size, 2);
  assert.deepEqual(history.get(4), { transactions: [transfer, deposit], in: 100, out: 30.25 });
  assert.deepEqual(history.get(7), { transactions: [payment, transfer], in: 30.25, out: 8.5 });
});

const snapshot = { wallets: [{ calculated_balance: "24.00" }], transactions: [{ trans_id: 2 }] };

test("a save supersedes an older first load and updates both observers together", async () => {
  const client = new QueryClient();
  const otherKey = [...budgetQueryKeys.snapshot, 2];
  client.setQueryData(otherKey, "unchanged");
  let calls = 0;
  let aborted = false;
  let resolveOld;
  const old = new Promise(resolve => { resolveOld = resolve; });
  const queryFn = ({ signal }) => {
    if (++calls > 1) return snapshot;
    signal.addEventListener("abort", () => { aborted = true; });
    return old;
  };
  const balances = new QueryObserver(client, { queryKey, queryFn, select: x => x.wallets });
  const activity = new QueryObserver(client, { queryKey, queryFn, select: x => x.transactions });
  const stopA = balances.subscribe(() => {});
  const stopB = activity.subscribe(() => {});
  await refreshBudget(client, 1, "snapshot");
  resolveOld({ wallets: [], transactions: [] });
  await old;
  assert.equal(aborted, true);
  assert.equal(calls, 2);
  assert.deepEqual(balances.getCurrentResult().data, snapshot.wallets);
  assert.deepEqual(activity.getCurrentResult().data, snapshot.transactions);
  assert.equal(client.getQueryState(otherKey).isInvalidated, false);
  stopA();
  stopB();
  client.clear();
});

test("a failed background refresh retains the previous snapshot until retry", async () => {
  const client = new QueryClient();
  client.setQueryData(queryKey, snapshot);
  let fail = true;
  const observer = new QueryObserver(client, {
    queryKey, staleTime: Infinity, retry: false,
    queryFn: async () => {
      if (fail) throw new Error("unavailable");
      return { wallets: [], transactions: [] };
    },
  });
  const stop = observer.subscribe(() => {});
  await refreshBudget(client, 1, "snapshot");
  assert.equal(observer.getCurrentResult().isRefetchError, true);
  assert.deepEqual(observer.getCurrentResult().data, snapshot);
  fail = false;
  await observer.refetch();
  assert.equal(observer.getCurrentResult().isError, false);
  assert.deepEqual(observer.getCurrentResult().data, { wallets: [], transactions: [] });
  stop();
  client.clear();
});

test("tabs ignore unrelated accounts, unknown topics and their own messages", async () => {
  globalThis.window = new EventTarget();
  const events = [];
  const bus = new EventTarget();
  globalThis.BroadcastChannel = class {
    constructor() { return bus; }
  };
  bus.postMessage = data => bus.dispatchEvent(new MessageEvent("message", { data }));
  const stop = subscribeToBudgetSync(1, topic => events.push(topic));
  publishBudgetSync(1, "snapshot");
  bus.postMessage({ sourceId: "other", accountId: 2, topic: "snapshot" });
  bus.postMessage({ sourceId: "other", accountId: 1, topic: "constructor" });
  bus.postMessage({ sourceId: "other", accountId: 1, topic: "snapshot" });
  stop();
  bus.postMessage({ sourceId: "other", accountId: 1, topic: "goals" });
  assert.deepEqual(events, ["snapshot"]);
  bus.postMessage = () => { throw new Error("blocked"); };
  assert.doesNotThrow(() => publishBudgetSync(1, "goals"));
  delete globalThis.window;
});

test("transfers appear under both wallets even after renaming", () => {
  const transfer = { wallet_id: 4, transfer_from_wallet_id: 4, transfer_to_wallet_id: 7, wallet_type: "Old label" };
  assert.equal(walletHasTransaction(transfer, 4), true);
  assert.equal(walletHasTransaction(transfer, 7), true);
  assert.equal(walletHasTransaction(transfer, 1), false);
});

test("transfer rows use current names without changing the stored record", () => {
  const transfer = { type: "Transfer", transfer_from_wallet_id: 1, transfer_to_wallet_id: 2, description: "Transfer A to B" };
  const [row] = selectTransactions({
    wallets: [{ wallet_id: 1, name: "Bank" }, { wallet_id: 2, name: "Cash" }],
    transactions: [transfer],
  });
  assert.equal(row.wallet_type, "Bank → Cash");
  assert.equal(row.description, "Transfer Bank to Cash");
  assert.equal(transfer.description, "Transfer A to B");
});

test("an offline invalidation refreshes the active snapshot on reconnect", async () => {
  const client = new QueryClient();
  client.mount();
  client.setQueryData(queryKey, snapshot);
  const observer = new QueryObserver(client, {
    queryKey, staleTime: Infinity, retry: false, refetchOnReconnect: "always",
    queryFn: async () => ({ ...snapshot, transactions: [] }),
  });
  const stop = observer.subscribe(() => {});
  try {
    onlineManager.setOnline(false);
    await refreshBudget(client, 1, "snapshot");
    assert.equal(observer.getCurrentResult().isPaused, true);
    onlineManager.setOnline(true);
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.deepEqual(observer.getCurrentResult().data.transactions, []);
  } finally {
    onlineManager.setOnline(true);
    stop();
    client.unmount();
    client.clear();
  }
});

test("goal deposits reduce one active wallet without duplicating its activity", () => {
  const saved = { type: "Transfer", category: "savings", savings_goal_id: 81, wallet_id: 3,
    transfer_from_wallet_id: 3, transfer_to_wallet_id: null, amount: "25.75" };
  const activity = groupWalletActivity([saved]);
  assert.equal(activity.size, 1);
  assert.deepEqual(activity.get(3), { transactions: [saved], in: 0, out: 25.75 });
  assert.equal(isWalletActive({ status: "active" }), true);
  assert.equal(isWalletActive({ status: "ARCHIVED" }), false);
});
