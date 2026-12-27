import type { ReactNode } from "react";

/** Foaia albă pe care stau piesele: întâi cele cu poză, apoi cele fără, mai scunde. */
export function SheetFrame({ shown, plain }: { shown: ReactNode[]; plain: ReactNode[] }) {
  return (
    <div className="v-sheet">
      {shown.length > 0 ? (
        <ul className="grid grid-flow-dense grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">{shown}</ul>
      ) : null}
      {plain.length > 0 ? (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">{plain}</ul>
      ) : null}
    </div>
  );
}
