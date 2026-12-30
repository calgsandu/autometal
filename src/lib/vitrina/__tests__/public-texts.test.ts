import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { faqItems, plainText, privacyDoc, termsDoc, type InfoDoc } from "@/lib/vitrina/info";
import { brandMeta, carName, carTypeMeta, modelMeta, partMeta, stockLead, typeLead } from "@/lib/vitrina/phrases";
import { pageMetadata } from "@/lib/vitrina/seo";
import { breadcrumbNode, jsonLd, partNodes, storeNode } from "@/lib/vitrina/structured-data";

const LOCALES = ["ro", "ru"] as const;
const text = (doc: InfoDoc) => JSON.stringify(doc);

// Textele legale spun același lucru în ambele limbi și identifică firma.
for (const build of [privacyDoc, termsDoc]) {
  const [ro, ru] = LOCALES.map(build);
  assert.equal(ro.sections.length, ru.sections.length);
  ro.sections.forEach((section, index) => {
    const shape = (body: (string | string[])[]) => body.map((block) => (Array.isArray(block) ? block.length : 0));
    assert.deepEqual(shape(section.body), shape(ru.sections[index].body), section.title);
  });
  for (const doc of [ro, ru]) {
    assert.ok(text(doc).includes(COMPANY.idno));
    assert.ok(text(doc).includes(STORE.phone));
  }
}

// Datele interne ale firmei nu ajung pe site.
const facts = { products: 2087, models: 200, brands: ["Ford", "Opel"], types: "praguri și arce", pricesShown: false };
const published = LOCALES.map((locale) =>
  [text(privacyDoc(locale)), text(termsDoc(locale)), JSON.stringify(faqItems(locale, facts)), jsonLd([storeNode(locale)])].join(),
).join();
for (const secret of [COMPANY.iban, COMPANY.director, COMPANY.chiefAccountant, COMPANY.bankName]) {
  assert.ok(!published.includes(secret), `apare pe site: ${secret}`);
}
// Nici prin JavaScript: componentele din browser iau magazinul din `store.ts`.
const catalogDir = path.resolve("src/app/(vitrina)/[locale]/catalog");
for (const file of readdirSync(catalogDir, { recursive: true, encoding: "utf8" })) {
  if (!/\.tsx?$/.test(file)) continue;
  const source = readFileSync(path.join(catalogDir, file), "utf8");
  if (source.startsWith('"use client"')) assert.doesNotMatch(source, /@\/lib\/company"/, file);
}
// Fără program sau e-mail completate, nu le inventăm.
assert.equal("openingHoursSpecification" in storeNode("ro"), STORE.hours.length > 0);
assert.equal("email" in storeNode("ro"), STORE.email !== null);
for (const { days, opens, closes } of STORE.hours) {
  assert.ok(days.length > 0 && opens < closes);
  for (const locale of LOCALES) assert.ok(faqItems(locale, facts).some(({ answer }) => answer.includes(`${opens}-${closes}`)));
}

// Cu prețuri pe site, întrebarea „cum aflu prețul” dispare.
assert.equal(faqItems("ro", facts).length - faqItems("ro", { ...facts, pricesShown: true }).length, 1);
assert.equal(plainText("Sună la [068](tel:+373) azi."), "Sună la 068 azi.");
for (const locale of LOCALES) {
  for (const { answer } of faqItems(locale, facts)) assert.doesNotMatch(plainText(answer), /[[\]]|undefined|\.\./);
}

// Frazele din date.
const golf = { car: "Volkswagen Golf 4", count: 32, types: ["Prag", "Arcă", "Prag + arcă", "Necunoscut"] };
assert.equal(
  stockLead("ro", golf),
  "În catalog sunt 32 de piese pentru Volkswagen Golf 4: praguri, arce și praguri cu arcă.",
);
assert.equal(stockLead("ro", { ...golf, count: 1 }), "În catalog e 1 piesă pentru Volkswagen Golf 4.");
assert.equal(stockLead("ru", golf), "В каталоге 32 детали для Volkswagen Golf 4: пороги, арки и пороги с аркой.");
assert.equal(
  stockLead("ro", { car: null, count: 54, types: ["Ștergător", "Movil"] }),
  "Se potrivesc la orice mașină: ștergătoare și movil.",
);
const brands = ["Audi", "BMW", "Ford", "Opel", "Seat"].map((name) => ({ name, slug: name.toLowerCase() }));
assert.equal(typeLead("ro", "Prag", brands), "Avem praguri pentru Audi, BMW, Ford, Opel și alte mărci.");
assert.equal(typeLead("ro", "Prag", brands.slice(0, 2)), "Avem praguri pentru Audi și BMW.");
const universal = { name: "Universal", slug: "universal" };
assert.equal(carName(universal, { name: "Ștergătoare" }), null);
assert.equal(typeLead("ro", "Ștergător", [universal]), "Avem ștergătoare pentru orice mașină.");

// Metadate: titlu cu mașina, adresă canonică, ambele limbi, `noindex` doar la cerere.
assert.equal(brandMeta("ro", golf).title, "Piese de caroserie Volkswagen Golf 4 în Chișinău — Autometal");
// Pe pagină anii se scriu „1997-2003”; ce știe deja Google rămâne neschimbat.
assert.match(modelMeta("ro", { ...golf, years: "1997-2003" }).description, /Golf 4, 1997 – 2003: praguri/);
assert.equal(
  carTypeMeta("ro", { type: "Praguri", car: golf.car, years: "1997-2003", count: 2 }).title,
  "Praguri Volkswagen Golf 4, 1997 – 2003 — Autometal",
);
const part = { description: "Prag stânga", car: golf.car, years: null, code: "506584", price: null };
assert.equal(partMeta("ro", part).title, "Prag stânga, Volkswagen Golf 4 — Autometal");
assert.match(partMeta("ro", part).description, /Cod 506584\. Prețul și stocul ți le spunem la telefon\. Magazin/);
const page = pageMetadata({ locale: "ru", suffix: "/ford", title: "T", description: "D" });
assert.equal(page.alternates?.canonical, "/ru/catalog/ford");
assert.deepEqual(page.alternates?.languages, {
  ro: "/catalog/ford",
  ru: "/ru/catalog/ford",
  "x-default": "/catalog/ford",
});
assert.equal(page.robots, undefined);
assert.deepEqual(pageMetadata({ locale: "ro", title: "T", description: "D", index: false }).robots, {
  index: false,
  follow: true,
});

// Date structurate: `Product` doar cu preț, iar denumirile nu pot închide scriptul.
const node = { locale: "ro", suffix: "/piesa/1", name: "Prag", description: "D", category: "Prag", code: null, image: null } as const;
assert.deepEqual(partNodes({ ...node, priceLei: null }).map((entry) => entry["@type"]), ["ItemPage"]);
assert.deepEqual(partNodes({ ...node, priceLei: 700 }).map((entry) => entry["@type"]), ["ItemPage", "Product"]);
assert.ok(!jsonLd([{ name: "</script><script>" }]).includes("<"));
const trail = breadcrumbNode("ro", [{ name: "Ford", suffix: "/ford" }]).itemListElement as { item: string }[];
assert.deepEqual(trail.map((step) => new URL(step.item).pathname), ["/catalog", "/catalog/ford"]);

console.log("public texts tests passed");
