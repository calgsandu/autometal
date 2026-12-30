import { readFile } from "node:fs/promises";
import path from "node:path";

export const alt = "Autometal, piese de caroserie";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

/**
 * Cardul care apare când linkul e trimis pe WhatsApp/Facebook/Telegram: scena de pe
 * prima pagină, gata desenată. Sub 300 KB, altfel WhatsApp nu arată poza.
 * Ruta n-are parametri, deci se face la build. `proxy.ts` o lasă publică: crawlerele
 * o cer fără cookie.
 */
export default async function OpengraphImage() {
  const card = await readFile(path.join(process.cwd(), "public", "vitrina", "card.jpg"));
  return new Response(new Uint8Array(card), { headers: { "content-type": contentType } });
}
