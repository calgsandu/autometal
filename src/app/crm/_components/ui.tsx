import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, Filter, Package, X } from "lucide-react";
import { TabCount, TabRow } from "./tab-row";

/**
 * Coloanele secundare dispar sub `lg`. Tabelele CRM-ului aveau `min-w-[1100px]`,
 * deci pe telefon rămâneau doar cu scroll orizontal; ascunderea coloanelor
 * accesorii le face citibile fără a schimba structura tabelului.
 */
const secondaryCls = "hidden lg:table-cell";
const alignCls = { left: "text-left", center: "text-center", right: "text-right" } as const;

export function TableHead({
  align = "left",
  secondary = false,
  children,
  className = "",
}: {
  align?: "left" | "center" | "right";
  secondary?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`whitespace-nowrap px-4 py-2 text-[0.8125rem] font-medium text-(--c-muted-2) ${
        alignCls[align]
      } ${secondary ? secondaryCls : ""} ${className}`}
    >
      {children}
    </th>
  );
}

export function TableCell({
  align = "left",
  secondary = false,
  children,
  className = "",
}: {
  align?: "left" | "center" | "right";
  secondary?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <td
      className={`px-4 py-2 ${alignCls[align]} ${
        secondary ? secondaryCls : ""
      } ${className}`}
    >
      {children}
    </td>
  );
}

/** Butonul mic de la capătul unui rând: „Verifică", „Sună", „Predă". */
export const smallButtonCls =
  "button-secondary inline-flex h-7 max-sm:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border border-(--c-line) bg-(--c-surface) px-2.5 text-xs font-semibold text-(--c-ink) hover:bg-(--c-hover) [&>svg]:size-3.5";

/** Același buton, plin: fapta principală a rândului („Livrează", „Predă marfa", „Aprobă"). */
export const smallPrimaryCls =
  "button-primary inline-flex h-7 max-sm:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap bg-(--c-accent) px-2.5 text-xs font-semibold text-white hover:bg-(--c-accent-hover) disabled:cursor-not-allowed disabled:opacity-60 [&>svg]:size-3.5";

/** Pe telefon rămâne doar iconița când stă lângă alt buton; singur, își spune numele. */
export function ExportLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      title={label}
      className="button-secondary group/export inline-flex h-9 items-center gap-2 border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover)"
    >
      <Download className="size-4" aria-hidden="true" />
      <span className="max-sm:group-not-only/export:sr-only">{label}</span>
    </a>
  );
}

/**
 * Lista goală: spune ce apare aici și de unde se începe, nu doar „nu există".
 * Piesa din poză e una adevărată din catalog (public/vitrina/piese).
 */
