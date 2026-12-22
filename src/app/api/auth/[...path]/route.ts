import { auth } from "@/lib/auth/server";

const handlers = auth.handler();

function isBlockedPublicAuthRoute(path: string[]) {
  const normalized = path.map((segment) => segment.trim().toLowerCase()).filter(Boolean).join("/");
  return normalized === "sign-up" || normalized.startsWith("sign-up/");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (isBlockedPublicAuthRoute(path)) {
    return Response.json(
      { error: "Înregistrarea publică este dezactivată." },
      { status: 403 },
    );
  }
  return handlers.GET(request, context);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (isBlockedPublicAuthRoute(path)) {
    return Response.json(
      { error: "Înregistrarea publică este dezactivată." },
      { status: 403 },
    );
  }
  return handlers.POST(request, context);
}
