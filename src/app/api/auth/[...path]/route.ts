import { auth } from "@/lib/auth/server";
import { isAllowedAuthRoute } from "@/lib/auth/public-routes";

type Context = { params: Promise<{ path: string[] }> };

const handlers = auth.handler();

const forbidden = () => Response.json({ error: "Acces interzis." }, { status: 403 });

export async function GET(request: Request, context: Context) {
  const { path } = await context.params;
  return isAllowedAuthRoute("GET", path) ? handlers.GET(request, context) : forbidden();
}

export async function POST(request: Request, context: Context) {
  const { path } = await context.params;
  return isAllowedAuthRoute("POST", path) ? handlers.POST(request, context) : forbidden();
}
