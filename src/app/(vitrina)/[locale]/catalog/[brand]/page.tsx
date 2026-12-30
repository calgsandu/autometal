import { brandMetadata, BrandView } from "./brand-view";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; brand: string }> };

export function generateMetadata({ params }: Props) {
  return brandMetadata(params);
}

export default function BrandPage({ params }: Props) {
  return <BrandView params={params} />;
}
