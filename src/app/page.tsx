import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { resolveRootDestination } from "@/lib/auth/root-destination";
import { getAuthAccessState } from "@/lib/auth/two-factor/access-state";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  // Clienții și Google n-au cookie de sesiune: merg direct la catalog, fără să
  // aștepte serverul de autentificare.
  const signedIn = (await cookies()).getAll().some(({ name }) => name.includes("neon-auth"));
  if (!signedIn) redirect("/catalog");
  const state = await getAuthAccessState();
  redirect(resolveRootDestination(state.kind));
}
