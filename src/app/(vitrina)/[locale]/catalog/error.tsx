"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { Lost } from "./lost";

/**
 * Eroarea vitrinei are pagina ei, altfel vizitatorul cădea pe boundary-ul
 * rădăcină: text intern, în română, cu un buton spre „/" care duce un
 * cumpărător drept în ecranul de autentificare.
 *
 * Limba se citește din cale, nu din antetul cererii: componenta e client.
 */
export default function CatalogError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const locale = pathname.startsWith("/ru/") || pathname === "/ru" ? "ru" : "ro";
  const copy = catalogCopy(locale);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Lost
      title={copy.error.title}
      message={copy.error.message}
      detail={error.digest ? `${copy.error.code}: ${error.digest}` : null}
      actions={
        <>
          <button className="v-button v-button-white v-press md:text-lg" type="button" onClick={reset}>
            {copy.error.retry}
          </button>
          <Link href={catalogHref(locale)} className="v-button v-button-wall v-press md:text-lg">
            {copy.notFound.home}
          </Link>
        </>
      }
    />
  );
}
