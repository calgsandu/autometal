import assert from "node:assert/strict";
import { buildMatcher, searchEntry, SIDE_WORDS, typeRank, type SearchEntry } from "@/lib/vitrina/search";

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

// În prețuri partea e „L” sau „R”; clientul o scrie cu cuvinte, în limba lui.
const left = searchEntry(["Prag / lung / L", SIDE_WORDS.L, "VITO"], [null], []);
const either = searchEntry(["Prag / element / L==R", SIDE_WORDS.LR, "VITO"], [null], []);
for (const query of ["prag stânga vito", "prag stg", "prag partea stanga", "левый пороги вито", "prag stang"]) {
  assert.equal(matches(query, searchEntry(["Prag / Порог / L", SIDE_WORDS.L, "VITO"], [null], [])), true, query);
}
for (const query of ["prag dreapta", "prag drept vito", "правый vito"]) {
  assert.equal(matches(query, left), false, query);
  assert.equal(matches(query, either), true, query);
}

// „aripa” numește categoria Aripă; „Arcă aripă spate” doar o pomenește în denumire.
const rank = (query: string, ...names: string[]) => typeRank(query, names);
assert.ok(rank("aripa golf 4", "Aripă", "Крыло") > rank("aripa golf 4", "Arcă", "Арка"));
assert.ok(rank("крылья гольф", "Aripă", "Крыло") > 0);
assert.ok(rank("praguri", "Prag") > rank("praguri", "Prag + arcă"));
assert.ok(rank("prag arca", "Prag + arcă") > rank("prag arca", "Prag"));
assert.equal(rank("golf", "Aripă", "Крыло"), 0);

console.log("storefront search tests passed");
