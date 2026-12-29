import type { BudgetSnapshot, Transaction } from "./api";

export function walletHasTransaction(transaction: Transaction, walletId: number) {
  return transaction.wallet_id === walletId ||
    transaction.transfer_from_wallet_id === walletId ||
    transaction.transfer_to_wallet_id === walletId;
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
