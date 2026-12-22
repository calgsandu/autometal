import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getStore } from "@netlify/blobs";
import { isPhotoKey, latestPhotos, productImage } from "@/lib/vitrina/images";

/**
 * Pozele încărcate din CRM. Stau în Netlify Blobs, nu în `public`, ca să apară pe
 * site fără republicare. Fiecare încărcare primește o cheie nouă
 * (`<id produs>/<moment>.jpg`), deci adresa unei poze nu-și schimbă niciodată
 * conținutul și poate fi ținută în cache oricât.
 */
export const PHOTOS_TAG = "poze-produse";

const store = () =>
  getStore({
    name: "poze-produse",
    consistency: "strong",
    // Cu `signal`, Next nu mai dublează răspunsul ca să-l refolosească. Dublat, un
    // 404 ținea cererea agățată: biblioteca Blobs anulează corpul și așteaptă la nesfârșit.
    fetch: (input, init) =>
      fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) }),
  });

const listPhotos = unstable_cache(
  async () => latestPhotos((await store().list()).blobs.map(({ key }) => key)),
  [PHOTOS_TAG],
  { tags: [PHOTOS_TAG], revalidate: 3600 },
);

/**
 * Paginile vitrinei se țin gata făcute până la o oră. Una făcută cât lista pozelor
 * era căzută nu are voie să stea atât: citirea asta îi scurtează viața la un minut.
 */
const retrySoon = unstable_cache(async () => true, ["poze-reincearca"], { revalidate: 60 });

export type PhotoOf = (part: { id?: string; code: string | null }) => string | null;

/** Poza unui produs: întâi cea încărcată din CRM, apoi fișierul din `public/produse`. */
export const getPhotoOf = cache(async (): Promise<PhotoOf> => {
  let uploaded: Record<string, string> = {};
  try {
    uploaded = await listPhotos();
  } catch (error) {
    // Fără stocare (pe calculator) sau cu ea căzută, catalogul rămâne pe fișiere.
    if (!isLocal(error)) {
      console.error("[poze] lista nu s-a putut citi:", error);
      await retrySoon();
    }
  }
  return ({ id, code }) =>
    id && Object.hasOwn(uploaded, id) ? `/poze/${uploaded[id]}` : productImage(code, id);
});

export async function readPhoto(key: string): Promise<ArrayBuffer | null> {
  // Adresa e publică: un `../` ar ieși din dosarul pozelor, spre altă stocare a site-ului.
  if (!isPhotoKey(key)) return null;
  return store().get(key, { type: "arrayBuffer" });
}

export async function savePhoto(productId: string, photo: Blob) {
  const key = `${productId}/${Date.now().toString(36)}.jpg`;
  try {
    await store().set(key, photo);
  } catch (error) {
    throw storageError("Poza nu s-a putut salva.", error);
  }
  // Poza nouă e deja cea afișată; o versiune veche rămasă doar ocupă loc.
  await removeVersions(productId, key).catch((error) =>
    console.error("[poze] versiunea veche a rămas:", error),
  );
}

export async function removePhoto(productId: string) {
  try {
    await removeVersions(productId);
  } catch (error) {
    throw storageError("Poza nu s-a putut șterge.", error);
  }
}

async function removeVersions(productId: string, keep?: string) {
  const { blobs } = await store().list({ prefix: `${productId}/` });
  await Promise.all(
    blobs.filter(({ key }) => key !== keep).map(({ key }) => store().delete(key)),
  );
}

function isLocal(error: unknown) {
  return error instanceof Error && error.name === "MissingBlobsEnvironmentError";
}

function storageError(message: string, error: unknown) {
  if (isLocal(error)) return new Error("Pozele se pot schimba doar pe site-ul publicat.");
  console.error("[poze]", message, error);
  return new Error(`${message} Încearcă din nou.`);
}
