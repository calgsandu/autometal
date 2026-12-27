"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

/**
 * După prima trecere dintr-o pagină în alta, mașinile nu mai intră singure în cadru:
 * le aduce tranziția dintre pagini (`.v-arrive` și `.sosire` din globals.css).
 */
export function SoftNav() {
  const pathname = usePathname();
  const first = useRef(pathname);
  useLayoutEffect(() => {
    if (pathname !== first.current) document.documentElement.dataset.mers = "";
  }, [pathname]);
  return null;
}
