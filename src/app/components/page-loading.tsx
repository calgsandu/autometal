/**
 * Feedback la navigare, cât timp serverul verifică sesiunea. Nu e `loading.tsx` în
 * rădăcină dinadins: ar trimite „200 OK” înainte să știm dacă pagina există, iar
 * catalogul ar răspunde la fel și pentru piesele șterse, și pentru `/`.
 */
export function PageLoading() {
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
