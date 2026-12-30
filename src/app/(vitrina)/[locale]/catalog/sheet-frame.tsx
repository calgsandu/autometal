import type { ReactNode } from "react";

/** Întâi piesele cu poză, pe coloane; apoi cele fără poză, ca rânduri de registru. */
export function SheetFrame({ shown, plain, wide = true }: { shown: ReactNode[]; plain: ReactNode[]; wide?: boolean }) {
  // Lângă un meniu lateral încap trei pe rând, pe toată lățimea patru.
  const columns = wide ? "sm:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-3";
  return (
    <div className="grid gap-8 md:gap-12">
      {shown.length > 0 ? (
        <ul className={`grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-6 md:gap-y-10 ${columns}`}>{shown}</ul>
      ) : null}
      {plain.length > 0 ? <ul className="grid max-w-[63rem] gap-y-4 md:gap-y-3">{plain}</ul> : null}
    </div>
  );
}
