import assert from "node:assert/strict";
import { localizePublicProduct, yearsOf } from "@/lib/vitrina/queries";

const row = {
  id: "p1",
  externalCode: "A1",
  description: "Prag stânga",
  descriptionRu: "Левый порог",
  isLocal: false,
  salePriceLei: "700.00",
};

assert.equal(localizePublicProduct(row, "ru").description, "Левый порог");
assert.equal(
  localizePublicProduct({ ...row, descriptionRu: null }, "ru").description,
  "Prag stânga",
);
assert.equal(yearsOf({ yearStart: 1995, yearEnd: 2006, yearOpenEnded: false }, "ro"), "1995 – 2006");
assert.equal(yearsOf({ yearStart: 2003, yearEnd: null, yearOpenEnded: true }, "ro"), "2003 – prezent");
assert.equal(yearsOf({ yearStart: 2003, yearEnd: null, yearOpenEnded: false }, "ro"), "din 2003");
assert.equal(yearsOf({ yearStart: null, yearEnd: null, yearOpenEnded: false }, "ro"), null);
// Vitrina e catalog: prețul din CRM nu trebuie să ajungă pe site.
assert.equal(localizePublicProduct(row, "ro").priceLei, null);

console.log("localized catalog data tests passed");
