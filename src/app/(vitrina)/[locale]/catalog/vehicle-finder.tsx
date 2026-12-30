"use client";

import Link from "next/link";
import { countParts, type PartIndex } from "@/lib/vitrina/fits";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { modelTypeSuffix } from "@/lib/vitrina/seo";
import { Blank } from "./blank";

export type Choice = { brand: string; model: string; year: number | null; type: string };

/**
 * „Mașina mea e … din …. Îmi trebuie …”: ce ar spune clientul la tejghea. Fiecare cuvânt
 * colorat e o listă, iar butonul numără pe loc piesele găsite. Listele arată doar ce avem.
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
  /** Piesa tocmai a fost aleasă de pe mașină: cuvântul ei se aprinde o clipă. */
  lit?: string | null;
  onChange: (choice: Choice) => void;
}) {
  const copy = catalogCopy(locale);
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
  const word = (name: string) => name.toLocaleLowerCase(locale);

  const page = model ? `/${brand.slug}/${model.slug}` : `/${brand.slug}`;
  const query = choice.year ? `?an=${choice.year}` : "";
  const href = model
    ? `${catalogHref(locale, type ? modelTypeSuffix(page, type.slug) : page)}${query}#piese`
    : catalogHref(locale, page);

  return (
    <div className="flex flex-col gap-x-12 gap-y-5 lg:flex-row lg:items-center lg:justify-between">
      <p className="v-say">
        {copy.say.mine}{" "}
        <Blank
          label={copy.picker.chooseBrand}
          text={brand.name}
          empty={false}
          value={brand.slug}
          onChange={(slug) => onChange({ brand: slug, model: "", year: null, type: "" })}
        >
          {index.brands.map((entry) => (
            <option key={entry.slug} value={entry.slug}>
              {entry.name}
            </option>
          ))}
        </Blank>{" "}
        <Blank
          label={copy.picker.chooseModel}
          text={model?.name ?? copy.say.model}
          empty={!model}
          value={model?.slug ?? ""}
          after={years.length > 0 ? copy.say.comma : "."}
          onChange={(slug) => onChange({ ...choice, brand: brand.slug, model: slug, year: null, type: "" })}
        >
          <option value="">{copy.say.anyModel}</option>
          {brand.models.map((entry) => (
            <option key={entry.slug} value={entry.slug}>
              {entry.name}
            </option>
          ))}
        </Blank>
        {years.length > 0 ? (
          <>
            {" "}
            {copy.say.from}{" "}
            <Blank
              label={copy.story.yearLabel}
              text={choice.year ? String(choice.year) : copy.say.year}
              empty={!choice.year}
              value={String(choice.year ?? "")}
              after="."
              onChange={(value) => onChange({ ...choice, year: Number(value) || null })}
            >
              <option value="">{copy.say.anyYear}</option>
              {years.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Blank>
          </>
        ) : null}
        {model ? (
          <>
            <br className="max-sm:hidden" />{" "}
            {copy.say.need}{" "}
            <Blank
              key={lit ?? ""}
              label={copy.model.categories}
              text={type ? word(type.name) : copy.say.part}
              empty={!type}
              lit={Boolean(lit)}
              value={type?.slug ?? ""}
              after="."
              onChange={(slug) => onChange({ ...choice, type: slug })}
            >
              <option value="">{copy.say.anyPart}</option>
              {types.map((entry) => (
                <option key={entry.slug} value={entry.slug}>
                  {entry.name} ({entry.count})
                </option>
              ))}
            </Blank>
          </>
        ) : null}
      </p>
      <Link href={href} className="v-button v-press shrink-0 text-lg lg:min-h-16 lg:px-8 lg:text-xl">
        <span aria-live="polite">
          {model
            ? copy.say.seeParts(countParts(parts, type?.position ?? null, choice.year))
            : copy.say.seeModels(brand.models.length)}
        </span>
      </Link>
    </div>
  );
}
