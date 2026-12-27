/**
 * Un transfer e o pereche de ajustări legate prin `transferGroupId`: minus în depozitul
 * din care pleacă marfa, plus în cel în care ajunge. Pe ecran e un singur drum.
 * Ajustările vechi, fără pereche, rămân drumuri cu un singur capăt.
 */
export function pairTransfers<T extends { id: string; transferGroupId: string | null; lines: { quantity: number }[] }>(
  documents: T[],
) {
  const trips = new Map<string, { key: string; from: T | null; to: T | null }>();
  for (const document of documents) {
    const key = document.transferGroupId ?? document.id;
    const trip = trips.get(key) ?? { key, from: null, to: null };
    trip[document.lines.some((line) => line.quantity < 0) ? "from" : "to"] = document;
    trips.set(key, trip);
  }
  return [...trips.values()];
}
