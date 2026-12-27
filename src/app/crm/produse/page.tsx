import Image from "next/image";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { Car, ChevronDown } from "lucide-react";
import { BrandLogo, brandLabel, brandLogoSrc } from "@/app/components/brand-logo";
import { CopyCode } from "@/app/components/copy-code";
import { LocalBadge } from "@/app/components/local-badge";
import { CatalogFilters } from "@/app/catalog/catalog-filters";
import { ProductDeleteButton } from "@/app/catalog/product-delete-button";
import { ProductPhotoButton } from "@/app/catalog/product-photo";
import { ProductFormDialog, type ProductFormValue } from "@/app/catalog/product-form-dialog";
import { LabelPicker } from "@/app/catalog/label-picker";
import { buildCompatibilityLines } from "@/lib/catalog/compatibility-display";
import { normalizeText, searchTerms } from "@/lib/catalog/search-text";
import { getCatalogData, type CatalogSearchParams } from "@/lib/catalog/queries";
import { crmCatalogPageHref, crmSectionHref } from "@/lib/crm/urls";
import { canCreateSales, canWriteCatalog } from "@/lib/roles";
import { stockState, type StockState } from "@/lib/catalog/stock-state";
import { displayName } from "@/lib/vitrina/display-name";
import { brandCut, modelCut } from "@/lib/vitrina/images";
import { getPhotoOf, type PhotoOf } from "@/lib/vitrina/photos";
import { slugify } from "@/lib/vitrina/slug";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import {
  BandFigure,
  BandParts,
  ButtonSkeleton,
  EmptyState,
  ExportLink,
  Pagination,
  PartThumb,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  smallButtonCls,
  type BandPart,
  type PartTone,
} from "../_components/ui";
import { countOf, formatFormValue, formatMoney, formatNumber } from "../_components/format";
import { ProductPreview, type ProductPreviewValue } from "./product-preview";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type CatalogData = Awaited<ReturnType<typeof getCatalogData>>;
type CatalogProduct = CatalogData["products"][number];

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const appUser = await requireCrmSection("produse");
  const params = await searchParams;
  const canModify = canWriteCatalog(appUser.role);
  const canSell = canCreateSales(appUser.role);
  const catalogPromise = getCatalogData(params, {
    onlyInStock: appUser.role === "ANGAJAT",
  });
  // Fără `q`: căutarea filtrează pe măsură ce scrii, iar o cheie nouă ar
  // remonta câmpul (pierde focusul) și ar arăta scheletul la fiecare literă.
  const key = [params.brand, params.model, params.fitment, params.type, params.year, params.stoc, params.page].join(":");

  return (
    <>
      <CrmHeader
        section="produse"
        role={appUser.role}
        shelves={!params.brand}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-[6.75rem] rounded-[0.375rem] bg-(--c-surface)" />}>
            <ShelfBand catalogPromise={catalogPromise} />
          </Suspense>
        }
      >
        {canModify ? <ExportLink href="/api/export/products" label="Export Excel" /> : null}
        {canModify ? (
          <Suspense fallback={<ButtonSkeleton />}>
            <ProductHeaderAction catalogPromise={catalogPromise} />
          </Suspense>
        ) : null}
      </CrmHeader>

      {/* Desktop: mașinile în stânga. Suspense fără cheie: la un click
          panoul rămâne pe loc, doar lista se reîncarcă. */}
      <div className="products-layout gap-4 px-3 pt-4 lg:px-6 xl:grid xl:grid-cols-[14.5rem_minmax(0,1fr)] xl:items-start">
        <Suspense fallback={<div className="max-xl:hidden" />}>
          <BrandTreeLoader catalogPromise={catalogPromise} />
        </Suspense>
        <div className="min-w-0">
          <Suspense key={key} fallback={<WorkspaceSkeleton filters={5} rows={8} />}>
            <ProductWorkspaceLoader catalogPromise={catalogPromise} canModify={canModify} canSell={canSell} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

/**
 * Ce e pe raft pentru filtrele alese: câte piese, câte bucăți și cum stau cu stocul.
 * Când alegi o mașină, vine ea în bandă, ca în magazin.
 */
