import Image from "next/image";
import Link from "next/link";
import { brandLogo } from "@/lib/vitrina/images";

/** Mărcile cu sigla lor: pe prima pagină, la căutare și în fiecare categorie. */
export function BrandGrid({ brands }: { brands: { name: string; slug: string; href: string }[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2 md:grid-cols-5 md:gap-3 lg:grid-cols-6">
      {brands.map((brand) => {
        const logo = brandLogo(brand.slug);
        return (
          <li key={brand.slug}>
            <Link
              href={brand.href}
              className={`flex h-full flex-col items-center gap-1.5 rounded-lg bg-white px-1 pb-2.5 pt-3 text-center text-sm font-semibold leading-tight transition-[background-color,color] hover:bg-(--c-accent) hover:text-white md:gap-3 md:px-3 md:pb-4 md:text-[1.0625rem] ${
                logo ? "justify-end md:pt-6" : "justify-center md:pt-4"
              }`}
            >
              {logo ? (
                <span className="grid h-10 w-full place-items-center rounded-md bg-white md:h-14">
                  <Image src={logo} alt="" width={112} height={56} className="h-9 w-full object-contain md:h-12" />
                </span>
              ) : null}
              {brand.name}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
