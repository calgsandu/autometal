/** Cât era soldul după fiecare mișcare: de la cel de azi înapoi, deci iese bine și pe o fișă tăiată. */
export function withBalances<T extends { amountLei: number }>(entries: T[], balanceLei: number) {
  let after = balanceLei;
  return entries.map((entry) => {
    const row = { entry, after: Math.round(after * 100) / 100 };
    after -= entry.amountLei;
    return row;
  });
}
