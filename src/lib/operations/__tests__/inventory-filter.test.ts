import assert from "node:assert/strict";
import {
  inventoryDocumentWhere,
  inventoryWhere,
  normalizeInventoryPage,
  parseDay,
} from "@/lib/operations/inventory-filter";

// Secțiunea Transferuri exclude exact ce se potrivește aici, deci marca unui
// inventar nu poate depinde de depozit sau de perioadă.
const mark = inventoryDocumentWhere();
assert.deepEqual(Object.keys(mark).sort(), ["notes", "transferGroupId", "type"]);

const base = inventoryWhere({ warehouseId: "wh1" });
assert.equal(base.type, "ADJUSTMENT");
assert.equal(base.warehouseId, "wh1");
assert.equal(base.transferGroupId, null, "jumătățile de transfer nu sunt inventare");
assert.deepEqual(base.notes, { startsWith: "Inventar" });
assert.equal(base.documentDate, undefined, "fără interval, fără filtru pe dată");

const ranged = inventoryWhere({ warehouseId: "wh1", from: "2026-08-01", to: "2026-08-31" });
const range = ranged.documentDate as { gte: Date; lte: Date };
assert.equal(range.gte.getTime(), new Date("2026-08-01T00:00:00").getTime());
// Ziua „până la" e inclusivă: limita superioară e ultima milisecundă a zilei.
assert.equal(range.lte.getTime(), new Date("2026-09-01T00:00:00").getTime() - 1);

const openEnded = inventoryWhere({ warehouseId: "wh1", from: "2026-08-01" });
assert.deepEqual(Object.keys(openEnded.documentDate as object), ["gte"]);

assert.equal(inventoryWhere({ warehouseId: "wh1", from: "nu-i dată" }).documentDate, undefined);
// Ziua ajunge în numele fișierului exportat: nimic în afară de o dată curată.
for (const value of ['2026-08-01"; filename="x.exe', "(x)2026-08-01", "2026-08-01\r\n", "2026-8-1", "ă2026-08-01"])
  assert.equal(parseDay(value), null, value);
assert.ok(parseDay("2026-08-01"));

assert.equal(normalizeInventoryPage(undefined), 1);
assert.equal(normalizeInventoryPage("0"), 1);
assert.equal(normalizeInventoryPage("-3"), 1);
assert.equal(normalizeInventoryPage("2.5"), 1);
assert.equal(normalizeInventoryPage("4"), 4);

console.log("inventory filter tests passed");
