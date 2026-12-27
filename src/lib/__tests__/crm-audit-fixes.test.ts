import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { computeSalePrice } from "@/lib/catalog/pricing";
import { sanitizeSpreadsheetText } from "@/lib/export/xlsx";
import { countOf, formatMoney } from "@/app/crm/_components/format";
import { compareCalendarDays, daysUntil, firstOfMonthOffset } from "@/lib/operations/date-input";
import { parsePendingOperationPayload } from "@/lib/pending-operations/payload";
import { canViewSection } from "@/lib/roles";

test("computeSalePrice never returns 0 lei for small positive acquisition costs", () => {
  assert.equal(computeSalePrice(null), null);
  assert.equal(computeSalePrice(0), 0);
  assert.equal(computeSalePrice(3), 10);
  assert.equal(computeSalePrice(10), 20);
  assert.equal(computeSalePrice(12), 25);
  assert.equal(computeSalePrice(100), 200);
});

test("compareCalendarDays compares Chisinau calendar dates ignoring wall-clock hours", () => {
  const afternoonSale = new Date("2026-06-15T16:45:00+03:00");
  const noonReturnSameDay = new Date("2026-06-15T12:00:00+03:00");
  const previousDayReturn = new Date("2026-06-14T23:30:00+03:00");

  assert.equal(compareCalendarDays(noonReturnSameDay, afternoonSale), 0);
  assert.equal(compareCalendarDays(previousDayReturn, afternoonSale), -1);
  assert.equal(compareCalendarDays(afternoonSale, previousDayReturn), 1);
});

test("firstOfMonthOffset avoids Date.setMonth day-31 overflow", () => {
  const march31 = new Date("2026-03-31T15:00:00+03:00");
  const feb1 = firstOfMonthOffset(march31, 1);
  // În UTC, oricare ar fi fusul serverului: altfel raportul de TVA pierde luna curentă.
  assert.equal(feb1.toISOString(), "2026-02-01T00:00:00.000Z");
});

test("daysUntil counts calendar days in Chisinau, also over the clock change", () => {
  const now = new Date("2026-03-28T23:30:00+02:00");
  assert.equal(daysUntil(new Date("2026-03-28T00:10:00+02:00"), now), 0);
  assert.equal(daysUntil(new Date("2026-03-30T00:10:00+03:00"), now), 2);
  assert.equal(daysUntil(new Date("2026-03-25T12:00:00+02:00"), now), -3);
});

test("countOf follows the Romanian numeral agreement", () => {
  assert.equal(countOf(1, "o vânzare", "vânzări"), "o vânzare");
  assert.equal(countOf(0, "o vânzare", "vânzări"), "0 vânzări");
  assert.equal(countOf(19, "o vânzare", "vânzări"), "19 vânzări");
  assert.equal(countOf(21, "o vânzare", "vânzări"), "21 de vânzări");
  assert.equal(countOf(101, "o vânzare", "vânzări"), "101 vânzări");
  assert.equal(formatMoney(2450), "2.450");
  assert.equal(formatMoney(75360.5), "75.360,50");
});

test("CREDIT and TRANSFER sales require an identified customer", () => {
  assert.throws(
    () =>
      parsePendingOperationPayload("SALE", {
        warehouseId: "wh-1",
        partnerId: null,
        newCustomerName: null,
        documentDate: "2026-06-15",
        notes: null,
        externalNumber: null,
        discountPercent: null,
        cashRegistered: false,
        paymentMethod: "CREDIT",
        lines: [{ productId: "prod-1", quantity: 1, unitPriceLei: 150 }],
      }),
    /necesită selectarea unui client/i,
  );

  const validCashAnonymous = parsePendingOperationPayload("SALE", {
    warehouseId: "wh-1",
    partnerId: null,
    newCustomerName: null,
    documentDate: "2026-06-15",
    notes: null,
    externalNumber: null,
    discountPercent: null,
    cashRegistered: true,
    paymentMethod: "CASH",
    lines: [{ productId: "prod-1", quantity: 1, unitPriceLei: 150 }],
  });
  assert.equal(validCashAnonymous.kind, "SALE");
  assert.equal(validCashAnonymous.payload.paymentMethod, "CASH");
});

test("Azi dashboard, global search, 360 partner drawer and PDF table invariants hold", () => {
  assert.equal(canViewSection("ADMIN", "azi"), true);
  assert.equal(canViewSection("DIRECTOR", "azi"), true);
  assert.equal(canViewSection("ANGAJAT", "azi"), true);

  const crmIndex = readFileSync("src/app/crm/page.tsx", "utf8");
  assert.match(crmIndex, /redirect\("\/crm\/azi"\)/);

  const pdfEngine = readFileSync("src/lib/export/pdf.ts", "utf8");
  assert.match(pdfEngine, /const rowY = doc\.y;/);
  assert.match(pdfEngine, /doc\.y = rowY \+ rowHeight;/);

  const paymentActions = readFileSync("src/app/payment-accounts/actions.ts", "utf8");
  assert.match(paymentActions, /resyncPaymentAccountBuyerAction/);
  assert.match(paymentActions, /unmarkPaymentAccountPaidAction/);
  assert.match(paymentActions, /duplicatePaymentAccountAction/);

  // Formula injection neutralization in Excel exports
  assert.equal(sanitizeSpreadsheetText("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeSpreadsheetText("+HYPERLINK(\"https://evil.test\")"), "'+HYPERLINK(\"https://evil.test\")");
  assert.equal(sanitizeSpreadsheetText("@SUM(A1:A5)"), "'@SUM(A1:A5)");
  assert.equal(sanitizeSpreadsheetText("-CMD()"), "'-CMD()");
  assert.equal(sanitizeSpreadsheetText("-"), "-");
  assert.equal(sanitizeSpreadsheetText("—"), "—");
  assert.equal(sanitizeSpreadsheetText("-150.50"), "-150.50");
  assert.equal(sanitizeSpreadsheetText("Piesă normală"), "Piesă normală");

  // No dev bypass backdoor in proxy or 2FA access state
  const proxySource = readFileSync("src/proxy.ts", "utf8");
  const accessStateSource = readFileSync("src/lib/auth/two-factor/access-state.ts", "utf8");
  assert.doesNotMatch(proxySource, /NADIN_LAB_BYPASS/);
  assert.doesNotMatch(accessStateSource, /NADIN_LAB_BYPASS/);
});
