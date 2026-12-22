/**
 * Datele firmei pentru documentele oficiale (facturi, registre).
 * Completează IDNO/adresa reale înainte de a folosi documentele fiscal.
 *
 * Codul e public pe GitHub: aici stau doar datele care apar și pe site. Contul bancar
 * și semnatarii vin din `company-bank.ts`, iar telefonul și harta din `store.ts`.
 */
export const COMPANY = {
  name: "AUTOMETAL",
  legalName: "«NADIN AUTO» S.R.L.",
  idno: "1017600020085",
  vatCode: "0612067",
  address: "str. Ginta Latină 15/2, ap. 85, mun. Chișinău",
  phone: "—",
  vatRate: 0.2, // TVA 20% — cota standard în Republica Moldova
  /**
   * Firma e plătitoare de TVA? Dacă NU (false), rândurile de TVA dispar din
   * facturi, registru și UI — confirmă cu contabilul înainte de a schimba.
   */
  vatPayer: true,
} as const;

/**
 * Prețurile sunt cu TVA inclus, deci TVA se extrage din total, nu se adaugă:
 * la cota de 20% asta înseamnă total ÷ 6.
 */
export function vatFromGross(totalGross: number, vatRate: number = COMPANY.vatRate) {
  const tva = Math.round((totalGross * (vatRate / (1 + vatRate))) * 100) / 100;
  return { tva, net: Math.round((totalGross - tva) * 100) / 100 };
}
