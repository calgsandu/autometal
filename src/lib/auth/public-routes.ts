/**
 * Singurele rute Neon Auth la care ajunge browserul prin `/api/auth/*`.
 *
 * Proxy-ul verifică doar sesiunea cu parolă, NU și al doilea factor. Cu restul
 * rutelor deschise (`admin/set-user-password`, `admin/create-user`,
 * `change-password`, `update-user`...), cine afla parola unui administrator
 * prelua conturile fără niciun cod 2FA. Orice altceva se face din server
 * actions, după `requireCurrentAppUser`.
 */
const ALLOWED = {
  GET: new Set(["get-session"]),
  POST: new Set(["sign-in/social", "sign-out"]),
};

export function isAllowedAuthRoute(method: keyof typeof ALLOWED, path: string[]) {
  return ALLOWED[method].has(path.join("/"));
}
