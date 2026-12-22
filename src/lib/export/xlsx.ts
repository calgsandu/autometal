import * as XLSX from "xlsx";

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
const FORMULA_PREFIX = /^(?:[=+@\t\r]|-(?![0-9\s]|$))/;

/**
 * Neutralizează Formula/DDE Injection (ex. `=CMD|...`, `=HYPERLINK(...)`) în celulele
 * text înainte de generarea fișierului Excel, păstrând intacte liniuțele „-" / „—"
 * și numerele negative.
 */
export function sanitizeSpreadsheetText(value: string): string {
  const cleaned = value.replace(CONTROL_CHARS, "");
  return FORMULA_PREFIX.test(cleaned) ? `'${cleaned}` : cleaned;
}

function sanitizeWorkbook(workbook: XLSX.WorkBook) {
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    for (const key of Object.keys(sheet)) {
      if (key.startsWith("!")) continue;
      const cell = sheet[key] as XLSX.CellObject | undefined;
      if (cell && cell.t === "s" && typeof cell.v === "string") {
        cell.v = sanitizeSpreadsheetText(cell.v);
      }
    }
  }
}

/** Wrap a SheetJS workbook in a downloadable .xlsx HTTP response. */
export function xlsxResponse(workbook: XLSX.WorkBook, filename: string): Response {
  sanitizeWorkbook(workbook);
  const safeFilename = filename.replace(/["\r\n\\]/g, "_");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeFilename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export { XLSX };
