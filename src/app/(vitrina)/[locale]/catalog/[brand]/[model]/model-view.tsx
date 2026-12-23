import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { getModelData } from "@/lib/vitrina/queries";
import { coverPhoto, modelImage, photosFirst } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { PartList } from "../../part-card";
import { Strip } from "../../strip";
import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf, type CatalogLocale } from "@/lib/vitrina/i18n";
import { brandMeta, carName, carTypeMeta, modelMeta, stockLead, typeTitle } from "@/lib/vitrina/phrases";
import { ALL_PARTS_SLUG, hasTypePages, modelTypeSuffix, pageMetadata, TYPE_INDEX_FROM } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../../json-ld";
import { typeCutout } from "../../main-types";
import { PageHead } from "../../page-head";
import { TypeGrid } from "../../type-grid";

/** Cu `tip`, modelul arată doar piesele acelei categorii, sau pe toate la un loc („toate”). */
type Params = Promise<{ locale: string; brand: string; model: string; tip?: string }>;

async function load(brandSlug: string, modelSlug: string, tip: string | undefined, locale: CatalogLocale) {
  const data = await getModelData(brandSlug, modelSlug, locale);
  if (!data) return null;
  const { brand, model, productCount } = data;
  const base = `/${brand.slug}/${model.slug}`;
  const groups = data.groups.map((group) => ({
    ...group,
    title: typeTitle(locale, group),
    suffix: modelTypeSuffix(base, group.slug),
  }));
  const car = carName(brand, model);
  /** Multe piese: întâi alegi categoria, apoi vezi piesele ei. */
  const byType = hasTypePages(productCount, groups.length);
  return {
    brand,
    model,
    base,
    groups,
    car,
    selected: groups.find((group) => group.slug === tip) ?? null,
    byType,
    /** Toate piesele la un loc; un model cu puține le arată deja pe pagina lui. */
    all: byType && tip === ALL_PARTS_SLUG,
    allSuffix: byType ? modelTypeSuffix(base, ALL_PARTS_SLUG) : base,
    stock: { car, count: productCount, types: groups.map((group) => group.sourceName) },
  };
}

export async function modelMetadata(params: Params): Promise<Metadata> {
  const [{ brand, model, tip }, locale] = await Promise.all([params, localeOf(params)]);
  const data = await load(brand, model, tip, locale);
  if (!data) return {};
  const { car, stock, selected, byType, base, all, allSuffix } = data;
  const image = modelImage(brand, model);
  const years = data.model.years;
  if (car && selected && byType) {
    return pageMetadata({
      locale,
      suffix: selected.suffix,
      ...carTypeMeta(locale, { type: selected.title, car, years, count: selected.products.length }),
      image: coverPhoto(selected.products, await getPhotoOf()) ?? image,
      index: selected.products.length >= TYPE_INDEX_FROM,
    });
  }
  const meta = car
    ? modelMeta(locale, { ...stock, car, years })
    : { ...brandMeta(locale, stock), title: `${data.model.name} — Autometal` };
  if (all) {
    // Aceleași piese ca în categorii: pentru client, nu pentru Google.
    const title = `${catalogCopy(locale).product.allPartsFor(car ?? data.model.name)} — Autometal`;
    return pageMetadata({ locale, suffix: allSuffix, ...meta, title, image, index: false });
  }
  return pageMetadata({ locale, suffix: base, ...meta, image });
}

