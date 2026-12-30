"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";

/**
 * Cât vine pagina următoare, pe `<html>` stă `data-pleaca`, iar sub antet crește o linie
 * (`.v-top` din globals.css): apăsarea se vede imediat, nu abia când a sosit pagina.
 */
export function SoftNav() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useLayoutEffect(() => {
    delete document.documentElement.dataset.pleaca;
  }, [pathname, search]);

  useEffect(() => {
    const leave = (address: string) => {
      const { origin, pathname: path, search: query } = new URL(address);
      if (origin === location.origin && path + query !== location.pathname + location.search) document.documentElement.dataset.pleaca = "";
    };
    const click = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a");
      const elsewhere = event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
      if (link?.href && !link.target && !elsewhere) leave(link.href);
    };
    const submit = (event: SubmitEvent) => leave((event.target as HTMLFormElement).action);
    // Întors cu „înapoi” dintr-o pagină încărcată din nou (altă limbă), semnul ar fi rămas.
    const back = () => delete document.documentElement.dataset.pleaca;

    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    window.addEventListener("pageshow", back);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
      window.removeEventListener("pageshow", back);
    };
  }, []);
  return null;
}
