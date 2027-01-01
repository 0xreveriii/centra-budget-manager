import { test } from "node:test";
import assert from "node:assert/strict";
import { getTransactionStyle } from "../src/lib/transaction-style.ts";

test("saved categories determine the same icon in summaries and individual rows", () => {
  for (const category of ["food", "transport", "shopping", "bills", "health", "travel", "other"]) {
    const row = getTransactionStyle(category, "Grab food and lunch", "Expense");
    assert.equal(row, getTransactionStyle(category.toUpperCase(), null, "Expense"));
  }
  assert.notEqual(getTransactionStyle("transport", "GrabFood", "Expense"), getTransactionStyle("food", "Grab", "Expense"));
});

test("transfers ignore wallet names, income categories stay distinct", () => {
  assert.equal(getTransactionStyle(null, "Cash to food", "Transfer"), getTransactionStyle("transfer", null, "Transfer"));
  const income = ["salary", "bonus", "freelance", "refund", "savings", "other_income"];
  assert.equal(new Set(income.map(category => getTransactionStyle(category, "salary", "Income").icon)).size, income.length);
});

test("legacy transactions without a category can still use description hints", () => {
  assert.equal(getTransactionStyle(null, "Groceries", "Expense"), getTransactionStyle("food", "", "Expense"));
  assert.equal(getTransactionStyle("", "Grab ride", "Expense"), getTransactionStyle("transport", "", "Expense"));
});

test("local transpo labels take precedence over generic travel hints", () => {
  const commute = "Ayala to United Travel Transpo";
  const transport = getTransactionStyle("transport", "", "Expense");
  assert.equal(getTransactionStyle(null, commute, "Expense"), transport);
  assert.equal(getTransactionStyle("Transpo", commute, "Expense"), transport);
  assert.equal(getTransactionStyle("travel", commute, "Expense"), getTransactionStyle("travel", "", "Expense"));
});

test("transactions distinguish goal deposits from ordinary wallet transfers", () => {
  const deposit = getTransactionStyle("savings", "Saved for lunch", "Transfer");
  assert.equal(deposit, getTransactionStyle("savings", null, "Income"));
  assert.notEqual(deposit, getTransactionStyle("transfer", "Savings to Cash", "Transfer"));
});
