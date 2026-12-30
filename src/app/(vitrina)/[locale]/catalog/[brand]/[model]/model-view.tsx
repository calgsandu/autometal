import { notFound, redirect } from "next/navigation";
import { getModelData, getPartsByCode } from "@/lib/vitrina/queries";
import { brandLogo, coverPhoto, modelCut, modelImage, photosFirst } from "@/lib/vitrina/images";
import { joinSides } from "@/lib/vitrina/part-title";
import { getPhotoOf } from "@/lib/vitrina/photos";
import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf, type CatalogLocale } from "@/lib/vitrina/i18n";
import { brandMeta, carName, carTypeMeta, modelMeta, stockLead, typeTitle } from "@/lib/vitrina/phrases";
import { hasTypePages, modelTypeSuffix, pageMetadata, TYPE_INDEX_FROM } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { CarCutout } from "../../car-cut";
import { Garage } from "../../garage";
import { JsonLd } from "../../json-ld";
import { typeCutout } from "../../main-types";
import { PageHead } from "../../page-head";
import { PartCell } from "../../part-card";
import { VEHICLES } from "../../vehicles";
import { PartsByType } from "./parts-by-type";

/** Cu `tip`, modelul arată doar piesele acelei categorii; fără, pe toate, grupate pe categorii. */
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
  return {
    brand,
    model,
    base,
    groups,
    car,
    selected: groups.find((group) => group.slug === tip) ?? null,
    /** Multe piese: și paginile categoriilor lui merită să fie găsite pe Google. */
    byType: hasTypePages(productCount, groups.length),
    stock: { car, count: productCount, types: groups.map((group) => group.sourceName) },
  };
}

export async function modelMetadata(params: Params): Promise<Metadata> {
  const [{ brand, model, tip }, locale] = await Promise.all([params, localeOf(params)]);
  const data = await load(brand, model, tip, locale);
  if (!data) return {};
  const { car, stock, selected, byType, base } = data;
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
  return pageMetadata({ locale, suffix: base, ...meta, image });
}

