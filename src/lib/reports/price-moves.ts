type PriceMove = {
  costBefore: number | null;
  costAfter: number | null;
  saleBefore: number | null;
  saleAfter: number | null;
};

/** Profitul pe o bucată, înainte și după schimbare; null dacă lipsește vreun preț. */
export function unitProfit({ costBefore, costAfter, saleBefore, saleAfter }: PriceMove) {
  if (costBefore === null || costAfter === null || saleBefore === null || saleAfter === null) return null;
  // La ban: 640,10 − 342,05 dă în virgulă mobilă 298,05000000000001.
  const lei = (sale: number, cost: number) => Math.round((sale - cost) * 100) / 100;
  return { before: lei(saleBefore, costBefore), after: lei(saleAfter, costAfter) };
}

/** Cu cât la sută s-a mișcat o valoare; null dacă n-a existat înainte. */
export function percentMove(before: number | null, after: number | null) {
  return before && after !== null ? after / before - 1 : null;
}

/** Ce s-a întâmplat cu prețurile într-o perioadă: media mișcărilor și unde a ajuns profitul. */
export function priceMoves(changes: PriceMove[]) {
  const average = (moves: (number | null)[]) => {
    const real = moves.filter((move) => move !== null && move !== 0) as number[];
    return real.length > 0 ? real.reduce((sum, move) => sum + move, 0) / real.length : null;
  };
  const profits = changes.map(unitProfit).filter((profit) => profit !== null);
  return {
    count: changes.length,
    cost: average(changes.map((change) => percentMove(change.costBefore, change.costAfter))),
    sale: average(changes.map((change) => percentMove(change.saleBefore, change.saleAfter))),
    up: profits.filter((profit) => profit.after > profit.before).length,
    same: profits.filter((profit) => profit.after === profit.before).length,
    down: profits.filter((profit) => profit.after < profit.before).length,
  };
}
