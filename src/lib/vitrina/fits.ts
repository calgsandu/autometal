/** Anii în care se potrivește o piesă; null = nu se știu. */
export type YearRange = { from: number | null; to: number | null };

/** Piesa fără ani rămâne mereu în listă: s-ar putea să fie cea căutată. */
export const fits = ({ from, to }: YearRange, year: number | null) =>
  year == null || from == null || (from <= year && (to ?? from) >= year);

/** Câte piese de un tip are un model, pentru aceiași ani: [tipul, câte, din anul, până în anul]. */
export type PartCount = [type: number, count: number, from: number | null, to: number | null];

/** Tot ce trebuie ca să numeri piesele unei mașini fără să mai întrebi serverul. */
export type PartIndex = {
  types: { slug: string; name: string }[];
  brands: { slug: string; name: string; models: { slug: string; name: string; parts: PartCount[] }[] }[];
};

/** Câte piese are un model pentru anul și tipul alese; null = oricare. */
export const countParts = (parts: PartCount[], type: number | null, year: number | null) =>
  parts.reduce(
    (sum, [ofType, count, from, to]) => sum + ((type == null || type === ofType) && fits({ from, to }, year) ? count : 0),
    0,
  );