export function EmptyState({
  title,
  children,
  action,
  part = "p14902-1",
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Fișierul decupat din public/vitrina/piese, fără extensie. */
  part?: string;
}) {
  return (
    <div className="motion-page grid justify-items-center gap-1.5 px-4 py-9 text-center">
      <Image
        src={`/vitrina/piese/${part}.webp`}
        alt=""
        width={280}
        height={140}
        className="mb-2 h-16 w-auto max-w-56 object-contain opacity-90 dark:opacity-75"
      />
      <p className="font-semibold text-(--c-ink)">{title}</p>
      {children ? <p className="max-w-[52ch] text-pretty text-sm text-(--c-muted)">{children}</p> : null}
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

/**
 * Poza piesei, în tabele. Fără poză arată sigla mărcii (se recunoaște din mers), iar
 * fără amândouă un loc gol discret; niciodată poza categoriei, care ar păcăli.
 */
export function PartThumb({ src, logo, className = "size-11" }: { src: string | null; logo?: string | null; className?: string }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-[0.25rem] border border-(--c-line-2) ${
        src || logo ? "bg-white" : "bg-(--c-surface-2)"
      } ${className}`}
    >
      {src ? (
        <Image src={src} alt="" fill sizes="96px" className="object-contain p-0.5" />
      ) : logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" loading="lazy" className="size-[92%] object-contain opacity-80 grayscale" />
      ) : (
        <Package className="size-4 text-(--c-line-strong)" aria-hidden="true" />
      )}
    </span>
  );
}

export function ButtonSkeleton() {
  return (
    <div aria-hidden="true" className="skeleton-pulse h-9 w-32 rounded-md bg-(--c-line-2)" />
  );
}

/**
 * Scheletul folosit de `loading.tsx` al fiecărei secțiuni. Banda de sus rămâne
 * albastră și la aceeași înălțime, deci pagina nu clipește la trecere.
 */
export function WorkspaceSkeleton({
  cards = 0,
  filters = 0,
  rows = 5,
  band = false,
}: {
  /** Câte cifre are banda. */
  cards?: number;
  filters?: number;
  rows?: number;
  /** Banda, doar în `loading.tsx`; cât se încarcă datele unei pagini, banda ei e deja desenată. */
  band?: boolean;
}) {
  return (
    <div aria-label="Se încarcă datele" aria-live="polite" aria-busy="true">
      {band ? <div className="crm-band crm-head flex flex-wrap items-center gap-x-8 gap-y-3 px-4 pb-4 pt-3 lg:px-6">
        <div className="skeleton-pulse mr-auto h-9 w-44 rounded-[0.25rem] bg-(--c-surface)" />
        {Array.from({ length: cards }, (_, index) => (
          <div key={index} className="skeleton-pulse h-9 w-24 rounded-[0.25rem] bg-(--c-surface) max-sm:hidden" />
        ))}
      </div> : null}
      <div className="grid gap-3 p-4 lg:px-6">
        {filters > 0 ? (
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: filters }, (_, index) => (
              <div key={index} className="skeleton-pulse h-9 w-36 rounded-[0.375rem] bg-(--c-line)" />
            ))}
          </div>
        ) : null}
        <div className="overflow-hidden crm-card">
          <div className="h-9 border-b border-(--c-line) bg-(--c-surface-2)" />
          <div className="grid gap-2 p-3">
            {Array.from({ length: rows }, (_, index) => (
              <div key={index} className="skeleton-pulse h-9 rounded-[0.25rem] bg-(--c-line-2)" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Paginile afișate: prima, ultima și vecinii paginii curente, cu „…" între ele. */
export function pageWindow(page: number, pageCount: number): (number | "gap")[] {
  const pages = new Set([1, pageCount, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pageCount));
  const sorted = [...pages].sort((a, b) => a - b);
  const result: (number | "gap")[] = [];
  for (const n of sorted) {
    const previous = result.at(-1);
    if (typeof previous === "number" && n - previous > 1) result.push("gap");
    result.push(n);
  }
  return result;
}

/** Paginare numerotată: « ‹ 1 2 3 … 25 › », cu poziția curentă în stânga. */
export function Pagination({
  page,
  pageCount,
  hrefFor,
  summary,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  summary?: ReactNode;
}) {
  if (pageCount <= 1) return summary ? <p className="text-sm text-(--c-muted)">{summary}</p> : null;
  const cell =
    "grid h-8 min-w-8 place-items-center rounded-[0.375rem] border px-2 text-sm font-medium tabular-nums";
  const idle = `${cell} border-(--c-line) bg-(--c-surface) text-(--c-ink-2) hover:bg-(--c-hover)`;
  const disabled = `${cell} border-(--c-line-2) text-(--c-line-strong)`;
  const step = (target: number, label: string, icon: ReactNode) =>
    target < 1 || target > pageCount || target === page ? (
      <span aria-hidden="true" className={disabled}>{icon}</span>
    ) : (
      <Link aria-label={label} className={idle} href={hrefFor(target)}>
        {icon}
      </Link>
    );

  return (
    <nav aria-label="Paginare" className="flex flex-wrap items-center gap-1.5 text-sm">
      {summary ? <p className="mr-auto text-(--c-muted)">{summary}</p> : null}
      {step(1, "Prima pagină", <ChevronsLeft className="size-4" aria-hidden="true" />)}
      {step(page - 1, "Pagina anterioară", <ChevronLeft className="size-4" aria-hidden="true" />)}
      {pageWindow(page, pageCount).map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-(--c-faint)">…</span>
        ) : item === page ? (
          <span key={item} aria-current="page" className={`${cell} border-(--c-accent) bg-(--c-accent) text-white`}>
            {item}
          </span>
        ) : (
          <Link key={item} className={idle} href={hrefFor(item)}>
            {item}
          </Link>
        ),
      )}
      {step(page + 1, "Pagina următoare", <ChevronRight className="size-4" aria-hidden="true" />)}
      {step(pageCount, "Ultima pagină", <ChevronsRight className="size-4" aria-hidden="true" />)}
    </nav>
  );
}

/*
 * Bara de filtre a paginilor (același aspect ca filtrele de la Produse): fiecare
 * filtru e un câmp cu iconiță, eticheta e pentru cititoarele de ecran, iar
 * câmpul se colorează când filtrul e activ. Merge în formulare GET simple.
 */
export const filterControlCls =
  "min-w-0 cursor-pointer bg-transparent font-medium text-inherit outline-none [color-scheme:inherit] [&>option]:bg-(--c-surface) [&>option]:text-(--c-ink)";

export function FilterField({
  icon,
  label,
  active = false,
  children,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={`field-control inline-flex h-9 items-center gap-2 rounded-[0.375rem] border px-3 text-sm focus-within:border-(--c-accent) ${
        active ? "border-(--c-accent-line) bg-(--c-accent-soft) text-(--c-accent-strong)" : "border-(--c-line) bg-(--c-surface) text-(--c-ink-2)"
      }`}
    >
      <span className="shrink-0 opacity-70 [&>svg]:size-4" aria-hidden="true">
        {icon}
      </span>
      <span className="sr-only">{label}</span>
      {children}
    </label>
  );
}

export function FilterSubmit({ label = "Aplică" }: { label?: string }) {
  return (
    <button
      type="submit"
      className="button-secondary inline-flex h-9 items-center gap-1.5 border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover)"
    >
      <Filter className="size-4 text-(--c-muted-2)" aria-hidden="true" />
      {label}
    </button>
  );
}

export function FilterReset({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex h-9 items-center gap-1.5 rounded-[0.375rem] px-3 text-sm font-medium text-(--c-muted) hover:bg-(--c-hover) hover:text-(--c-ink)"
    >
      <X className="size-4" aria-hidden="true" /> Resetează
    </Link>
  );
}

export type FilterTab = {
  key: string;
  label: ReactNode;
  count?: number;
  active: boolean;
  tone?: PartTone;
  note?: string;
  /** Filtrul stă în adresă (`href`) sau în pagină (`onSelect`), pentru listele care filtrează pe loc. */
} & ({ href: string; onSelect?: undefined } | { href?: undefined; onSelect: () => void });

/** Filtrele unei liste: taburi text cu o linie sub cel activ, ca secțiunile de sus. */
export function FilterTabs({ label, tabs, className = "" }: { label: string; tabs: FilterTab[]; className?: string }) {
  return (
    <nav aria-label={label} className={`min-w-0 max-w-full ${className}`}>
      <TabRow>
        {tabs.map((tab) => {
          const current = tab.active ? "true" : undefined;
          const text = (
            <>
              {tab.tone ? <span className={`size-2 rounded-[2px] ${partToneCls[tab.tone]}`} aria-hidden="true" /> : null}
              {tab.label}
              {tab.count !== undefined ? <TabCount value={tab.count} /> : null}
              {tab.note ? <span className="font-normal text-(--c-muted)">{tab.note}</span> : null}
            </>
          );
          return tab.href !== undefined ? (
            <Link key={tab.key} href={tab.href} aria-current={current} className="crm-tab" scroll={false}>{text}</Link>
          ) : (
            <button key={tab.key} type="button" aria-current={current} className="crm-tab" onClick={tab.onSelect}>{text}</button>
          );
        })}
      </TabRow>
    </nav>
  );
}

export type BadgeTone = "blue" | "green" | "amber" | "red" | "gray" | "purple";

const badgeTones: Record<BadgeTone, string> = {
  blue: "bg-(--c-accent-soft) text-(--c-accent-strong)",
  green: "bg-(--c-green-soft) text-(--c-green)",
  amber: "bg-(--c-amber-soft) text-(--c-amber)",
  red: "bg-(--c-red-soft) text-(--c-red)",
  gray: "bg-(--c-line-2) text-(--c-ink-2)",
  purple: "bg-[#efe9fb] text-[#5b3fa0] dark:bg-[#2a2142] dark:text-[#c7b8ef]",
};

/** Insigna de status din tabele (aceeași formă peste tot: În stoc, Activ, Creare…). */
export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-[0.25rem] px-1.5 py-0.5 text-xs font-medium [&>svg]:size-3.5 ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

/** Culorile părților dintr-un întreg, pe banda albastră (verificate și pentru daltonism). */
export type PartTone = "green" | "blue" | "yellow" | "lilac" | "red" | "gray";

export const partToneCls: Record<PartTone, string> = {
  green: "bg-[#34a06c]",
  blue: "bg-[#5a88f0]",
  yellow: "bg-[#c08718]",
  lilac: "bg-[#a277e6]",
  red: "bg-[#e0654c]",
  gray: "bg-[#7c8db5]",
};

export type BandStat = { label: string; value: ReactNode; hint?: ReactNode };

/** Cifrele din banda paginii, una lângă alta, despărțite de linii subțiri. */
export function BandStats({ stats }: { stats: BandStat[] }) {
  // Pe telefon încap trei pe un rând; de la patru în sus se așază câte două.
  const pairs = stats.length > 3;
  return (
    <dl className={`flex flex-wrap gap-y-3 max-sm:w-full ${pairs ? "max-sm:grid max-sm:grid-cols-2" : ""}`}>
      {stats.map(({ label, value, hint }) => (
        <div
          key={label}
          className={`min-w-0 border-l border-(--c-line) px-4 first:border-l-0 first:pl-0 last:pr-0 max-sm:flex-1 max-sm:px-3 ${
            pairs ? "max-sm:odd:border-l-0 max-sm:odd:pl-0" : ""
          }`}
        >
          <dt className="whitespace-nowrap text-xs text-(--c-muted)">{label}</dt>
          <dd className="text-lg font-semibold leading-tight">{value}</dd>
          {hint ? <dd className="text-xs text-(--c-muted) max-sm:hidden">{hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** Cifra mare a paginii, cu explicația ei. Una singură pe pagină. */
export function BandFigure({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-(--c-muted)">{label}</p>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="v-display text-[2.5rem] leading-none lg:text-[3.25rem]">{value}</span>
        {note ? <span className="text-sm text-(--c-muted)">{note}</span> : null}
      </p>
    </div>
  );
}

export type BandPart = { label: string; value: string; amount: number; tone: PartTone; note?: ReactNode; href?: string; active?: boolean };

/** Din ce e făcut întregul: bara împărțită și, sub ea, fiecare parte cu numele și suma ei. */
export function BandParts({ parts, label }: { parts: BandPart[]; label: string }) {
  const shown = parts.filter((part) => part.amount > 0);
  if (shown.length === 0) return null;
  return (
    <div className="mt-4" role="group" aria-label={label}>
      <div className="flex h-2 gap-0.5" aria-hidden="true">
        {shown.map((part) => (
          <span key={part.label} className={`min-w-1.5 basis-0 first:rounded-l-full last:rounded-r-full ${partToneCls[part.tone]}`} style={{ flexGrow: part.amount }} />
        ))}
      </div>
      <PartLegend parts={shown} />
    </div>
  );
}

export function PartLegend({ parts, className = "" }: { parts: BandPart[]; className?: string }) {
  return (
    <ul className={`mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm ${className}`}>
      {parts.map((part) => {
        const text = (
          <>
            <span className={`size-2 shrink-0 rounded-[2px] ${partToneCls[part.tone]}`} aria-hidden="true" />
            <span className="text-(--c-muted)">{part.label}</span>
            <span className="font-semibold">{part.value}</span>
            {part.note ? <span className="text-(--c-muted)">{part.note}</span> : null}
          </>
        );
        return (
          <li key={part.label}>
            {part.href ? (
              <Link
                href={part.href}
                scroll={false}
                aria-current={part.active ? "true" : undefined}
                className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline aria-[current]:underline aria-[current]:decoration-2"
              >
                {text}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5">{text}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
