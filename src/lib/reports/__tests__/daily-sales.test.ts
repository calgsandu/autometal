import assert from "node:assert/strict";
import { stripDays, usualDayLei } from "@/lib/reports/daily-sales";

const day = (key: string, lei: number) => ({ key, count: 1, lei });
const week = [100, 200, 300, 400, 500].map((lei, i) => day(`2026-12-0${i + 1}`, lei));

assert.equal(usualDayLei(week, "2026-12-27"), 300);
// Ziua de azi nu s-a terminat: nu trage media în jos.
assert.equal(usualDayLei([...week, day("2026-12-27", 10)], "2026-12-27"), 300);
// Zilele închise nu sunt zile obișnuite.
assert.equal(usualDayLei([...week, day("2026-12-06", 0)], "2026-12-27"), 300);
assert.equal(usualDayLei(week.slice(0, 4), "2026-12-27"), null);

assert.deepEqual(stripDays("2026-12-27", "2026-12-27", 3), ["2026-12-25", "2026-12-26", "2026-12-27"]);
// Trecerea la ora de vară (29 martie) nu sare și nu dublează o zi.
assert.deepEqual(stripDays("2026-03-30", "2026-03-30", 3), ["2026-03-28", "2026-03-29", "2026-03-30"]);
const older = stripDays("2026-10-01", "2026-12-27");
assert.equal(older.length, 28);
assert.equal(older.at(-1), "2026-10-08");
assert.ok(older.includes("2026-10-01"));

console.log("daily sales tests passed");
