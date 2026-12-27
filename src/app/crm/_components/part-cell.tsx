import type { ReactNode } from "react";
import { brandLogoSrc } from "@/app/components/brand-logo";
import type { ProductLineInfo } from "@/lib/catalog/product-line-label";
import { vehicleName, type VehicleFitmentInfo } from "@/lib/catalog/vehicle-label";
import type { PhotoOf } from "@/lib/vitrina/photos";
import { PartThumb } from "./ui";

/** „Mercedes-Benz Sprinter 906 2006–2018", o dată pentru fiecare model pe care se potrivește. */
export function vehicleNames(product: { fitment?: VehicleFitmentInfo | null; productFitments?: { fitment: VehicleFitmentInfo }[] | null }) {
  const names = [product.fitment, ...(product.productFitments ?? []).map((entry) => entry.fitment)].flatMap(
    (fitment) => vehicleName(fitment) ?? [],
  );
  return [...new Set(names)];
}

type PartCellProduct = Omit<ProductLineInfo, "type"> & { id?: string; type?: { name: string } | null };

/** Poza unei piese din catalog; fără poză, sigla mărcii pe care se potrivește. */
export function PartPhoto({ product, photoOf, className }: { product: PartCellProduct | null; photoOf: PhotoOf; className?: string }) {
  return (
    <PartThumb
      src={product ? photoOf({ id: product.id, code: product.externalCode }) : null}
      logo={product?.fitment ? brandLogoSrc(product.fitment.carModel.brand.name) : null}
      className={className}
    />
  );
}

/**
 * Piesa dintr-un rând, la fel pe toate paginile: poza, codul, denumirea și mașinile.
 * O piesă adusă de la furnizor nu are fișă, deci vine doar cu `code` și `name`.
 */
export function PartCell({
  product,
  photoOf,
  code = product?.externalCode,
  name = product?.description,
  quantity,
  note,
}: {
  product: PartCellProduct | null;
  photoOf: PhotoOf;
  code?: string | null;
  name?: string | null;
  /** Se scrie doar când nu e una singură. */
  quantity?: number;
  note?: ReactNode;
}) {
  const cars = product ? vehicleNames(product) : [];
  return (
    <div className="flex min-w-0 items-center gap-3">
      <PartPhoto product={product} photoOf={photoOf} />
      <div className="min-w-0 leading-snug">
        <p className="text-pretty">
          {code ? <span className="mr-1.5 font-semibold">{code}</span> : null}
          {name ?? "Piesă externă"}
          {quantity !== undefined && quantity !== 1 ? <span className="whitespace-nowrap font-semibold"> × {quantity}</span> : null}
          {product ? null : (
            <span
              className="ml-1.5 rounded-[0.1875rem] bg-(--c-accent-soft) px-1 text-xs font-semibold text-(--c-accent-strong)"
              title="Piesă de la furnizor, nu face parte din catalogul și stocul propriu"
            >
              extern
            </span>
          )}
        </p>
        {cars.length > 0 || note ? (
          <p className="text-pretty text-xs text-(--c-muted)" title={cars.length > 2 ? cars.join(", ") : undefined}>
            {cars.slice(0, 2).join(", ")}
            {cars.length > 2 ? ` și încă ${cars.length - 2}` : ""}
            {cars.length > 0 && note ? ", " : ""}
            {note}
          </p>
        ) : null}
      </div>
    </div>
  );
}
