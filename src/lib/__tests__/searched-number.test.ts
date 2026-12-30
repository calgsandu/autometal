import assert from "node:assert/strict";
import { searchedNumber } from "@/lib/searched-number";

assert.equal(searchedNumber("412"), 412);
assert.equal(searchedNumber(" #412 "), 412);
assert.equal(searchedNumber("# 412"), 412);
assert.equal(searchedNumber("999999999"), 999999999);

// Cod de fabrică, telefon, IDNO: peste 4 octeți, baza le respingea și cădea toată căutarea.
for (const text of ["9066370135", "2147483648", "37368677885", "1017600020085"])
  assert.equal(searchedNumber(text), null, text);

for (const text of ["", "#", "aripa", "P14903 1", "-5", "4.5", "1e9", "##4"])
  assert.equal(searchedNumber(text), null, text);

// „?year=a&year=b” ajunge aici ca listă, orice ar spune tipul.
assert.equal(searchedNumber(["2001", "2005"] as unknown as string), null);

console.log("searched number test passed");
