import { modelMetadata, ModelView } from "../model-view";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; brand: string; model: string; tip: string }> };

export function generateMetadata({ params }: Props) {
  return modelMetadata(params);
}

/** Piesele unei categorii pentru un model: „Praguri Volkswagen Golf 4”. */
export default function ModelTypePage({ params }: Props) {
  return <ModelView params={params} />;
}
