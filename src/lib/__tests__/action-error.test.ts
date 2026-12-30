import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@/generated/prisma/client";
import { actionErrorMessage } from "@/lib/action-error";

test("mesajele noastre ajung la om, cele interne nu", (t) => {
  t.mock.method(console, "error", () => {});
  const fallback = "Nu s-a putut salva.";

  assert.equal(actionErrorMessage(new Error("Stoc insuficient."), fallback), "Stoc insuficient.");
  assert.equal(actionErrorMessage(new TypeError("fetch failed"), fallback), fallback);
  assert.equal(actionErrorMessage("x", fallback), fallback);
  assert.equal(
    actionErrorMessage(
      Object.assign(new Error("connect ECONNREFUSED 10.0.0.1:5432"), { code: "ECONNREFUSED" }),
      fallback,
    ),
    fallback,
  );
  assert.match(
    actionErrorMessage(
      new Prisma.PrismaClientKnownRequestError('Invalid `prisma.partner.create()` on "Partner"', {
        code: "P2002",
        clientVersion: "7",
      }),
      fallback,
    ),
    /^Există deja/,
  );
  // O cantitate de zece cifre nu încape în bază: omul află că numărul e prea mare.
  assert.match(
    actionErrorMessage(
      new Prisma.PrismaClientKnownRequestError("Value out of range for the type", {
        code: "P2020",
        clientVersion: "7",
      }),
      fallback,
    ),
    /prea mare/,
  );
});
