import assert from "node:assert/strict";
import { buildCatalogSitemap } from "@/lib/vitrina/sitemap";

const rows = buildCatalogSitemap("https://autometal.example/", {
  types: [{ name: "Prag + arcă", updatedAt: new Date("2026-07-01T00:00:00Z") }],
  brands: [{ name: "Mercedes Benz", updatedAt: new Date("2026-07-01T00:00:00Z") }],
  models: [{ name: "E Class", brandName: "Mercedes Benz", updatedAt: new Date("2026-07-02T00:00:00Z") }],
  modelTypes: [
    { name: "E Class", brandName: "Mercedes Benz", typeName: "Prag", updatedAt: new Date("2026-07-02T00:00:00Z") },
  ],
  products: [
    { id: "part-1", updatedAt: new Date("2026-07-03T00:00:00Z"), image: "/produse/p1.webp" },
    { id: "part-2", updatedAt: new Date("2026-07-03T00:00:00Z"), image: null },
  ],
});

// Fiecare pagină apare o dată în română și o dată în rusă.
assert.deepEqual(
  rows.map((row) => row.url.replace("https://autometal.example", "")),
  [
    "",
    "/categorii",
    "/contacte",
    "/intrebari",
    "/confidentialitate",
    "/termeni",
    "/categorii/prag-arca",
    "/mercedes-benz",
    "/mercedes-benz/e-class",
    "/mercedes-benz/e-class?tip=prag",
    "/piesa/part-1",
    "/piesa/part-2",
  ].flatMap((suffix) => [`/catalog${suffix}`, `/ru/catalog${suffix}`]),
);

const model = rows.find((row) => row.url.endsWith("/ru/catalog/mercedes-benz/e-class"));
assert.deepEqual(model?.alternates?.languages, {
  ro: "https://autometal.example/catalog/mercedes-benz/e-class",
  ru: "https://autometal.example/ru/catalog/mercedes-benz/e-class",
  "x-default": "https://autometal.example/catalog/mercedes-benz/e-class",
});

const part = (id: string) => rows.find((row) => row.url.endsWith(`/catalog/piesa/${id}`));
assert.deepEqual(part("part-1")?.images, ["https://autometal.example/produse/p1.webp"]);
assert.equal(part("part-2")?.images, undefined);

console.log("catalog sitemap tests passed");
