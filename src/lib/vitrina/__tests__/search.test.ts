import assert from "node:assert/strict";
import { buildMatcher, searchEntry, type SearchEntry } from "@/lib/vitrina/search";

const entry = searchEntry(
  ["Prag / lung / întreg / L", "Порог / длинный / L", "Prag", "Порог", "MERCEDES-BENZ", "VITO W638"],
  ["P14623 1"],
  [{ yearStart: 1995, yearEnd: 2003, yearOpenEnded: false }],
);
const door = searchEntry(["Panou ușă față", "SPRINTER"], [null], []);
const sill = searchEntry(["Prag 4/5uși", "SPRINTER"], [null], []);
const matches = (query: string, target: SearchEntry = entry) =>
  buildMatcher(query)?.(target) ?? false;

for (const query of ["praguri vito", "PRAG vito", "пороги вито", "порог мерседес", "prag vito 1998", "P146231", "p14623 1"]) {
  assert.equal(matches(query), true, query);
}
for (const query of ["praguri golf", "prag vito 2010", "aripa vito", "P999991"]) {
  assert.equal(matches(query), false, query);
}
assert.equal(matches("usa sprinter", door), true);
assert.equal(matches("uși sprinter", sill), true);
const smooth = searchEntry(["Panou lateral fără găuri", "SPRINTER"], [null], []);
assert.equal(matches("faruri", smooth), false);
assert.equal(matches("panou fara gauri", smooth), true);
assert.equal(buildMatcher(" a "), null);

console.log("storefront search tests passed");
