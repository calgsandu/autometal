"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { AddToStickersButton } from "@/app/catalog/add-to-stickers";
import { ProductPhoto } from "@/app/catalog/product-photo";
import { CopyCode } from "@/app/components/copy-code";
import { DrawerPortal } from "@/app/components/drawer-portal";
import { sheetHeaderClassName, sheetPanelClassName } from "@/app/components/operation-drawer";
import { CloseIconButton } from "@/app/components/icon-buttons";
import { countOf } from "@/app/crm/_components/format";

export type ProductPreviewValue = {
  id: string;
  code: string | null;
  alternativeCode: string | null;
  description: string;
  type: string;
  /** Mașina decupată a modelului; fără ea, sigla mărcii. */
  compatibilities: { title: string; years: string; logo: string | null; car: string | null }[];
  stocks: { id: string; name: string; quantity: number }[];
  total: number;
  price: string | null;
  notes: string | null;
  photo: string | null;
};

/**
 * Fișa rapidă a unui produs, pentru biroul cu clientul în față: prețul,
 * stocul pe fiecare depozit și toate mașinile pe care se potrivește. Costul nu
 * apare — ecranul e adesea întors spre client.
 */
export function ProductPreview({
  product,
  canSell,
  canModify,
  editButton,
  children,
}: {
  product: ProductPreviewValue;
  canSell: boolean;
  canModify: boolean;
  /** Dialogul de editare (randat de server, cu listele lui); după salvare fișa se reîmprospătează singură. */
  editButton?: React.ReactNode;
  /** Conținutul butonului (rândul de rezultat întreg e clicabil). */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        className="block w-full text-left"
        type="button"
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      {open ? (
        <DrawerPortal locked>
          <div className="motion-drawer-backdrop fixed inset-0 z-50 flex justify-end bg-black/30">
            <button
              aria-label="Închide fișa produsului"
              className="absolute inset-0 cursor-default"
              type="button"
              onClick={() => setOpen(false)}
            />
            <aside role="dialog" aria-modal="true" aria-label={product.description} className={sheetPanelClassName}>
              <header className={sheetHeaderClassName}>
                <div className="flex items-start gap-4">
                  <div className="mr-auto min-w-0">
                    <h2 className="v-display text-balance text-2xl leading-tight">{product.description}</h2>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-(--c-muted)">
                      {product.code ? <CopyCode code={product.code} className="font-semibold text-(--c-ink)" /> : null}
                      {product.alternativeCode ? <span>{product.alternativeCode}</span> : null}
                      <span>{product.type}</span>
                    </p>
                  </div>
                  <CloseIconButton onClick={() => setOpen(false)} />
                </div>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                  <div>
                    <p className="v-display text-[2.25rem] leading-none sm:text-[2.75rem]">{product.price ?? "Fără preț"}</p>
                    <p className="mt-1 text-sm text-(--c-muted)">
                      {product.total > 0 ? `${countOf(product.total, "o bucată", "bucăți")} pe stoc` : "Nu e pe stoc"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canModify ? editButton : null}
                    {canModify ? (
                      <AddToStickersButton
                        className="button-secondary inline-flex h-9 items-center gap-2 border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover)"
                        items={[{ id: product.id, count: 1 }]}
                      />
                    ) : null}
                    {canSell ? (
                      <Link
                        className="button-primary inline-flex h-9 items-center gap-2 bg-(--c-accent) px-4 text-sm font-semibold text-white"
                        href={`/crm/vanzari?nou=1&produs=${product.id}`}
                      >
                        <ShoppingCart className="size-4" aria-hidden="true" /> Vinde
                      </Link>
                    ) : null}
                  </div>
                </div>
              </header>

              <div className="grid gap-4 px-5 py-4">
                <ProductPhoto
                  productId={product.id}
                  photo={product.photo}
                  label={product.description}
                  canModify={canModify}
                />

                <section className="crm-card overflow-hidden">
                  <h3 className="px-4 pb-1 pt-3 font-semibold">Se potrivește pe</h3>
                  <ul>
                    {product.compatibilities.map((line) => (
                      <li
                        key={`${line.title}:${line.years}`}
                        className="flex items-center gap-3 border-t border-(--c-line-2) px-4 py-1.5 text-sm first:border-t-0"
                      >
                        <span className="relative grid h-10 w-16 shrink-0 place-items-center">
                          {line.car ? (
                            <Image src={line.car} alt="" fill sizes="64px" className="object-contain" />
                          ) : line.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={line.logo} alt="" className="size-6 object-contain dark:rounded-sm dark:bg-white dark:p-px" />
                          ) : null}
                        </span>
                        <span className="mr-auto font-medium">{line.title}</span>
                        <span className="tabular-nums text-(--c-muted)">{line.years}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="crm-card px-4 py-3">
                  <h3 className="font-semibold">Stoc pe depozite</h3>
                  <ul className="mt-1.5 grid gap-1.5 text-sm">
                    {/* Întâi depozitele unde chiar e marfă. */}
                    {[...product.stocks].sort((a, b) => b.quantity - a.quantity).map((stock) => (
                      <li
                        key={stock.id}
                        className={`grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2.5rem] items-center gap-3 ${stock.quantity > 0 ? "" : "text-(--c-muted)"}`}
                      >
                        <span className="truncate">{stock.name}</span>
                        <span className="crm-bar">
                          <span style={{ width: `${product.total > 0 ? (Math.max(stock.quantity, 0) / product.total) * 100 : 0}%` }} />
                        </span>
                        <span className="text-right font-semibold tabular-nums">{stock.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {product.notes ? (
                  <p className="crm-card p-4 text-sm text-(--c-ink)">{product.notes}</p>
                ) : null}
              </div>
            </aside>
          </div>
        </DrawerPortal>
      ) : null}
    </>
  );
}
