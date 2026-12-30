"use client";

import Link from "next/link";
import { countParts, type PartIndex } from "@/lib/vitrina/fits";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { modelTypeSuffix } from "@/lib/vitrina/seo";
import { Field } from "./field";

export type Choice = { brand: string; model: string; year: number | null; type: string };

/**
 * Marca, modelul, anul și piesa, una lângă alta, iar butonul numără pe loc ce s-a găsit.
 * Listele arată doar ce avem; anul și piesa se deschid după ce modelul e ales.
 */
export function VehicleFinder({
  locale,
  index,
  choice,
  lit,
  onChange,
}: {
  locale: CatalogLocale;
  index: PartIndex;
  choice: Choice;
  /** Piesa tocmai a fost aleasă de pe mașină: câmpul ei se aprinde o clipă. */
  lit?: string | null;
  onChange: (choice: Choice) => void;
}) {
  const copy = catalogCopy(locale).picker;
  const brand = index.brands.find((entry) => entry.slug === choice.brand) ?? index.brands[0];
  const model = brand.models.find((entry) => entry.slug === choice.model);
  const parts = model?.parts ?? [];

  const starts = parts.flatMap(([, , from]) => (from == null ? [] : [from]));
  const first = Math.min(...starts);
  const last = Math.max(...parts.flatMap(([, , from, to]) => (from == null ? [] : [to ?? from])));
  const years = starts.length > 0 ? Array.from({ length: last - first + 1 }, (_, offset) => last - offset) : [];

  const types = index.types
    .map((type, position) => ({ ...type, position, count: countParts(parts, position, choice.year) }))
    .filter((type) => type.count > 0);
  const type = types.find((entry) => entry.slug === choice.type);

  const page = model ? `/${brand.slug}/${model.slug}` : `/${brand.slug}`;
  const query = choice.year ? `?an=${choice.year}` : "";
  const href = model
    ? `${catalogHref(locale, type ? modelTypeSuffix(page, type.slug) : page)}${query}#piese`
    : catalogHref(locale, page);

  return (
    <div role="group" aria-label={copy.label} className="v-finder v-board">
      <Field
        label={copy.brand}
        value={brand.slug}
        onChange={(slug) => onChange({ brand: slug, model: "", year: null, type: "" })}
      >
        {index.brands.map((entry) => (
          <option key={entry.slug} value={entry.slug}>
            {entry.name}
          </option>
        ))}
      </Field>
      <Field
        label={copy.model}
        value={model?.slug ?? ""}
        onChange={(slug) => onChange({ brand: brand.slug, model: slug, year: null, type: "" })}
      >
        <option value="">{copy.anyModel}</option>
        {brand.models.map((entry) => (
          <option key={entry.slug} value={entry.slug}>
            {entry.name}
          </option>
        ))}
      </Field>
      <Field
        label={copy.year}
        value={String(choice.year ?? "")}
        disabled={years.length === 0}
        onChange={(value) => onChange({ ...choice, year: Number(value) || null })}
      >
        <option value="">{copy.anyYear}</option>
        {years.map((value) => (
          <option key={value}>{value}</option>
        ))}
      </Field>
      <Field
        key={lit ?? ""}
        label={copy.part}
        value={type?.slug ?? ""}
        disabled={!model}
        lit={Boolean(lit)}
        onChange={(slug) => onChange({ ...choice, type: slug })}
      >
        <option value="">{copy.anyPart}</option>
        {types.map((entry) => (
          <option key={entry.slug} value={entry.slug}>
            {entry.name}
          </option>
        ))}
      </Field>
      <Link href={href} className="v-button v-press">
        <span aria-live="polite">
          {model
            ? copy.seeParts(countParts(parts, type?.position ?? null, choice.year))
            : copy.seeModels(brand.models.length)}
        </span>
      </Link>
    </div>
  );
}
