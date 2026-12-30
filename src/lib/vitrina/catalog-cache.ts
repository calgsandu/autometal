import { cache } from "react";
import { unstable_cache } from "next/cache";

/**
 * Citirile vitrinei se țin minte o oră: catalogul se schimbă rar, iar baza de date
 * e pe alt continent față de funcția care randează. Salvările din CRM golesc
 * eticheta imediat (`updateTag(CATALOG_TAG)`). Stocul nu apare în vitrină, deci
 * vânzările nu ating nimic aici.
 */
export const CATALOG_TAG = "catalog-public";

/** Se schimbă odată cu forma datelor: o versiune nouă a site-ului nu citește ce a ținut minte cea veche. */
const SHAPE = "2";

class Missing extends Error {}

/**
 * `load` ținută minte între cereri și, în aceeași cerere, chemată o singură dată.
 * „Nu există” (null) nu se păstrează: altfel fiecare adresă inventată ar ocupa loc.
 * Rezultatul trece prin JSON, deci fără Date, Map sau BigInt.
 */
export function catalogQuery<Args extends unknown[], Result>(
  name: string,
  load: (...args: Args) => Promise<Result>,
) {
  const stored = unstable_cache(
    async (...args: Args) => {
      const result = await load(...args);
      if (result === null) throw new Missing(name);
      return result;
    },
    [CATALOG_TAG, SHAPE, name],
    { tags: [CATALOG_TAG], revalidate: 3600 },
  );
  return cache(async (...args: Args): Promise<Result> => {
    try {
      return (await stored(...args)) as Result;
    } catch (error) {
      if (error instanceof Missing) return null as Result;
      throw error;
    }
  });
}
