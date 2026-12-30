import type { ReactNode } from "react";

/** Întâi piesele cu poză, apoi cele fără poză, pe aceleași coloane; pe telefon, acestea sunt rânduri. */
export function SheetFrame({ shown, plain, wide = true }: { shown: ReactNode[]; plain: ReactNode[]; wide?: boolean }) {
  // Cu o singură poză, celelalte vin lângă ea, nu sub un șir aproape gol.
  const beside = wide && shown.length === 1 && plain.length > 0;
  // Lângă un meniu lateral încap trei pe rând, pe toată lățimea patru.
  const columns = wide && !beside ? "sm:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-3";
  return (
    <div className={`grid gap-5 sm:gap-8 md:gap-10 ${beside ? "lg:grid-cols-4 lg:gap-x-6" : ""}`}>
      {shown.length > 0 ? (
        <ul className={`grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-6 md:gap-y-10 ${columns} ${beside ? "lg:grid-cols-1" : ""}`}>{shown}</ul>
      ) : null}
      {plain.length > 0 ? (
        <ul className={`grid content-start gap-x-3 sm:gap-y-6 md:gap-x-6 md:gap-y-8 ${columns} ${beside ? "lg:col-span-3" : ""}`}>{plain}</ul>
      ) : null}
    </div>
  );
}
