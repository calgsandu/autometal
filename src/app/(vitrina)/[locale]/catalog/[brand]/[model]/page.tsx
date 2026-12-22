import { catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { modelMetadata, ModelView } from "./model-view";
import { OldTypeLink } from "./old-type-link";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; brand: string; model: string }> };

export function generateMetadata({ params }: Props) {
  return modelMetadata(params);
}

export default async function ModelPage({ params }: Props) {
  const [{ brand, model }, locale] = await Promise.all([params, localeOf(params)]);
  return (
    <>
      <OldTypeLink base={catalogHref(locale, `/${brand}/${model}`)} />
      <ModelView params={params} />
    </>
  );
}
