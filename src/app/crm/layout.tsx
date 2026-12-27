import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAuthAccessState } from "@/lib/auth/two-factor/access-state";
import { getPendingApprovalCount } from "@/lib/audit/queries";
import { prisma } from "@/lib/prisma";
import { getReorderList } from "@/lib/operations/reorder";
import { canReviewOperations, canViewSection, canWriteCatalog } from "@/lib/roles";
import { StickerTray } from "@/app/catalog/sticker-tray";
import { CrmChrome, SectionTabs, TopBar } from "./_components/chrome";
import { EntrySkeleton } from "./_components/entry-skeleton";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function CrmLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense fallback={<EntrySkeleton />}>
      <CrmShell>{children}</CrmShell>
    </Suspense>
  );
}

/**
 * Shell-ul CRM-ului: nav + contorul de aprobări. Layout-ul supraviețuiește
 * navigării între secțiuni, deci ambele se încarcă o singură dată per sesiune
 * de navigare, nu la fiecare schimbare de tab.
 */
async function CrmShell({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const authState = await getAuthAccessState();
  if (authState.kind === "UNAUTHENTICATED") redirect("/auth/sign-in");
  if (authState.kind !== "AUTHENTICATED") redirect("/auth/2fa/continue");

  const appUser = authState.primary.appUser;
  const role = appUser.role;
  // Contoarele din meniu și din clopoțel: doar ce poate deschide rolul.
  const [aprobari, deAdus, proforme, deComandat, comenziSosite] = await Promise.all([
    canReviewOperations(role) ? getPendingApprovalCount() : 0,
    canViewSection(role, "de-adus")
      ? prisma.restockTask
          .groupBy({ by: ["productId"], where: { status: "PENDING", warehouse: { name: "Pavilion 110A" } } })
          .then((products) => products.length)
      : 0,
    canViewSection(role, "conturi-plata")
      ? prisma.paymentAccount.count({ where: { status: "ISSUED", paidAt: null } })
      : 0,
    // Piesele vândute care se termină — doar pentru cine comandă marfă.
    canWriteCatalog(role) && canViewSection(role, "de-comandat")
      ? getReorderList().then((groups) => groups.reduce((sum, group) => sum + group.items.length, 0))
      : 0,
    canViewSection(role, "la-comanda")
      ? prisma.externalOrder.count({ where: { status: "RECEPTIONAT" } })
      : 0,
  ]);

  // Tema aleasă din bara de sus; implicit deschisă.
  const theme = (await cookies()).get("nadin-theme")?.value === "dark" ? "dark" : "light";

  return (
    <CrmChrome
      counts={{
        aprobari,
        "de-adus": deAdus,
        "conturi-plata": proforme,
        "de-comandat": deComandat,
        "la-comanda": comenziSosite,
      }}
    >
      <main data-theme={theme} className="crm-main min-h-[100dvh] bg-(--c-bg)">
        {/* Bara rămâne sus la derulare; secțiunile grupului și antetul paginii
            continuă aceeași bandă albastră și pleacă odată cu pagina. */}
        <header className="crm-band sticky top-0 z-40">
          <TopBar role={appUser.role} userName={appUser.name} userEmail={appUser.email} />
        </header>
        <SectionTabs role={appUser.role} />
        <section className="min-w-0 pb-8">
          {children}
          {/* Lista de stickere e a întregului CRM: se umple din orice pagină. */}
          <StickerTray />
        </section>
      </main>
    </CrmChrome>
  );
}
