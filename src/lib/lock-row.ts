import { Prisma } from "@/generated/prisma/client";

/** Rânduri care, la ștergere, iau cu ele (sau lasă fără nume) ce e legat de ele. */
type Parent = "Brand" | "CarModel" | "VehicleFitment" | "Warehouse" | "Partner" | "Product";

/**
 * Se cheamă înainte de „n-are nimic legat, deci se șterge”. Cât ține tranzacția, nimeni nu mai
 * poate lega ceva de rând: cheia externă îl blochează și ea, deci așteaptă și apoi e respinsă.
 * Fără asta, o încasare trecută între numărare și ștergere pleca odată cu partenerul.
 */
export async function lockRow(tx: Prisma.TransactionClient, table: Parent, id: string) {
  await tx.$queryRaw`SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE id = ${id} FOR UPDATE`;
}
