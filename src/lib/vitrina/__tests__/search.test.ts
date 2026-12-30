import assert from "node:assert/strict";
import { buildMatcher, matchesCode, narrowToCar, searchEntry, SIDE_WORDS, typeRank, type SearchEntry } from "@/lib/vitrina/search";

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

// Codul se arată în rezultate doar când a fost căutat; un an sau un cuvânt nu e cod.
for (const query of ["P14623 1", "p146231", "4623", "prag vito P14623"]) assert.equal(matchesCode(query, "P14623 1"), true, query);
for (const query of ["prag vito", "2006", "golf 4", ""]) assert.equal(matchesCode(query, "P2006 4"), false, query);
assert.equal(matchesCode("506584", null), false);

// Numărul mașinii, cum îl scrie clientul; în catalog e „Golf IV”, „T-4”, „RAV-4”, „Vito W639”.
const cars = (...names: string[]) => names.map((name) => ({ entry: searchEntry(["Prag 4/5 uși", name], [null], [], [name]) }));
const golfs = cars("Volkswagen Golf II", "Volkswagen Golf III", "Volkswagen Golf IV", "Volkswagen Golf V", "Volkswagen Golf V Plus");
const found = (query: string, rows = golfs) =>
  narrowToCar(query, rows.filter(({ entry }) => matches(query, entry))).map(({ entry }) => entry.cars);
for (const query of ["golf 4", "prag golf 4", "golf4", "vw golf 4", "гольф 4", "гольф4", "golf iv", "Golf IV prag"]) {
  assert.deepEqual(found(query), ["volkswagen golf iv"], query);
}
assert.deepEqual(found("golf ii"), ["volkswagen golf ii"]);
assert.deepEqual(found("golf 5"), ["volkswagen golf v", "volkswagen golf v plus"]);
assert.deepEqual(found("mazda 3", cars("Mazda 3", "Mazda 323", "Mazda 6")), ["mazda 3"]);
// Cifra care nu numește o mașină nu ascunde nimic.
for (const query of ["golf", "golf 9", "prag 4 usi golf"]) assert.equal(found(query).length, golfs.length, query);
for (const [query, name] of [["t4", "Volkswagen T-4"], ["т4", "Volkswagen T-4"], ["vw t4", "Volkswagen T-4"], ["rav4", "Toyota RAV-4"], ["vito639", "Mercedes-Benz Vito W639"]]) {
  assert.deepEqual(found(query, cars(name, "Volkswagen T-5")), [name.toLowerCase()], query);
}

console.log("storefront search tests passed");
