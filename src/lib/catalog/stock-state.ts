/**
 * Starea unei piese pe raft, cu aceleași valori ca filtrul `stoc` din catalog:
 * „ok" (destul), „mic" (cel mult stocul minim din fișă, implicit 3), „0" (deloc).
 */
export type StockState = "ok" | "mic" | "0";

export function stockState(stock: number | null, minStock: number | null): StockState {
  const value = stock ?? 0;
  if (value <= 0) return "0";
  return value <= (minStock ?? 3) ? "mic" : "ok";
}

/** Câte piese sunt în fiecare stare și câte bucăți au împreună. */
export function countByState(groups: { stock: number | null; minStock: number | null; _count: number }[]) {
  const parts: Record<StockState, number> = { ok: 0, mic: 0, "0": 0 };
  let pieces = 0;
  for (const { stock, minStock, _count } of groups) {
    parts[stockState(stock, minStock)] += _count;
    pieces += Math.max(stock ?? 0, 0) * _count;
  }
  return { parts, pieces, total: parts.ok + parts.mic + parts["0"] };
}
