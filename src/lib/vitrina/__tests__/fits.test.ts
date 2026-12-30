import assert from "node:assert/strict";
import { countParts, fits, type PartCount } from "@/lib/vitrina/fits";

assert.equal(fits({ from: 1995, to: 2006 }, 2006), true);
assert.equal(fits({ from: 1995, to: 2006 }, 2007), false);
assert.equal(fits({ from: 1995, to: null }, 1996), false);
assert.equal(fits({ from: null, to: null }, 2020), true);
assert.equal(fits({ from: 1995, to: 2006 }, null), true);

const parts: PartCount[] = [
  [0, 12, 1995, 2006],
  [0, 3, 2006, 2018],
  [1, 5, null, null],
];
assert.equal(countParts(parts, null, null), 20);
assert.equal(countParts(parts, 0, 2006), 15);
assert.equal(countParts(parts, 0, 2010), 3);
assert.equal(countParts(parts, 1, 1980), 5);

console.log("vitrina fits tests passed");
