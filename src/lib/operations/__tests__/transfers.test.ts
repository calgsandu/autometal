import assert from "node:assert/strict";
import { test } from "node:test";
import { pairTransfers } from "../transfers";

const doc = (id: string, transferGroupId: string | null, ...quantities: number[]) => ({
  id,
  transferGroupId,
  lines: quantities.map((quantity) => ({ quantity })),
});

test("jumătățile unui transfer devin un singur drum, oricare ar veni prima", () => {
  const [first, second, ...rest] = pairTransfers([doc("9", "a", 2, 1), doc("8", "a", -2, -1), doc("6", "b", -4), doc("7", "b", 4)]);
  assert.deepEqual([first.from?.id, first.to?.id], ["8", "9"]);
  assert.deepEqual([second.from?.id, second.to?.id], ["6", "7"]);
  assert.equal(rest.length, 0);
});

test("ajustările fără pereche rămân singure, cu capătul după semn", () => {
  assert.deepEqual(
    pairTransfers([doc("1", null, 3), doc("2", null, -3)]).map(({ from, to }) => [from?.id ?? null, to?.id ?? null]),
    [[null, "1"], ["2", null]],
  );
});
