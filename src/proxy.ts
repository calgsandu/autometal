import { auth } from "@/lib/auth/server";
import { NextRequest } from "next/server";

// Lazy: Netlify evaluates this bundle at deploy time without env vars.
let authMiddlewareInstance: ReturnType<typeof auth.middleware> | undefined;
const authMiddleware = (request: NextRequest) =>
  (authMiddlewareInstance ??= auth.middleware({ loginUrl: "/auth/sign-in" }))(request);

export default function proxy(request: NextRequest) {
  // Neon Auth 0.4.1-beta: middleware forwards the raw method+body to the
  // upstream get-session endpoint, so non-GET requests (server actions)
  // always read as unauthenticated and get 307'd to the sign-in page —
  // the client then throws "An unexpected response was received from the
  // server". Run the session check on a GET clone with the same cookies.
  const authRequest =
    request.method === "GET"
      ? request
      : new NextRequest(request.url, {
          method: "GET",
          headers: request.headers,
        });
  return authMiddleware(authRequest);
}

export const config = {
  matcher: [
    // Catalogul public nu trece pe aici: paginile lui sunt gata făcute, iar
    // `/catalog` ajunge la `/ro/catalog` prin `rewrites` din next.config.
    // Nici `/ru`: Netlify pune garda înaintea redirecționării din next.config.
    // `opengraph-image` trebuie să rămână public: cardul de link e cerut de
    // WhatsApp/Facebook fără cookie, iar în spatele gardei primeau un 307 spre
    // sign-in și linkul apărea fără imagine.
    "/((?!$|api/auth|auth|catalog|ru/catalog|ru$|robots.txt|sitemap.xml|llms.txt|opengraph-image|twitter-image|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
