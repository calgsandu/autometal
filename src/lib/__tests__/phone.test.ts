import assert from "node:assert/strict";
import { test } from "node:test";
import { telHref } from "@/lib/phone";

test("numerele scrise cum vin ele ajung linkuri tel: cu prefix de țară", () => {
  assert.equal(telHref("069 123 456"), "tel:+37369123456");
  assert.equal(telHref("069 111 222 / 079 333 444"), "tel:+37369111222");
  assert.equal(telHref("+373 69 123 456"), "tel:+37369123456");
  assert.equal(telHref("0040 721 000 111"), "tel:+40721000111");
  for (const none of [null, undefined, "", "fără"]) assert.equal(telHref(none), null);
});
