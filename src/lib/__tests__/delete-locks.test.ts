import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/** Corpul unei acțiuni, până la următoarea funcție exportată. */
function body(file: string, name: string) {
  const source = readFileSync(path.join(process.cwd(), file), "utf8");
  const start = source.indexOf(`export async function ${name}(`);
  assert.ok(start >= 0, `${name} nu mai există în ${file}`);
  const end = source.indexOf("\nexport ", start + 1);
  return source.slice(start, end < 0 ? undefined : end);
}

// „N-are nimic legat, deci se șterge”: între numărare și ștergere altcineva putea lega o
// încasare sau o vânzare, care pleca odată cu rândul. Întâi blocarea, apoi numărarea și
// ștergerea, toate în aceeași tranzacție.
for (const [file, action, table, model] of [
  ["src/app/admin/actions.ts", "deleteBrandAction", "Brand", "brand"],
  ["src/app/admin/actions.ts", "deleteModelAction", "CarModel", "carModel"],
  ["src/app/admin/actions.ts", "deleteFitmentAction", "VehicleFitment", "vehicleFitment"],
  ["src/app/admin/actions.ts", "deleteWarehouseAction", "Warehouse", "warehouse"],
  ["src/app/partners/actions.ts", "deletePartnerAction", "Partner", "partner"],
  ["src/app/catalog/actions.ts", "deleteProductAction", "Product", "product"],
] as const) {
  const source = body(file, action);
  const lock = source.indexOf(`await lockRow(tx, "${table}"`);
  const count = source.search(/\.count\(/);
  const remove = source.indexOf(`tx.${model}.delete(`);
  assert.ok(lock > 0, `${action}: rândul trebuie blocat`);
  assert.ok(lock < count && count < remove, `${action}: blocare, numărare, ștergere, în ordinea asta`);
  assert.doesNotMatch(source, /prisma\.\w+\.(count|delete|deleteMany)\(/, `${action}: nimic în afara tranzacției`);
}

assert.match(
  body("src/app/external-orders/actions.ts", "deleteExternalOrderAction"),
  /externalOrder\.delete\(\{ where: \{ id, AND: \{ saleDocumentId: null \} \} \}\)/,
  "o comandă livrată între timp are vânzare și nu se mai șterge",
);

console.log("delete locks test passed");
