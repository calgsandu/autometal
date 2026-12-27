import assert from "node:assert/strict";
import test from "node:test";
import { withBalances } from "@/lib/partners/ledger";

test("soldul de lângă fiecare mișcare pornește de la cel de azi și ajunge la zero", () => {
  // De la cea mai nouă la cea mai veche, ca în fișă.
  const entries = [{ amountLei: -100.1 }, { amountLei: -50 }, { amountLei: 200.2 }, { amountLei: 300 }];
  const rows = withBalances(entries, 350.1);

  assert.deepEqual(rows.map((row) => row.after), [350.1, 450.2, 500.2, 300]);
  assert.equal(rows.at(-1)!.after - rows.at(-1)!.entry.amountLei, 0);
});
