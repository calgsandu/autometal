import { prisma } from "@/lib/prisma";

export type DaySales = { key: string; count: number; lei: number };

/** Vânzările pe zile (fără retururi), cele mai vechi întâi; zilele fără vânzări lipsesc. */
export async function getDailySales(from: Date, to: Date): Promise<DaySales[]> {
  return prisma.$queryRaw<DaySales[]>`
    SELECT to_char("documentDate", 'YYYY-MM-DD') AS key,
           COUNT(*)::int AS count,
           COALESCE(SUM(COALESCE("totalLei", "totalEuro")), 0)::float8 AS lei
    FROM "StockDocument"
    WHERE type = 'SALE' AND "documentDate" >= ${from} AND "documentDate" < ${to}
    GROUP BY 1
    ORDER BY 1`;
}

/**
 * Cât se vinde într-o zi obișnuită: media zilelor cu vânzări, fără cea de azi, care
 * nu s-a terminat. Din mai puțin de cinci zile nu iese o medie, deci rămâne gol.
 */
export function usualDayLei(days: DaySales[], todayKey: string): number | null {
  const past = days.filter((day) => day.key !== todayKey && day.lei > 0);
  if (past.length < 5) return null;
  return past.reduce((sum, day) => sum + day.lei, 0) / past.length;
}

/**
 * Zilele din șirul de bare: ultimele `count`, până azi. Pentru o zi mai veche, șirul
 * se mută cu ea și lasă după ea încă o săptămână, ca să se poată merge și înainte.
 */
export function stripDays(dayKey: string, todayKey: string, count = 28): string[] {
  const shift = (key: string, days: number) => {
    const date = new Date(`${key}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };
  const end = dayKey > shift(todayKey, -count) ? todayKey : shift(dayKey, 7);
  return Array.from({ length: count }, (_, index) => shift(end, index - count + 1));
}
