import type { ReactNode } from "react";

/** Piesele pe rânduri: întâi cele cu poză, apoi cele fără, care sunt doar text. */
export function SheetFrame({ shown, plain, wide = true }: { shown: ReactNode[]; plain: ReactNode[]; wide?: boolean }) {
  // Lângă un meniu lateral încap trei pe rând, pe toată lățimea patru.
  const columns = wide ? "sm:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-3";
  return (
    <div className="grid gap-8 md:gap-12">
      {shown.length > 0 ? (
        <ul className={`grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-6 md:gap-y-10 ${columns}`}>{shown}</ul>
      ) : null}
      {plain.length > 0 ? <ul className={`grid grid-cols-2 gap-2 md:gap-3 ${columns}`}>{plain}</ul> : null}
    </div>
  );
}
