import assert from "node:assert/strict";
import { test } from "node:test";
import { countByState, stockState } from "../stock-state";

test("starea de pe raft ține cont de stocul minim din fișă, implicit 3", () => {
  assert.equal(stockState(null, null), "0");
  assert.equal(stockState(-1, 5), "0");
  assert.equal(stockState(3, null), "mic");
  assert.equal(stockState(4, null), "ok");
  assert.equal(stockState(4, 6), "mic");
  // Stoc minim 0: oricât e pe raft, e destul.
  assert.equal(stockState(1, 0), "ok");
});

test("numără piesele pe stări și bucățile, fără stocul negativ", () => {
  assert.deepEqual(
    countByState([
      { stock: 5, minStock: null, _count: 2 },
      { stock: 1, minStock: null, _count: 4 },
      { stock: 0, minStock: 2, _count: 3 },
      { stock: null, minStock: null, _count: 1 },
      { stock: -2, minStock: null, _count: 1 },
    ]),
    { parts: { ok: 2, mic: 4, "0": 5 }, pieces: 14, total: 11 },
  );
});
