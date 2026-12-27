import assert from "node:assert/strict";
import { priceMoves, unitProfit } from "@/lib/reports/price-moves";

const change = (costBefore: number | null, costAfter: number | null, saleBefore: number | null, saleAfter: number | null) => ({
  costBefore,
  costAfter,
  saleBefore,
  saleAfter,
});

assert.deepEqual(unitProfit(change(317, 342.05, 650, 640.1)), { before: 333, after: 298.05 });
assert.equal(unitProfit(change(null, 342, 650, 640)), null, "primul cost nu are cu ce fi comparat");

const moves = priceMoves([
  change(100, 110, 200, 200), // costul +10%, profitul scade
  change(100, 100, 200, 240), // prețul +20%, profitul crește
  change(100, 120, 200, 220), // costul +20%, prețul +10%, profitul rămâne
  change(null, 50, null, 90), // piesă nouă: nu intră în medii
]);
assert.equal(moves.count, 4);
assert.equal(Math.round(moves.cost! * 100), 15);
assert.equal(Math.round(moves.sale! * 100), 15);
assert.deepEqual([moves.up, moves.same, moves.down], [1, 1, 1]);
assert.equal(priceMoves([]).cost, null);
