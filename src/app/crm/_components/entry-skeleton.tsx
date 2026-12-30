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
    <div aria-busy="true" aria-live="polite" className="min-h-[100dvh] bg-(--background)">
      <span className="sr-only">Se încarcă</span>
      {/* Aceeași bandă albastră în care apar imediat meniul și titlul: ecranul nu clipește din alb. */}
      <div className="crm-band h-56 px-4 pt-20 lg:px-6">
        <div className="skeleton-pulse h-9 w-48 rounded-[0.25rem] bg-(--c-surface)" />
      </div>
      <div className="p-4 lg:px-6">
        <div className="crm-card skeleton-pulse h-64" />
      </div>
    </div>
  );
}