export async function ModelView({ params }: { params: Params }) {
  const [{ brand: brandSlug, model: modelSlug, tip }, locale] = await Promise.all([params, localeOf(params)]);
  const copy = catalogCopy(locale);
  const [photoOf, data] = await Promise.all([getPhotoOf(), load(brandSlug, modelSlug, tip, locale)]);
  if (!data) notFound();
  // O categorie rămasă fără piese duce la model, nu la o pagină goală; tot acolo stau acum
  // și toate piesele la un loc, deci linkurile vechi „/toate” ajung unde trebuie.
  if (tip && !data.selected) redirect(catalogHref(locale, data.base));

  const { brand, model, base, groups, car, selected, byType, stock } = data;
  const name = car ?? model.name;
  const suffix = selected && byType ? selected.suffix : base;
  const listed = (selected ? [selected] : groups).map((group) => ({
    ...group,
    products: group.products.toSorted(photosFirst(photoOf)),
  }));

  const title = (
    <PageHead
      locale={locale}
      crumbs={[
        { name: brand.name, suffix: `/${brand.slug}` },
        { name: model.name, suffix: base },
        ...(selected ? [{ name: selected.title, suffix }] : []),
      ]}
      brand={car && !selected ? { name: brand.name, href: catalogHref(locale, `/${brand.slug}`) } : null}
      title={selected?.title ?? model.name}
      titleHref={selected ? catalogHref(locale, `/categorii/${selected.slug}`) : undefined}
      car={selected ? { name, href: catalogHref(locale, base) } : null}
    />
  );

  // Trei modele au mașina lor ruginită, cu piesele de apăsat, ca pe prima pagină.
  const scene = selected ? undefined : VEHICLES.find((vehicle) => vehicle.path === base);
  const picked = scene ? await getPartsByCode(scene.parts.map((part) => part.code), locale) : null;
  const rusty = (scene?.parts ?? []).flatMap((part) => {
    const product = picked?.get(part.code);
    return product ? [{ ...part, ...product }] : [];
  });

  const picture = {
    cut: modelCut(brand.slug, model.slug),
    photo: modelImage(brand.slug, model.slug),
    logo: brandLogo(brand.slug),
  };
  const facts = (
    <>
      {model.years ? <span className="v-display text-lg lg:block lg:text-5xl lg:leading-none">{model.years}</span> : null}
      <span className="lg:mt-3 lg:block lg:text-xl">{copy.common.parts(selected?.products.length ?? stock.count)}</span>
    </>
  );

  return (
    <>
      <JsonLd
        nodes={[
          collectionNode({
            locale,
            suffix,
            name: selected ? `${selected.title} ${name}` : name,
            description: stockLead(locale, stock),
            items:
              byType && !selected
                ? groups.map((group) => ({ name: `${group.title} ${name}`, suffix: group.suffix }))
                : listed.flatMap((group) => group.products).map((part) => ({ name: part.description, suffix: `/piesa/${part.id}` })),
          }),
        ]}
      />

      {scene && rusty.length > 0 ? (
        <Garage
          locale={locale}
          vehicles={[{ ...scene, parts: rusty }]}
          heading={
            <>
              {title}
              {model.years ? <p className="mt-2 text-lg text-(--c-muted) md:mt-3 md:text-xl">{model.years}</p> : null}
            </>
          }
        />
      ) : picture.cut || picture.photo || picture.logo ? (
        <section>
          <div className="v-side relative z-20 pt-5 md:pt-9">
            <div className="lg:max-w-[52%]">{title}</div>
          </div>
          {/* Anii stau scriși pe perete, lângă mașină: după ei se vede dacă e generația bună. */}
          <div className="v-wall v-wall-fresh [--floor:1.6rem] [--halou:-470%] [--paint:52%] md:[--floor:2.6rem] lg:-mt-32">
            <div className="v-side relative z-10 grid lg:grid-cols-[1fr_1.75fr] lg:items-end">
              <p className="mt-2 flex items-baseline justify-between gap-4 text-(--c-muted) lg:mb-14 lg:block lg:text-white">{facts}</p>
              {/* Pe pagina unei categorii mașina stă mai departe, ca piesele să fie mai aproape. */}
              <div className={`relative mx-auto w-full ${selected ? "max-lg:w-4/5 lg:w-[min(100%,74svh)]" : "lg:w-[min(100%,96svh)]"}`}>
                {picture.cut ? <span aria-hidden className="v-shadow" /> : null}
                <CarCutout
                  id={`${brand.slug}-${model.slug}`}
                  picture={picture}
                  alt={name}
                  arrive
                  sizes="(min-width: 1024px) 860px, 94vw"
                  className="aspect-[16/10] lg:aspect-[16/9.6]"
                />
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="v-side pt-5 md:pt-9">
          {title}
          <p className="mt-2 flex items-baseline gap-4 text-(--c-muted) md:mt-3">{facts}</p>
        </div>
      )}

      <PartsByType
        locale={locale}
        base={catalogHref(locale, base)}
        selected={selected?.slug ?? null}
        menu={groups.map((group) => ({
          slug: group.slug,
          title: group.title,
          href: catalogHref(locale, group.suffix),
          thumb: coverPhoto(group.products, photoOf) ?? typeCutout(group.sourceName),
          ranges: group.products.map(({ from, to }) => ({ from, to })),
        }))}
        groups={listed.map((group, groupIndex) => ({
          slug: group.slug,
          title: group.title,
          cells: joinSides(
            group.products.map((product) => ({ ...product, image: photoOf(product) })),
            locale,
            ({ from, to }) => `${from}-${to}`,
          ).map((entry, index) => {
            const [{ part }] = entry.cells;
            return {
              from: part.from,
              to: part.to,
              photo: entry.cells.some((cell) => cell.part.image),
              // Mașina e deja în titlu: sub piesă rămân doar anii ei, când merge doar la o parte din ei.
              node: <PartCell key={part.id} locale={locale} entry={entry} meta={part.years} eager={groupIndex === 0 && index < 6} />,
            };
          }),
        }))}
      />
    </>
  );
}
