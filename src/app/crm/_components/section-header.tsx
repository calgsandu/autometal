import Image from "next/image";
import type { ReactNode } from "react";
import { sectionLabel, type WorkspaceSectionId } from "@/lib/operations/workspace";
import type { AppRole } from "@/generated/prisma/enums";
import { BandStats, type BandStat } from "./ui";

/**
 * Antetul secțiunii, pe banda albastră: titlul mare, cifrele care contează pe
 * pagina asta și acțiunile ei. Sub el, unde ajută, `hero`: imaginea zilei
 * (drumul, barele, graficul). Pagina de dedesubt rămâne doar cu lucrul.
 */
export function CrmHeader({
  section,
  summary,
  stats = [],
  hero,
  shelves = false,
  children,
}: {
  section: WorkspaceSectionId;
  role: AppRole;
  /** Un singur rând, din cifre reale: „3 proforme neachitate, 12 400 lei". */
  summary?: ReactNode;
  stats?: BandStat[];
  hero?: ReactNode;
  /** Raftul adevărat al magazinului în spatele benzii, pe paginile despre marfă. */
  shelves?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="crm-band crm-head relative isolate overflow-hidden px-4 pb-4 pt-3 lg:px-6">
      {shelves ? (
        <Image src="/vitrina/raft.webp" alt="" fill preload sizes="100vw" className="crm-shelves" />
      ) : null}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="mr-auto min-w-0">
          {/* Același nume ca în meniu: „Proforme" nu devine „Conturi de plată" pe pagină. */}
          <h1 className="v-display text-balance text-[1.75rem] leading-[1.05] lg:text-[2.125rem]">{sectionLabel(section)}</h1>
          {summary ? <p className="mt-1 max-w-[70ch] text-sm text-(--c-muted)">{summary}</p> : null}
        </div>
        {stats.length > 0 ? <BandStats stats={stats} /> : null}
        {/* Pe telefon butonul principal ocupă tot rândul rămas: se nimerește cu degetul mare. */}
        {children ? (
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>.button-primary]:grow max-sm:[&>.button-primary]:justify-center">
            {children}
          </div>
        ) : null}
      </div>
      {hero}
    </header>
  );
}
