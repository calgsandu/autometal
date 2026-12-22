"use client";

import { useParams } from "next/navigation";
import { StatusLink, StatusScreen } from "@/app/components/status-screen";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";

/**
 * 404-ul vitrinei: aici ajung linkurile către o piesă/marcă scoasă din catalog,
 * deci textul e în limba vizitatorului, iar antetul public rămâne pe ecran.
 */
export default function CatalogNotFound() {
  // `not-found` nu primește `params`; limba se ia din cale, ca în `error.tsx`.
  const locale = useParams<{ locale: string }>().locale === "ru" ? "ru" : "ro";
  const copy = catalogCopy(locale).notFound;

  return (
    <div className="pt-24">
      <StatusScreen
        title={copy.title}
        message={copy.message}
        actions={
          <>
            <StatusLink href={catalogHref(locale)} label={copy.home} />
            <StatusLink href={catalogHref(locale, "/cauta")} label={copy.search} />
          </>
        }
      />
    </div>
  );
}
