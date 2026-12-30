const DATABASE_MESSAGES: Record<string, string> = {
  P2002: "Există deja o înregistrare cu aceste date.",
  P2003: "Înregistrarea este legată de alte date și nu poate fi modificată.",
  P2020: "O valoare e prea mare. Verifică numerele scrise.",
  P2025: "Înregistrarea nu mai există. Reîncarcă pagina.",
  P2028: "Operațiunea a durat prea mult și nu s-a salvat. Încearcă din nou.",
  P2034: "Altcineva a modificat aceleași date. Încearcă din nou.",
};

/**
 * Ce se arată în formular. `new Error("...")` e scris de noi, pentru om; orice alt
 * tip (Prisma, driver, rețea, TypeError) poate conține interogarea, numele
 * tabelelor sau adresa serverului — acelea rămân în loguri.
 */
export function actionErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.name === "Error" && !("code" in error) && error.message) {
    return error.message;
  }
  console.error("[actiune]", error);
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  return DATABASE_MESSAGES[code] ?? fallback;
}
