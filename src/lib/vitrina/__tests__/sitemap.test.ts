import assert from "node:assert/strict";
import { buildCatalogSitemap } from "@/lib/vitrina/sitemap";

const rows = buildCatalogSitemap(
  "https://metalauto.example/",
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
    "https://metalauto.example/catalog",
    "https://metalauto.example/ru/catalog",
    "https://metalauto.example/catalog/mercedes-benz",
    "https://metalauto.example/ru/catalog/mercedes-benz",
    "https://metalauto.example/catalog/mercedes-benz/e-class",
    "https://metalauto.example/ru/catalog/mercedes-benz/e-class",
    "https://metalauto.example/catalog/piesa/part-1",
    "https://metalauto.example/ru/catalog/piesa/part-1",
  ],
);
assert.deepEqual(rows[4]?.alternates?.languages, {
  ro: "https://metalauto.example/catalog/mercedes-benz/e-class",
  ru: "https://metalauto.example/ru/catalog/mercedes-benz/e-class",
});

console.log("catalog sitemap tests passed");
