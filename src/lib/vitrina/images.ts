import fs from "node:fs";
import path from "node:path";
import { slugify } from "@/lib/vitrina/slug";

/**
 * Imagini reale per produs: pune fișiere în public/produse/ numite după codul
 * piesei trecut prin slugify (ex. "P11323 1" -> p11323-1.jpg). Suportă
 * webp/jpg/png. Codurile P = Potrykus (poze din catalogul lor PDF 2022/08).
 */
const PRODUCT_DIR = path.join(process.cwd(), "public", "produse");

// ponytail: cache pe proces; după ce adaugi poze noi, restart dev/redeploy
let fileCache: Set<string> | null = null;

function productFiles(): Set<string> {
  if (!fileCache) {
    try {
      fileCache = new Set(fs.readdirSync(PRODUCT_DIR));
    } catch {
      fileCache = new Set();
    }
  }
  return fileCache;
}

/**
 * Poza numită după id-ul produsului (cel din adresa paginii) are prioritate:
 * pentru piese fără cod sau coduri care dau același slug ("P74011-1M" / "P74011 1M").
 */
export function productImage(code: string | null, id?: string): string | null {
  for (const base of [id, slugify(code ?? "")]) {
    if (!base) continue;
    for (const ext of ["webp", "jpg", "png"]) {
      if (productFiles().has(`${base}.${ext}`)) return `/produse/${base}.${ext}`;
    }
  }
  return null;
}

/** Ordinea din liste: întâi piesele cu poză, restul rămân în ordinea lor. */
export function photosFirst<T>(photoOf: (part: T) => string | null) {
  return (a: T, b: T) => Number(!photoOf(a)) - Number(!photoOf(b));
}

/**
 * Poza care reprezintă o categorie. Codurile doar din cifre vin din catalogul
 * Polcar, cu filigran peste piesă: bune la piesa lor, nu și ca reper.
 */
export function coverPhoto<T extends { code: string | null }>(parts: T[], photoOf: (part: T) => string | null) {
  const cover = parts.find((part) => /^[a-z]/i.test(part.code ?? "") && photoOf(part));
  return cover ? photoOf(cover) : null;
}

/** O poză încărcată: `<id produs>/<moment>.jpg`, nimic altceva. */
export function isPhotoKey(key: string) {
  return /^[\w-]+\/[a-z0-9]+\.jpg$/.test(key);
}

/** Cheile `<id produs>/<moment>.jpg` → cea mai nouă poză a fiecărui produs. */
export function latestPhotos(keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.toSorted().map((key) => [key.split("/")[0], key]));
}

// ponytail: cache brand-logo filenames per process like product files
let logoCache: Set<string> | null = null;
const LOGO_DIR = path.join(process.cwd(), "public", "branduri");

/** Logo real al mărcii (public/branduri/<slug>.png), null dacă lipsește. */
export function brandLogo(brandSlug: string): string | null {
  if (!logoCache) {
    try {
      logoCache = new Set(fs.readdirSync(LOGO_DIR));
    } catch {
      logoCache = new Set();
    }
  }
  return logoCache.has(`${brandSlug}.png`) ? `/branduri/${brandSlug}.png` : null;
}

// ponytail: cache model-image filenames per process
let modelCache: Set<string> | null = null;
const MODEL_DIR = path.join(process.cwd(), "public", "modele");

/** Poză reală a modelului (public/modele/<brand>__<model>.jpg), null dacă lipsește. */
export function modelImage(brandSlug: string, modelSlug: string): string | null {
  if (!modelCache) {
    try {
      modelCache = new Set(fs.readdirSync(MODEL_DIR));
    } catch {
      modelCache = new Set();
    }
  }
  const name = `${brandSlug}__${modelSlug}.jpg`;
  return modelCache.has(name) ? `/modele/${name}` : null;
}
