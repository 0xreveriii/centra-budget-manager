import type { BudgetSnapshot, Transaction } from "./api";

export function isWalletActive(wallet: { status: string }) {
  return wallet.status?.toUpperCase() === "ACTIVE";
}

export function walletHasTransaction(transaction: Transaction, walletId: number) {
  return transaction.wallet_id === walletId ||
    transaction.transfer_from_wallet_id === walletId ||
    transaction.transfer_to_wallet_id === walletId;
}

// Index the snapshot once, preserving server order and counting each transfer
// once per wallet even if wallet_id also names the sending wallet.
export function groupWalletActivity(transactions: Transaction[]) {
  const activity = new Map<number, { transactions: Transaction[]; in: number; out: number }>();
  for (const tx of transactions) {
    const amount = Number(tx.amount);
    const ids = new Set([tx.wallet_id, tx.transfer_from_wallet_id, tx.transfer_to_wallet_id]);
    for (const id of ids) {
      if (id == null) continue;
      let wallet = activity.get(id);
      if (!wallet) {
        wallet = { transactions: [], in: 0, out: 0 };
        activity.set(id, wallet);
      }
      wallet.transactions.push(tx);
      if (tx.type === "Income" || tx.transfer_to_wallet_id === id) wallet.in += amount;
      if (tx.type === "Expense" || tx.transfer_from_wallet_id === id) wallet.out += amount;
    }
  }
  return activity;
}

// The stored transfer description contains the original names. Resolve both
// sides from the same snapshot so wallet renames are consistent in every view.
export function selectTransactions({ wallets, transactions }: BudgetSnapshot) {
  const names = new Map(wallets.map((wallet) => [wallet.wallet_id, wallet.name]));
  return transactions.map((tx) => {
    if (tx.type !== "Transfer" || tx.transfer_from_wallet_id == null || tx.transfer_to_wallet_id == null) return tx;
    const from = names.get(tx.transfer_from_wallet_id);
    const to = names.get(tx.transfer_to_wallet_id);
    return from && to
      ? { ...tx, description: "Transfer " + from + " to " + to, wallet_type: from + " → " + to }
      : tx;
  });
}
