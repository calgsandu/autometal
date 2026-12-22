import assert from "node:assert/strict";
import { buildCatalogSitemap } from "@/lib/vitrina/sitemap";

const rows = buildCatalogSitemap(
  "https://autometal.example/",
  [{ name: "Mercedes Benz", updatedAt: new Date("2026-07-01T00:00:00Z") }],
  [
    {
      name: "E Class",
      brandName: "Mercedes Benz",
      updatedAt: new Date("2026-07-02T00:00:00Z"),
    },
  ],
  [{ id: "part-1", updatedAt: new Date("2026-07-03T00:00:00Z") }],
);

assert.equal(rows.length, 8);
assert.deepEqual(
  rows.map((row) => row.url),
  [
    "https://autometal.example/catalog",
    "https://autometal.example/ru/catalog",
    "https://autometal.example/catalog/mercedes-benz",
    "https://autometal.example/ru/catalog/mercedes-benz",
    "https://autometal.example/catalog/mercedes-benz/e-class",
    "https://autometal.example/ru/catalog/mercedes-benz/e-class",
    "https://autometal.example/catalog/piesa/part-1",
    "https://autometal.example/ru/catalog/piesa/part-1",
  ],
);
assert.deepEqual(rows[4]?.alternates?.languages, {
  ro: "https://autometal.example/catalog/mercedes-benz/e-class",
  ru: "https://autometal.example/ru/catalog/mercedes-benz/e-class",
});

console.log("catalog sitemap tests passed");
