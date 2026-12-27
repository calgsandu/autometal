"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Factory,
  Files,
  LayoutDashboard,
  LoaderCircle,
  PackageSearch,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Truck,
  Undo2,
  Users,
} from "lucide-react";
import { PRODUCT_SEARCH_MAX_QUERY } from "@/lib/catalog/product-search";
import { normalizeText } from "@/lib/catalog/search-text";
import { navigationEntries } from "@/lib/operations/workspace";
import { canViewSection, canWriteCatalog } from "@/lib/roles";
import type { AppRole } from "@/generated/prisma/enums";
import type { CrmGlobalSearchResponse } from "@/app/api/crm/search/route";
import { formatMoney } from "./format";
import { StatusBadge } from "./ui";

/** Evenimentul cu care câmpul de căutare din Produse preia termenul ales aici. */
export const CATALOG_SEARCH_EVENT = "catalog-search:set";

type PaletteItem = {
  key: string;
  group: "Comenzi & Secțiuni" | "Piese din catalog" | "Clienți & Furnizori" | "Proforme & Comenzi" | "Documente";
  title: string;
  subtitle?: string;
  code?: string;
  rightText?: string;
  badge?: { label: string; tone: "amber" | "blue" | "gray" | "green" | "red" };
  href: string;
  catalogSearchTerm?: string;
};

const DOC_TYPE_LABEL: Record<string, string> = {
  SALE: "Vânzare",
  RECEIPT: "Recepție",
  RETURN: "Retur",
  ADJUSTMENT: "Ajustare",
};

/**
 * Paletă universală CRM (Ctrl+K sau „/"):
 * - Caută simultan piese, clienți/furnizori (nume, telefon, IDNO -> deschide profilul 360°),
 *   proforme, comenzi externe și documente de stoc;
 * - Oferă acțiuni rapide (+ Vânzare nouă, + Comandă, + Retur) și salt instant la orice secțiune.
 */
