/**
 * Feedback la intrarea în CRM, cât timp layoutul așteaptă sesiunea și contoarele
 * ÎNAINTE de a randa ceva; `crm/loading.tsx` acoperă doar paginile din el.
 *
 * Nu-l pune înapoi în `app/loading.tsx`: acolo acoperea și vitrina, iar React ține
 * un schelet deja afișat ~0,3 s, deci pozele apăreau târziu chiar și din cache.
 * În plus, un link vechi ar răspunde „200 OK” în loc de 404.
 */
export function EntrySkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="min-h-[100dvh] bg-(--c-hover)">
      <span className="sr-only">Se încarcă</span>
      <div className="h-14 border-b border-(--c-line) bg-(--c-surface)" />
      <div className="mx-auto grid max-w-6xl gap-3 p-4 lg:p-6">
        <div className="skeleton-pulse h-8 w-48 rounded-md bg-(--c-line-2)" />
        <div className="skeleton-pulse h-64 rounded-xl bg-(--c-line-2)" />
      </div>
    </div>
  );
}
