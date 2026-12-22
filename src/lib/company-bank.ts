/**
 * Contul bancar și semnatarii de pe conturile de plată. Stau în variabilele de mediu
 * (Netlify, `.env`), nu în cod: codul e public pe GitHub.
 *
 * Fără ele documentul nu se face deloc: unul fără IBAN ar pleca așa la client.
 */
export function companyBank() {
  return {
    iban: required("COMPANY_IBAN"),
    bankName: required("COMPANY_BANK_NAME"),
    bankCode: required("COMPANY_BANK_CODE"),
    director: required("COMPANY_DIRECTOR"),
    chiefAccountant: required("COMPANY_CHIEF_ACCOUNTANT"),
  };
}

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Lipsește ${name} din setările serverului: contul de plată nu se poate face.`);
  return value;
}