async function ShelfBand({ catalogPromise }: { catalogPromise: Promise<CatalogData> }) {
  const { params, brands, models, shelf } = await catalogPromise;
  const brand = brands.find((entry) => entry.id === params.brand);
  const model = models.find((entry) => entry.id === params.model);
  const cut = brand ? (model ? modelCut(slugify(brand.name), slugify(model.name)) : brandCut(slugify(brand.name))) : null;
  const part = (key: StockState, label: string, tone: PartTone): BandPart => {
    const active = params.stoc === key;
    return {
      label,
      tone,
      active,
      amount: shelf.parts[key],
      value: formatNumber(shelf.parts[key]),
      href: crmCatalogPageHref({ ...params, stoc: active ? undefined : key, page: undefined }),
    };
  };

  return (
    <div className="mt-4 flex items-end justify-between gap-6">
      <div className="min-w-0 grow">
        <BandFigure
          label={
            brand ? [brandLabel(brand.name), model ? displayName(model.name) : null].filter(Boolean).join(" ")
            : params.q ? `Găsite pentru „${params.q}”`
            : "Tot catalogul"
          }
          value={countOf(shelf.total, "o piesă", "piese")}
          note={shelf.pieces > 0 ? `${countOf(shelf.pieces, "o bucată", "bucăți")} pe raft` : "nimic pe raft"}
        />
        <BandParts
          label="Starea raftului"
          parts={[part("ok", "În stoc", "green"), part("mic", "Aproape terminate", "blue"), part("0", "Fără stoc", "red")]}
        />
      </div>
      {cut ? (
        <Image
          key={cut.src}
          src={cut.src}
          alt=""
          width={320}
          height={180}
          loading="eager"
          className="crm-car -mb-3 h-20 w-auto shrink-0 sm:h-28"
          style={{ "--din": cut.face === 1 ? "-1.5rem" : "1.5rem" } as CSSProperties}
        />
      ) : null}
    </div>
  );
}

/**
 * Mașinile în stânga: click pe marcă deschide sub ea modelele ei; click pe
 * marca sau modelul ales îl scoate. Tipul piesei se alege sus.
 */
