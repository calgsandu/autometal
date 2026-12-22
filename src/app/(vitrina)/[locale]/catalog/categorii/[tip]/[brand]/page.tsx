import { brandMetadata, BrandView } from "../../../[brand]/brand-view";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; tip: string; brand: string }> };

export function generateMetadata({ params }: Props) {
  return brandMetadata(params);
}

/** O categorie la o singură marcă: alegi modelul. */
export default function CategoryBrandPage({ params }: Props) {
  return <BrandView params={params} />;
}
