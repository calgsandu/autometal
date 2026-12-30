import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedAuthRoute } from "@/lib/auth/public-routes";

test("lasă să treacă doar ce folosește pagina de autentificare", () => {
  assert.equal(isAllowedAuthRoute("GET", ["get-session"]), true);
  assert.equal(isAllowedAuthRoute("POST", ["sign-in", "social"]), true);
  assert.equal(isAllowedAuthRoute("POST", ["sign-out"]), true);
});

test("blochează administrarea conturilor, care ar ocoli 2FA", () => {
  for (const path of [
    "admin/create-user",
    "admin/set-user-password",
    "admin/set-role",
    "admin/impersonate-user",
    "change-password",
    "update-user",
    "delete-user",
    "sign-up/email",
    // Parola se verifică doar în server action, unde există limita de încercări.
    "sign-in/email",
    "sign-in/social/../../admin/create-user",
    "SIGN-OUT",
    "",
  ]) {
    assert.equal(isAllowedAuthRoute("POST", path.split("/")), false, path);
    assert.equal(isAllowedAuthRoute("GET", path.split("/")), false, path);
  }
  assert.equal(isAllowedAuthRoute("GET", ["admin", "list-users"]), false);
});