export async function ModelView({ params }: { params: Params }) {
  const [{ brand: brandSlug, model: modelSlug, tip }, locale] = await Promise.all([params, localeOf(params)]);
  const copy = catalogCopy(locale);
  const [photoOf, data] = await Promise.all([getPhotoOf(), load(brandSlug, modelSlug, tip, locale)]);
  if (!data) notFound();
  // O categorie rămasă fără piese duce la model, nu la o pagină goală.
  if (tip && !data.selected && !data.all) redirect(catalogHref(locale, data.base));

  const { brand, model, base, groups, car, selected, byType, all, allSuffix, stock } = data;
  const name = car ?? model.name;
  const photo = modelImage(brand.slug, model.slug);
  const parts = (selected ? [selected] : groups).flatMap((group) => group.products).toSorted(photosFirst(photoOf));
  const showTypes = byType && !selected && !all;
  const heading = selected?.title ?? (all ? copy.common.allParts : null);
  const suffix = all ? allSuffix : selected && byType ? selected.suffix : base;
  // Filtrele sunt taburi de text cu linie sub cel activ, nu pastile. Linia e umbră:
  // `border-transparent` nu trece de regula nelayerizată din UI-ul Neon Auth.
  const tab = (active: boolean) =>
    `block whitespace-nowrap py-4 font-semibold transition-colors ${
      active
        ? "text-(--c-ink) shadow-[inset_0_-4px_0_var(--c-accent)]"
        : "text-(--c-muted) hover:text-(--c-ink)"
    }`;

  return (
    <>
      <JsonLd
        nodes={[
          collectionNode({
            locale,
            suffix,
            name: heading ? `${heading} ${name}` : name,
            description: stockLead(locale, stock),
            items: showTypes
              ? groups.map((group) => ({ name: `${group.title} ${name}`, suffix: group.suffix }))
              : parts.map((part) => ({ name: part.description, suffix: `/piesa/${part.id}` })),
          }),
        ]}
      />
      <PageHead
        locale={locale}
        crumbs={[
          { name: brand.name, suffix: `/${brand.slug}` },
          { name: model.name, suffix: base },
          ...(heading ? [{ name: heading, suffix }] : []),
        ]}
        brand={car && !heading ? { name: brand.name, href: catalogHref(locale, `/${brand.slug}`) } : null}
        title={heading ?? model.name}
        car={heading ? { name, href: catalogHref(locale, base) } : null}
        note={car ? model.years : null}
        action={
          showTypes ? (
            <Link href={catalogHref(locale, allSuffix)} className="v-chip v-chip-dark">
              {copy.common.allParts}
            </Link>
          ) : null
        }
        picture={
          photo ? (
            <div className="relative aspect-[3/2] overflow-hidden rounded-lg bg-[#b3b1b1]">
              <Image src={photo} alt={name} fill priority decoding="sync" sizes="45vw" className="object-cover" />
            </div>
          ) : null
        }
      />

      {heading && groups.length > 1 ? (
        <div className="sticky top-16 z-30 border-y border-(--c-line) bg-white">
          <nav aria-label={copy.model.categories} className="mx-auto max-w-7xl px-5 sm:px-8">
            <Strip locale={locale} listClassName="gap-6">
              <li className="shrink-0">
                <Link
                  href={catalogHref(locale, allSuffix)}
                  aria-current={all ? "page" : undefined}
                  className={tab(all)}
                >
                  {copy.common.all}
                </Link>
              </li>
              {groups.map((group) => (
                <li key={group.slug} className="shrink-0">
                  <Link
                    href={catalogHref(locale, group.suffix)}
                    aria-current={group === selected ? "page" : undefined}
                    className={tab(group === selected)}
                  >
                    {group.title}
                  </Link>
                </li>
              ))}
            </Strip>
          </nav>
        </div>
      ) : null}

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-6 sm:px-8 md:pb-28 md:pt-12">
        {showTypes ? (
          <TypeGrid
            items={groups.map((group) => ({
              href: catalogHref(locale, group.suffix),
              name: group.title,
              image: coverPhoto(group.products, photoOf) ?? typeCutout(group.sourceName),
            }))}
          />
        ) : (
          <PartList
            locale={locale}
            parts={parts.map((part) => ({ part, note: [part.code, part.years].filter(Boolean).join(", ") }))}
          />
        )}
      </section>
    </>
  );
}