export function SearchPalette({ role = "ANGAJAT" }: { role?: AppRole }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ q: string; data: CrmGlobalSearchResponse } | null>(null);
  const [active, setActive] = useState(0);

  const q = query.trim().replace(/\s+/g, " ").slice(0, PRODUCT_SEARCH_MAX_QUERY);
  const canQueryApi = q.length >= 2 || /^#?\d+$/.test(q);
  const loading = canQueryApi && found?.q !== q;
  const canModify = canWriteCatalog(role);

  const closeAndPush = useCallback(
    (href: string, catalogSearchTerm?: string) => {
      dialog.current?.close();
      if (catalogSearchTerm !== undefined) {
        window.dispatchEvent(new CustomEvent(CATALOG_SEARCH_EVENT, { detail: catalogSearchTerm }));
      }
      router.push(href);
    },
    [router],
  );

  const open = useCallback(() => {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    setActive(0);
    input.current?.select();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable;
      const shortcut =
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") ||
        (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey);
      if (!shortcut) return;
      const drawerOpen = Array.from(document.querySelectorAll<HTMLElement>(".motion-drawer-backdrop")).some(
        (backdrop) => backdrop.style.display !== "none",
      );
      if (drawerOpen) return;
      event.preventDefault();
      open();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!canQueryApi) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/crm/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const empty: CrmGlobalSearchResponse = {
          products: [],
          partners: [],
          proformas: [],
          orders: [],
          documents: [],
        };
        const data = response.ok ? ((await response.json()) as CrmGlobalSearchResponse) : empty;
        setFound({ q, data });
        setActive(0);
      } catch {
        if (!controller.signal.aborted) {
          setFound({
            q,
            data: { products: [], partners: [], proformas: [], orders: [], documents: [] },
          });
        }
      }
    }, 140);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [canQueryApi, q]);

  const quickActions = useMemo(() => {
    const base = [
      {
        key: "cmd:new-sale",
        title: "+ Vânzare nouă",
        subtitle: "Deschide formularul de vânzare",
        keywords: "vanzare noua bon casa",
        href: "/crm/vanzari?nou=1",
      },
      {
        key: "cmd:new-order",
        title: "+ Comandă la furnizor",
        subtitle: "Înregistrează o piesă la comandă pentru client",
        keywords: "comanda noua furnizor extern",
        href: "/crm/la-comanda?nou=1",
      },
      ...(canModify
        ? [
            {
              key: "cmd:new-return",
              title: "+ Retur nou",
              subtitle: "Înregistrează returul dintr-o vânzare",
              keywords: "retur nou restituire",
              href: "/crm/retururi?nou=1",
            },
          ]
        : []),
    ];

    const nav = navigationEntries
      .filter((entry) => canViewSection(role, entry.section))
      .map((entry) => ({
        key: `nav:${entry.section}`,
        title: entry.label,
        subtitle: entry.description,
        keywords: `${entry.label} ${entry.description} ${entry.section}`,
        href: `/crm/${entry.section}`,
      }));

    return [...base, ...nav];
  }, [canModify, role]);

  const items: PaletteItem[] = useMemo(() => {
    const list: PaletteItem[] = [];
    const normQ = normalizeText(q);

    if (!q) {
      // Scurtăturile principale când paleta abia s-a deschis
      for (const cmd of quickActions.slice(0, 9)) {
        list.push({
          key: cmd.key,
          group: "Comenzi & Secțiuni",
          title: cmd.title,
          subtitle: cmd.subtitle,
          href: cmd.href,
        });
      }
      return list;
    }

    // 1. Secțiuni & comenzi care se potrivesc cu textul scris
    const matchingCommands = quickActions
      .filter((cmd) => normalizeText(`${cmd.title} ${cmd.keywords}`).includes(normQ))
      .slice(0, 3);
    for (const cmd of matchingCommands) {
      list.push({
        key: cmd.key,
        group: "Comenzi & Secțiuni",
        title: cmd.title,
        subtitle: cmd.subtitle,
        href: cmd.href,
      });
    }

    const data = found?.q === q ? found.data : null;
    if (!data) return list;

    // 2. Piese din catalog
    for (const product of data.products) {
      const term = product.code || product.description || q;
      list.push({
        key: `prod:${product.id}`,
        group: "Piese din catalog",
        code: product.code ?? "—",
        title: product.description ?? product.label,
        subtitle: product.vehicles || undefined,
        rightText: product.salePriceLei ? `${formatMoney(product.salePriceLei)} lei` : undefined,
        badge: {
          label: `${product.stock} buc.`,
          tone: product.stock <= 0 ? "red" : product.stock <= 3 ? "amber" : "green",
        },
        href: `/crm/produse?q=${encodeURIComponent(term)}`,
        catalogSearchTerm: term,
      });
    }

    // 3. Clienți & Furnizori -> deschide direct profilul 360°
    for (const partner of data.partners) {
      const isSupplierOnly = partner.kind === "SUPPLIER";
      const href = isSupplierOnly
        ? `/crm/furnizori?furnizor=${encodeURIComponent(partner.id)}`
        : `/crm/clienti?client=${encodeURIComponent(partner.id)}`;
      const meta = [
        partner.phone,
        partner.idno ? `IDNO ${partner.idno}` : null,
        partner.discountPercent ? `Discount ${partner.discountPercent}%` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      list.push({
        key: `partner:${partner.id}`,
        group: "Clienți & Furnizori",
        title: partner.name,
        subtitle: meta || (isSupplierOnly ? "Fișă furnizor 360°" : "Fișă client 360°"),
        badge: {
          label:
            partner.kind === "BOTH"
              ? "Client & Furnizor"
              : isSupplierOnly
                ? "Furnizor"
                : "Client",
          tone: isSupplierOnly ? "blue" : "green",
        },
        href,
      });
    }

    // 4. Proforme & Comenzi externe
    for (const prof of data.proformas) {
      list.push({
        key: `prof:${prof.id}`,
        group: "Proforme & Comenzi",
        code: `#${prof.number}`,
        title: `Proformă · ${prof.customerName}`,
        rightText: `${formatMoney(prof.totalGrossLei)} lei`,
        badge: { label: prof.statusLabel, tone: prof.tone },
        href: `/crm/conturi-plata?q=${encodeURIComponent(String(prof.number))}`,
      });
    }

    for (const order of data.orders) {
      list.push({
        key: `ord:${order.id}`,
        group: "Proforme & Comenzi",
        code: `#${order.number}`,
        title: `Comandă · ${order.customerName}`,
        subtitle: `${order.partCode ? `${order.partCode} · ` : ""}${order.partDescription}`,
        rightText:
          order.quotedPriceLei !== null ? `${formatMoney(order.quotedPriceLei)} lei` : undefined,
        badge: {
          label: order.statusLabel,
          tone: order.statusLabel === "Recepționat" ? "green" : "blue",
        },
        href: `/crm/la-comanda?q=${encodeURIComponent(String(order.number))}`,
      });
    }

    // 5. Documente de stoc / Vânzări
    for (const doc of data.documents) {
      const label = DOC_TYPE_LABEL[doc.type] ?? doc.type;
      const targetHref = canModify
        ? `/crm/documente?q=${encodeURIComponent(String(doc.number))}&dtype=${doc.type}`
        : `/crm/vanzari?day=${doc.dateIso}`;
      list.push({
        key: `doc:${doc.id}`,
        group: "Documente",
        code: `#${doc.number}`,
        title: `${label} #${doc.number}${doc.partnerName ? ` · ${doc.partnerName}` : ""}`,
        subtitle: doc.dateIso,
        rightText: `${formatMoney(doc.totalLei)} lei`,
        href: targetHref,
      });
    }

    return list;
  }, [canModify, found, q, quickActions]);

  const safeActive = items.length > 0 ? Math.min(active, items.length - 1) : 0;

  const groupedItems = useMemo(() => {
    const groups: { name: PaletteItem["group"]; entries: { item: PaletteItem; flatIndex: number }[] }[] = [];
    items.forEach((item, flatIndex) => {
      let group = groups.find((g) => g.name === item.group);
      if (!group) {
        group = { name: item.group, entries: [] };
        groups.push(group);
      }
      group.entries.push({ item, flatIndex });
    });
    return groups;
  }, [items]);

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label="Căutare rapidă CRM (Ctrl K)"
        title="Căutare rapidă CRM (Ctrl K)"
        className="button-secondary inline-flex h-9 items-center gap-2 border border-(--c-line) bg-(--c-surface) px-2.5 text-sm text-(--c-muted) hover:bg-(--c-hover) hover:text-(--c-ink) xl:w-52 min-[1400px]:w-72"
      >
        <Search className="size-4 shrink-0 text-(--c-ink)" aria-hidden="true" />
        <span className="hidden truncate xl:inline">Caută piesă, client, document</span>
        <kbd className="ml-auto hidden shrink-0 rounded-[0.25rem] bg-(--c-surface-2) px-1.5 py-0.5 font-sans text-[11px] text-(--c-muted-2) 2xl:inline">
          Ctrl K
        </kbd>
      </button>

      <dialog
        ref={dialog}
        aria-label="Căutare universală CRM"
        className="crm-paper crm-search-palette m-0 mx-auto mt-[10vh] w-[min(46rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-[0.625rem] border border-(--c-line) bg-(--c-surface) p-0 text-(--c-ink) shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)] backdrop:bg-black/40 max-sm:mt-3"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <form
          className="flex items-center gap-3 px-5"
          onSubmit={(event) => {
            event.preventDefault();
            const pick = items[safeActive];
            if (pick) {
              closeAndPush(pick.href, pick.catalogSearchTerm);
              return;
            }
            if (q) {
              closeAndPush(`/crm/produse?q=${encodeURIComponent(q)}`, q);
            }
          }}
        >
          {loading ? (
            <LoaderCircle className="size-5 shrink-0 animate-spin text-(--c-accent)" aria-hidden="true" />
          ) : (
            <Search className="size-5 shrink-0 text-(--c-muted-2)" aria-hidden="true" />
          )}
          <input
            ref={input}
            aria-label="Caută piese, clienți, telefon, IDNO, proforme sau secțiuni"
            autoComplete="off"
            enterKeyHint="search"
            placeholder={
              canModify
                ? "Cod piesă, mașină, client, telefon, IDNO, #cont sau pagină..."
                : "Cod piesă, mașină, #cont, #comandă sau pagină..."
            }
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-(--c-muted-2) sm:h-16 sm:text-lg"
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
              event.preventDefault();
              if (items.length === 0) return;
              setActive(
                (index) =>
                  (Math.min(index, items.length - 1) +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    items.length) %
                  items.length,
              );
            }}
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActive(0);
                input.current?.focus();
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-(--c-muted) hover:bg-(--c-hover) hover:text-(--c-ink)"
            >
              Șterge
            </button>
          ) : null}
          <kbd className="hidden rounded border border-(--c-line) px-1.5 py-0.5 font-sans text-xs text-(--c-muted-2) sm:block">
            Esc
          </kbd>
        </form>

        <div className="max-h-[min(64vh,34rem)] overflow-y-auto border-t border-(--c-line) p-2">
          {groupedItems.length > 0 ? (
            <div className="grid gap-2">
              {groupedItems.map((group) => (
                <div key={group.name}>
                  <p className="px-3 py-1 text-xs font-semibold text-(--c-muted-2)">
                    {group.name}
                  </p>
                  <ul role="listbox" aria-label={group.name}>
                    {group.entries.map(({ item, flatIndex }) => (
                      <li key={item.key} role="option" aria-selected={flatIndex === safeActive}>
                        <button
                          type="button"
                          onMouseMove={() => setActive(flatIndex)}
                          onClick={() => closeAndPush(item.href, item.catalogSearchTerm)}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                            flatIndex === safeActive ? "bg-(--c-hover)" : ""
                          }`}
                        >
                          <GroupIcon group={item.group} title={item.title} />
                          {item.code ? (
                            <span className="w-20 shrink-0 truncate font-mono text-xs font-semibold tabular-nums text-(--c-ink-2) sm:w-24 sm:text-sm">
                              {item.code}
                            </span>
                          ) : null}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-(--c-ink)">
                              {item.title}
                            </span>
                            {item.subtitle ? (
                              <span className="block truncate text-xs text-(--c-muted)">
                                {item.subtitle}
                              </span>
                            ) : null}
                          </span>
                          {item.rightText ? (
                            <span className="shrink-0 text-sm font-medium tabular-nums text-(--c-ink-2) max-sm:hidden">
                              {item.rightText}
                            </span>
                          ) : null}
                          {item.badge ? (
                            <StatusBadge tone={item.badge.tone}>{item.badge.label}</StatusBadge>
                          ) : (
                            <ArrowRight className="size-3.5 shrink-0 text-(--c-faint)" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : loading ? (
            <p className="px-3 py-8 text-center text-sm text-(--c-muted)">Se caută „{q}”...</p>
          ) : (
            <p className="px-3 py-8 text-center text-sm text-(--c-muted)">
              Niciun rezultat pentru „{q}”. Apasă Enter pentru a căuta în catalogul de piese.
            </p>
          )}

          {q ? (
            <button
              type="button"
              onClick={() => closeAndPush(`/crm/produse?q=${encodeURIComponent(q)}`, q)}
              className="mt-1 flex w-full items-center justify-between rounded-xl border-t border-(--c-line-2) px-3 py-2.5 text-left text-sm font-semibold text-(--c-accent-strong) hover:bg-(--c-hover)"
            >
              <span>Toate piesele pentru „{q}” în Catalogul Produse</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </dialog>
    </>
  );
}

function GroupIcon({ group, title }: { group: PaletteItem["group"]; title: string }) {
  const cls = "size-4 shrink-0 text-(--c-muted)";
  if (group === "Comenzi & Secțiuni") {
    if (title.startsWith("+ Vânzare")) return <ShoppingCart className="size-4 shrink-0 text-(--c-accent)" aria-hidden="true" />;
    if (title.startsWith("+ Comandă")) return <Truck className="size-4 shrink-0 text-(--c-accent)" aria-hidden="true" />;
    if (title.startsWith("+ Retur")) return <Undo2 className="size-4 shrink-0 text-(--c-red)" aria-hidden="true" />;
    if (title.startsWith("+")) return <Plus className="size-4 shrink-0 text-(--c-accent)" aria-hidden="true" />;
    return <LayoutDashboard className={cls} aria-hidden="true" />;
  }
  if (group === "Piese din catalog") return <PackageSearch className={cls} aria-hidden="true" />;
  if (group === "Clienți & Furnizori") {
    return title.toLowerCase().includes("furnizor") ? (
      <Factory className={cls} aria-hidden="true" />
    ) : (
      <Users className={cls} aria-hidden="true" />
    );
  }
  if (group === "Proforme & Comenzi") return <Receipt className={cls} aria-hidden="true" />;
  return <Files className={cls} aria-hidden="true" />;
}