async function BrandTreeLoader({ catalogPromise }: { catalogPromise: Promise<CatalogData> }) {
  const { params, brands, models } = await catalogPromise;
  const href = (brand?: string, model?: string) =>
    crmCatalogPageHref({ ...params, brand, model, fitment: undefined, page: undefined });
  const row = (active: boolean) =>
    `flex items-center gap-2.5 rounded-[0.25rem] px-2 py-1.5 text-sm ${
      active ? "bg-(--c-accent-soft) font-semibold text-(--c-accent-strong)" : "text-(--c-ink-2) hover:bg-(--c-hover) hover:text-(--c-ink)"
    }`;

  return (
    <nav
      aria-label="Mașini"
      className="products-brand-tree crm-card sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto p-2 max-xl:hidden"
    >
      <Link href={href()} className={row(!params.brand)} aria-current={!params.brand ? "page" : undefined}>
        <span className="grid size-6 shrink-0 place-items-center text-(--c-muted-2)">
          <Car className="size-3.5" aria-hidden="true" />
        </span>
        <span>Toate mașinile</span>
      </Link>
      <ul className="mt-0.5 grid gap-0.5">
        {brands.map((brand) => {
          const open = brand.id === params.brand;
          return (
            <li key={brand.id}>
              <Link
                href={open ? href() : href(brand.id)}
                className={row(open && !params.model)}
                aria-current={open && !params.model ? "page" : undefined}
                aria-expanded={open}
              >
                <BrandLogo name={brand.name} />
                <span className="min-w-0 flex-1 truncate">{brandLabel(brand.name)}</span>
                <ChevronDown
                  className={`size-3.5 shrink-0 text-(--c-faint) transition-transform duration-200 ease-out ${open ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </Link>
              {open && models.length > 0 ? (
                <ul className="crm-tree-submenu my-1 ml-3 grid gap-0.5">
                  {models.map((model) => {
                    const active = model.id === params.model;
                    const cut = modelCut(slugify(brand.name), slugify(model.name));
                    return (
                      <li key={model.id}>
                        <Link
                          href={active ? href(brand.id) : href(brand.id, model.id)}
                          className={row(active)}
                          aria-current={active ? "page" : undefined}
                        >
                          <span className="relative h-6 w-10 shrink-0">
                            {cut ? <Image src={cut.src} alt="" fill sizes="48px" className="object-contain" /> : null}
                          </span>
                          <span className="min-w-0 leading-tight">{displayName(model.name)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Marca din titlul „MARCĂ MODEL" al unei compatibilități. */
function carBrand(title: string, brands: { name: string }[]) {
  return brands.find((brand) => title.startsWith(`${brand.name} `))?.name;
}

/** „DACIA LOGAN" → „Dacia Logan", scris ca în lista din stânga. */
function withBrandLabel(title: string, brand: string | undefined) {
  return brand && title.startsWith(brand) ? `${brandLabel(brand)} ${displayName(title.slice(brand.length))}` : title;
}

async function ProductWorkspaceLoader({
  catalogPromise,
  canModify,
  canSell,
}: {
  catalogPromise: Promise<CatalogData>;
  canModify: boolean;
  canSell: boolean;
}) {
  const [catalog, photoOf] = await Promise.all([catalogPromise, getPhotoOf()]);
  return (
    <ProductWorkspace catalog={catalog} photoOf={photoOf} canModify={canModify} canSell={canSell} />
  );
}

async function ProductHeaderAction({
  catalogPromise,
}: {
  catalogPromise: Promise<CatalogData>;
}) {
  const catalog = await catalogPromise;

  return (
    <ProductFormDialog
      brands={catalog.brands}
      models={catalog.models}
      types={catalog.types}
      warehouses={catalog.warehouses}
      triggerLabel="Adaugă produs"
    />
  );
}

function ProductWorkspace({
  catalog,
  photoOf,
  canModify,
  canSell,
}: {
  catalog: CatalogData;
  photoOf: PhotoOf;
  canModify: boolean;
  canSell: boolean;
}) {
  const { page, pageCount, pageSize } = catalog.pagination;
  const start = catalog.productCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, catalog.productCount);

  return (
    <section className="motion-page">
      <LabelPicker>
        <div className="crm-card overflow-hidden">
          <CatalogFilters
            brands={catalog.brands}
            models={catalog.models}
            fitments={catalog.fitments}
            types={catalog.types}
            hideOutOfStockFilter={!canModify}
          />
          <div className="overflow-x-auto">
            <table className="crm-table crm-table-compact crm-quiet w-full table-fixed border-collapse text-left text-sm lg:table-auto lg:min-w-[720px]">
              <thead className="border-y border-(--c-line) bg-(--c-surface-2) max-lg:hidden">
                <tr>
                  {canModify ? (
                    <TableHead className="max-lg:hidden">
                      <span className="sr-only">Selectează pentru sticker</span>
                    </TableHead>
                  ) : null}
                  <TableHead className="max-lg:hidden lg:min-w-36">Cod</TableHead>
                  <TableHead className="max-lg:hidden lg:min-w-56">Mașină</TableHead>
                  <TableHead className="max-lg:hidden lg:min-w-28">Ani</TableHead>
                  {/* Piesa ia lățimea rămasă; cifrele vin la dreapta ei. */}
                  <TableHead className="lg:w-full lg:min-w-[12rem]">
                    Piesă
                  </TableHead>
                  <TableHead align="center" className="max-lg:hidden lg:min-w-24">Stoc</TableHead>
                  {canModify ? <TableHead align="center" secondary className="lg:min-w-28">Cost</TableHead> : null}
                  <TableHead align="center" className="max-lg:hidden lg:min-w-28">Preț</TableHead>
                  {canModify ? (
                    // Coloană lată pentru butoane: un spațiu clar între preț și
                    // acțiuni, ca butoanele să stea separat în colț.
                    <TableHead align="right" className="max-lg:hidden lg:min-w-44">
                      <span className="sr-only">Acțiuni</span>
                    </TableHead>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {catalog.products.map((product) => (
                  <ProductRow
                    key={product.id}
                    canModify={canModify}
                    canSell={canSell}
                    catalog={catalog}
                    photo={photoOf({ id: product.id, code: product.externalCode })}
                    product={product}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {catalog.products.length === 0 ? (
            <EmptyState
              title="Nicio piesă aici"
              part="p13735-1z"
              action={
                <Link className={smallButtonCls} href={crmSectionHref("produse")}>
                  Arată tot catalogul
                </Link>
              }
            >
              Caută după cod, mașină sau denumire („prag sprinter”), ori scoate din filtre.
            </EmptyState>
          ) : null}
          <div className="border-t border-(--c-line) px-4 py-3">
            <Pagination
              page={page}
              pageCount={pageCount}
              hrefFor={(target) => crmCatalogPageHref({ ...catalog.params, page: target })}
              summary={`${start}–${end} din ${countOf(catalog.productCount, "o piesă", "piese")}`}
            />
          </div>
        </div>
      </LabelPicker>
    </section>
  );
}

/**
 * Stocul ca insignă: verde în stoc, albastru aproape terminat, roșu lipsă.
 * Albastru, nu galben: pe monitorul din magazin galbenul-portocaliu și roșul
 * se confundau.
 */
function StockCount({
  stock,
  minStock,
  unit = false,
}: {
  stock: number | null;
  minStock: number | null;
  /** Pe telefon nu există hover pe insignă: „buc." spune ce e cifra. */
  unit?: boolean;
}) {
  const value = stock ?? 0;
  const [tone, label] = {
    ok: ["bg-(--c-green-soft) text-(--c-green)", "În stoc"],
    mic: ["bg-(--c-accent-soft) text-(--c-accent-strong)", "Aproape terminat"],
    "0": ["bg-(--c-red-soft) text-(--c-red)", "Fără stoc"],
  }[stockState(stock, minStock)];
  return (
    <span
      title={label}
      className={`inline-flex min-w-9 items-baseline justify-center rounded-[0.25rem] px-2 py-1 text-sm font-semibold leading-none tabular-nums ${tone}`}
    >
      {formatNumber(value)}
      {unit ? <span className="ml-0.5 text-xs font-medium opacity-70">buc.</span> : null}
    </span>
  );
}

function ProductRow({
  canModify,
  canSell,
  catalog,
  photo,
  product,
}: {
  canModify: boolean;
  canSell: boolean;
  catalog: CatalogData;
  photo: string | null;
  product: CatalogProduct;
}) {
  // Produsele vechi pot avea doar mașina principală, fără legături suplimentare.
  const compatibilities = buildCompatibilityLines(
    (product.productFitments.length > 0
      ? product.productFitments.map(({ fitment }) => fitment)
      : [product.fitment]
    ).map((fitment) => ({
      id: fitment.id,
      brandName: fitment.carModel.brand.name,
      modelName: fitment.carModel.name,
      yearStart: fitment.yearStart,
      yearEnd: fitment.yearEnd,
      yearOpenEnded: fitment.yearOpenEnded,
    })),
  );
  // TOATE mașinile, fiecare pe rândul ei — un „+1" ascundea gemenii
  // (Sprinter ↔ Crafter) și părea că s-au șters. Cea căutată vine prima.
  // Marca și modelul rămân scrise și după filtrare: cu ele se citește rândul.
  const cars = matchingFirst(compatibilities, catalog.params.q).map((compatibility) => {
    const brand = carBrand(compatibility.title, catalog.brands);
    return { ...compatibility, brand: brand ?? null, title: withBrandLabel(compatibility.title, brand) };
  });

  return (
    <tr className="motion-table-row border-t border-(--c-line-2) hover:bg-(--c-surface-2)">
      {canModify ? (
        <TableCell className="w-10 max-lg:hidden">
          <input
            type="checkbox"
            data-label-id={product.id}
            data-label-code={product.externalCode ?? "—"}
            data-label-alternative-code={product.alternativeCode ?? ""}
            data-label-name={product.description}
            data-label-compatibility={compatibilities
              .map((compatibility) => `${compatibility.title}, ani ${compatibility.years}`)
              .join(" • ")}
            aria-label={`Selectează ${product.description} pentru sticker`}
            className="size-4 cursor-pointer rounded accent-(--c-accent)"
          />
        </TableCell>
      ) : null}
      <TableCell className="whitespace-nowrap max-lg:hidden">
        {/* Codul e cheia piesei: îl afișăm primul și mai vizibil decât denumirea. */}
        {product.externalCode ? (
          <CopyCode code={product.externalCode} className="text-[0.9375rem] font-semibold text-(--c-ink)" />
        ) : (
          <span className="text-(--c-line-strong)">—</span>
        )}
        {product.alternativeCode ? (
          <p className="mt-0.5 text-xs text-(--c-muted-2)">{product.alternativeCode}</p>
        ) : null}
      </TableCell>
      <TableCell className="whitespace-nowrap max-lg:hidden">
        <CarLines lines={cars} part="car" />
      </TableCell>
      {/* Anii în coloana lor, rând la rând cu mașina din stânga. */}
      <TableCell className="whitespace-nowrap max-lg:hidden">
        <CarLines lines={cars} part="years" />
      </TableCell>
      <TableCell className="lg:whitespace-nowrap">
        {/* Pe telefon: codul, cu prețul și stocul pe același rând; dedesubt
            denumirea și mașinile. Un rând în minus = mai multe piese pe ecran. */}
        <div className="mb-0.5 flex items-center justify-between gap-3 lg:hidden">
          {product.externalCode ? (
            <CopyCode code={product.externalCode} className="min-w-0 truncate text-lg font-semibold text-(--c-ink)" />
          ) : (
            <span className="text-sm text-(--c-faint)">fără cod</span>
          )}
          <span className="flex shrink-0 items-center gap-2">
            <span className="text-[0.9375rem] font-semibold tabular-nums text-(--c-ink)">
              {product.salePriceLei != null ? <Lei value={product.salePriceLei} /> : <span className="font-normal text-(--c-faint)">fără preț</span>}
            </span>
            <StockCount stock={product.stock} minStock={product.minStock} unit />
          </span>
        </div>
        {/* Click pe denumire deschide fișa cu stocul și compatibilitățile. */}
        <ProductPreview
          product={toPreview(product, catalog, compatibilities, photo)}
          canModify={canModify}
          canSell={canSell}
          editButton={
            <ProductFormDialog
              brands={catalog.brands}
              models={catalog.models}
              product={toProductFormValue(product)}
              triggerKind="secondary"
              triggerLabel="Editează"
              types={catalog.types}
              warehouses={catalog.warehouses}
            />
          }
        >
          <span className="group flex items-center gap-3 text-sm">
            <PartThumb src={photo} className="size-14 self-start lg:size-9" />
            <span className="min-w-0">
              <span className="block text-(--c-ink) underline-offset-4 group-hover:text-(--c-accent-strong) group-hover:underline max-lg:mb-1">
                {product.description}
                {product.isLocal ? <LocalBadge className="ml-2 align-middle" /> : null}
              </span>
              <span className="block lg:hidden">
                <CarLines lines={cars} compact />
              </span>
            </span>
          </span>
        </ProductPreview>
      </TableCell>
      <TableCell align="center" className="max-lg:hidden">
        <StockCount stock={product.stock} minStock={product.minStock} />
      </TableCell>
      {canModify ? (
        <TableCell align="center" secondary className="whitespace-nowrap tabular-nums text-(--c-muted-2)">
          {product.costLei != null ? <Lei value={product.costLei} /> : <span className="text-(--c-line-strong)">—</span>}
        </TableCell>
      ) : null}
      <TableCell align="center" className="whitespace-nowrap text-[0.9375rem] font-semibold tabular-nums text-(--c-ink) max-lg:hidden">
        {product.salePriceLei != null ? <Lei value={product.salePriceLei} /> : <span className="font-normal text-(--c-line-strong)">—</span>}
      </TableCell>
      {canModify ? (
        <TableCell align="right" className="max-lg:hidden lg:min-w-44">
          <div className="crm-acts flex justify-end gap-1">
            <ProductPhotoButton productId={product.id} photo={photo} />
            <ProductFormDialog
              brands={catalog.brands}
              models={catalog.models}
              product={toProductFormValue(product)}
              triggerKind="row"
              triggerLabel="Editează"
              types={catalog.types}
              warehouses={catalog.warehouses}
            />
            <ProductDeleteButton productId={product.id} label={product.description} />
          </div>
        </TableCell>
      ) : null}
    </tr>
  );
}


/** Suma în față, „lei" estompat: ochiul citește cifra, nu moneda repetată. */
function Lei({ value }: { value: Parameters<typeof formatMoney>[0] }) {
  return (
    <>
      {formatMoney(value)} <span className="text-[0.85em] font-normal text-(--c-faint)">lei</span>
    </>
  );
}

/**
 * Mașina și anii, câte una pe rând, cu logo-ul mărcii în față. Pe desktop
 * mașina și anii stau în coloane separate (`part`); rândurile au aceeași
 * înălțime, deci anii rămân în dreptul mașinii lor.
 */
function CarLines({
  lines,
  compact = false,
  part,
}: {
  lines: { title: string; years: string; brand: string | null }[];
  compact?: boolean;
  part?: "car" | "years";
}) {
  if (lines.length === 0) return <span className="text-(--c-line-strong)">—</span>;
  return (
    <ul className="space-y-1 text-sm">
      {lines.map((line, index) => (
        <li key={`${line.title}:${line.years}:${index}`} className={`flex min-h-5 items-center gap-2 ${compact ? "min-w-0 flex-wrap" : ""}`}>
          {part !== "years" && line.brand ? <BrandLogo name={line.brand} className="size-5" /> : null}
          {part !== "years" && line.title ? <span className={`${compact ? "min-w-0 break-words" : "whitespace-nowrap"} text-(--c-ink-2)`}>{line.title}</span> : null}
          {part !== "car" ? <span className="whitespace-nowrap tabular-nums text-(--c-muted-2)">{line.years}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Mașinile care se potrivesc cu căutarea întâi (caut „crafter" → Crafter sus). */
function matchingFirst<T extends { title: string }>(lines: T[], query: string | undefined) {
  const terms = searchTerms(query ?? "");
  if (terms.length === 0) return lines;
  const matches = (line: T) => terms.some((term) => normalizeText(line.title).includes(term));
  return [...lines.filter(matches), ...lines.filter((line) => !matches(line))];
}

function toProductFormValue(product: CatalogProduct): ProductFormValue {
  return {
    id: product.id,
    externalCode: product.externalCode ?? "",
    alternativeCode: product.alternativeCode ?? "",
    brandId: product.fitment.carModel.brand.id,
    modelId: product.fitment.carModel.id,
    typeId: product.type.id,
    description: product.description,
    descriptionRu: product.descriptionRu ?? "",
    notes: product.notes ?? "",
    notesRu: product.notesRu ?? "",
    yearStart: formatFormValue(product.fitment.yearStart),
    yearEnd: formatFormValue(product.fitment.yearEnd),
    yearOpenEnded: product.fitment.yearOpenEnded,
    // Legăturile suplimentare (fără fitmentul principal, care are câmpurile lui).
    extraFitments: product.productFitments
      .filter(({ fitment }) => fitment.id !== product.fitmentId)
      .map(({ fitment }) => ({
        brandId: fitment.carModel.brand.id,
        modelId: fitment.carModel.id,
        yearStart: formatFormValue(fitment.yearStart),
        yearEnd: formatFormValue(fitment.yearEnd),
        yearOpenEnded: fitment.yearOpenEnded,
      })),
    isLocal: product.isLocal,
    warehouseStocks: product.warehouseStocks.map((stock) => ({
      warehouseId: stock.warehouseId,
      quantity: formatFormValue(stock.quantity),
    })),
    minStock: formatFormValue(product.minStock),
    priceEuro: formatFormValue(product.priceEuro),
    costLei: formatFormValue(product.costLei),
    salePriceLei: formatFormValue(product.salePriceLei),
  };
}

function toPreview(
  product: CatalogProduct,
  catalog: CatalogData,
  compatibilities: ReturnType<typeof buildCompatibilityLines>,
  photo: string | null,
): ProductPreviewValue {
  const stocks = catalog.warehouses.map((warehouse) => ({
    id: warehouse.id,
    name: warehouse.name,
    quantity: product.warehouseStocks.find((stock) => stock.warehouseId === warehouse.id)?.quantity ?? 0,
  }));
  return {
    id: product.id,
    code: product.externalCode,
    alternativeCode: product.alternativeCode,
    description: product.description,
    type: product.type.name,
    compatibilities: compatibilities.map((line) => {
      const brand = carBrand(line.title, catalog.brands);
      return {
        years: line.years,
        title: withBrandLabel(line.title, brand),
        logo: brand ? brandLogoSrc(brand) : null,
        car: brand ? (modelCut(slugify(brand), slugify(line.title.slice(brand.length)))?.src ?? null) : null,
      };
    }),
    stocks,
    total: stocks.reduce((sum, stock) => sum + stock.quantity, 0),
    price: product.salePriceLei != null ? `${formatMoney(product.salePriceLei)} lei` : null,
    notes: product.notes,
    photo,
  };
}
