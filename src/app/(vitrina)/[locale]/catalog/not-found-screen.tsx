"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { Lost } from "./lost";

/**
 * 404-ul vitrinei: aici ajung linkurile către o piesă/marcă scoasă din catalog,
 * deci textul e în limba vizitatorului, iar antetul public rămâne pe ecran.
 */
export function NotFoundScreen() {
  // `not-found` nu primește `params`; limba se ia din cale, ca în `error.tsx`.
  const locale = useParams<{ locale: string }>().locale === "ru" ? "ru" : "ro";
  const copy = catalogCopy(locale).notFound;

  return (
    <Lost
      title={copy.title}
      message={copy.message}
      actions={
        <>
          <Link href={catalogHref(locale, "/cauta")} className="v-button v-button-white v-press md:text-lg">
            {copy.search}
          </Link>
          <Link href={catalogHref(locale)} className="v-button v-button-wall v-press md:text-lg">
            {copy.home}
          </Link>
        </>
      }
    />
  );
}
