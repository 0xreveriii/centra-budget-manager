import { test } from "node:test";
import assert from "node:assert/strict";
import { updateGoalSchema, transferFundsSchema } from "../api/schemas.ts";

const deposit = { goal_id: 7, wallet_id: 4, expected_amount: 0, add_amount: 10.25 };

test("deposits require a wallet and a known starting total", () => {
  assert.equal(updateGoalSchema.safeParse(deposit).success, true);
  for (const invalid of [{ wallet_id: undefined }, { wallet_id: 0 }, { expected_amount: undefined }, { expected_amount: -1 }]) {
    assert.equal(updateGoalSchema.safeParse({ ...deposit, ...invalid }).success, false);
  }
});

test("editing a goal does not require moving funds", () => {
  assert.equal(updateGoalSchema.safeParse({ goal_id: 7, title: "Travel" }).success, true);
});

test("transfers and savings accept only positive amounts that fit the ledger", () => {
  for (const amount of [0, -1, 0.001, 9.999, 10000000000]) {
    assert.equal(updateGoalSchema.safeParse({ ...deposit, add_amount: amount }).success, false);
    assert.equal(transferFundsSchema.safeParse({ from_wallet_id: 4, to_wallet_id: 5, amount }).success, false);
  }
});
