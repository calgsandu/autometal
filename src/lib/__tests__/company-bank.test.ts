import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { companyBank } from "@/lib/company-bank";
import { buildPaymentAccountEFacturaXml } from "@/lib/e-factura/payment-account";

const FAKE = {
  COMPANY_IBAN: "MD00XX000000000000000001",
  COMPANY_BANK_NAME: "Banca Exemplu",
  COMPANY_BANK_CODE: "EXEMMD2X",
  COMPANY_DIRECTOR: "Ion Exemplu",
  COMPANY_CHIEF_ACCOUNTANT: "Ana Exemplu",
};
Object.assign(process.env, FAKE);
assert.deepEqual(Object.values(companyBank()), Object.values(FAKE));

const xml = buildPaymentAccountEFacturaXml({
  id: "cont-1",
  issueDate: new Date("2026-07-14T12:00:00.000Z"),
  fulfilledAt: null,
  customerIdno: "1000000000001",
  customerIban: "MD00XX000000000000000002",
  lines: [
    {
      productCode: "P1",
      description: "Prag",
      unitOfMeasure: "buc.",
      quantity: 1,
      unitPriceNet: 100,
      totalNet: 100,
      totalVat: 20,
      totalGross: 120,
    },
  ],
});
assert.match(xml, /<BankAccount Account="MD00XX000000000000000001"\/>/);

// Fără setări, documentul se oprește: nu pleacă la client unul fără IBAN.
process.env.COMPANY_IBAN = " ";
assert.throws(companyBank, /Lipsește COMPANY_IBAN/);

// Codul e public pe GitHub: niciun IBAN adevărat nu are voie să ajungă în el.
let found = "";
try {
  found = execFileSync("git", ["grep", "-ohiE", "\\bMD[0-9]{2}[A-Z0-9]{20}\\b", "--", ".", ":!pnpm-lock.yaml"], { encoding: "utf8" });
} catch {
  // `git grep` iese cu 1 când nu găsește nimic.
}
// Al doilea e exemplul din registrul internațional IBAN, arătat în formularul de parteneri.
const real = found.split("\n").filter((iban) => iban && !/^MD00XX|^MD24AG000225100013104168$/i.test(iban));
assert.equal(real.length, 0, "Un IBAN adevărat a ajuns în cod.");

console.log("company bank tests passed");
