import { test } from "node:test";
import assert from "node:assert/strict";
import { DATE_RANGE_OPTIONS, getDateRangeBounds } from "../src/lib/dashboard-period.ts";

test("previous month from March 31 spans all of February, including leap day", () => {
  const { start, end } = getDateRangeBounds("Month", -1, new Date(2024, 2, 31));
  assert.deepEqual(start, new Date(2024, 1, 1));
  assert.deepEqual(end, new Date(2024, 1, 29, 23, 59, 59, 999));
});

test("weeks roll across the year boundary and include today", () => {
  const { start, end } = getDateRangeBounds("Week", 0, new Date(2026, 0, 2, 11));
  assert.deepEqual(start, new Date(2025, 11, 27));
  assert.deepEqual(end, new Date(2026, 0, 2, 23, 59, 59, 999));
});

test("quarters use calendar boundaries", () => {
  const { start, end } = getDateRangeBounds("Quarter", -1, new Date(2026, 1, 2));
  assert.deepEqual(start, new Date(2025, 9, 1));
  assert.deepEqual(end, new Date(2025, 11, 31, 23, 59, 59, 999));
});

test("consecutive periods do not skip or double-count any timestamps", () => {
  for (const range of DATE_RANGE_OPTIONS) {
    const reference = new Date(2026, 2, 31, 14);
    for (let offset = 0; offset >= -15; offset--) {
      const current = getDateRangeBounds(range, offset, reference);
      const prior = getDateRangeBounds(range, offset - 1, reference);
      assert.equal(prior.end.getTime() + 1, current.start.getTime(), range);
    }
  }
});
