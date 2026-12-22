import assert from "node:assert/strict";
import { test } from "node:test";
import { productImage } from "@/lib/vitrina/images";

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
