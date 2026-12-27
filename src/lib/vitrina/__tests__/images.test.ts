import assert from "node:assert/strict";
import { test } from "node:test";
import { isPhotoKey, latestPhotos, photosFirst, productImage } from "@/lib/vitrina/images";

test("poza după id are prioritate când două coduri dau același nume", () => {
  const byCode = "/produse/p74011-1m.webp";
  const id = "cmptytlpq00hap794mq7o5ujw"; // P74011-1M, panoul scurt
  assert.equal(productImage("P74011 1M", "alt-id"), byCode);
  assert.equal(productImage("P74011-1M", id), `/produse/${id}.webp`);
});

test("fără poză și fără cod", () => {
  assert.equal(productImage(null), null);
  assert.equal(productImage("cod-inexistent", "id-inexistent"), null);
});

test("dintre pozele încărcate rămâne cea mai nouă a fiecărui produs", () => {
  assert.deepEqual(latestPhotos(["a/mj2.jpg", "b/mj1.jpg", "a/mj9.jpg", "a/mj3.jpg"]), {
    a: "a/mj9.jpg",
    b: "b/mj1.jpg",
  });
});

test("piesele cu poză vin primele, restul își păstrează ordinea", () => {
  const photoOf = (id: string) => (id === "c" ? "/poze/c/1.jpg" : null);
  assert.deepEqual(["a", "b", "c", "d"].toSorted(photosFirst(photoOf)), ["c", "a", "b", "d"]);
  // Poza de 200 px a unui cod numeric (Polcar) nu stă înaintea uneia bune.
  const photos: Record<string, string> = { a: "/produse/506304.webp", b: "/produse/p41711-1w.webp" };
  assert.deepEqual(["a", "b"].toSorted(photosFirst((id) => photos[id])), ["b", "a"]);
});

test("adresa unei poze nu poate ieși din dosarul pozelor", () => {
  assert.ok(isPhotoKey("cmptytlpq00hap794mq7o5ujw/mxyrc53e.jpg"));
  for (const key of ["x/../../alt/a.jpg", "../a.jpg", "a/b/c.jpg", "a/b.png", "a/%2e%2e.jpg", "a/b.jpg\n"]) {
    assert.ok(!isPhotoKey(key), key);
  }
});
