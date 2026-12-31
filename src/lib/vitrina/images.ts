import fs from "node:fs";
import path from "node:path";
import { FACES_LEFT } from "@/lib/vitrina/faces";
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

/**
 * Cât de bună e poza unei piese: 0 = se poate arăta mare, 1 = mică, 2 = lipsește.
 * Fișierele cu cod numeric vin de la Polcar și au 200 px, cu numele lor peste piesă.
 */
export function photoRank(photo: string | null) {
  if (!photo) return 2;
  return /^\/produse\/\d/.test(photo) ? 1 : 0;
}

/** Ordinea din liste: pozele mari, apoi cele mici, apoi piesele fără poză. */
export function photosFirst<T>(photoOf: (part: T) => string | null) {
  return (a: T, b: T) => photoRank(photoOf(a)) - photoRank(photoOf(b));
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
const LOGO_DIR = path.join(process.cwd(), "public", "vitrina", "sigle");

/** Logo real al mărcii (public/vitrina/sigle, făcut de scripts/sigle-egale.py), null dacă lipsește. */
export function brandLogo(brandSlug: string): string | null {
  if (!logoCache) {
    try {
      logoCache = new Set(fs.readdirSync(LOGO_DIR));
    } catch {
      logoCache = new Set();
    }
  }
  return logoCache.has(`${brandSlug}.webp`) ? `/vitrina/sigle/${brandSlug}.webp` : null;
}

// ponytail: cache model-image filenames per process
let modelCache: Set<string> | null = null;
const MODEL_DIR = path.join(process.cwd(), "public", "modele");
let cutCache: Set<string> | null = null;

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

export type CarCut = {
  src: string;
  /** Încotro privește botul: -1 spre stânga, 1 spre dreapta. Într-acolo se și mișcă. */
  face: -1 | 1;
};

const cuts = () => {
  if (!cutCache) {
    try {
      cutCache = new Set(fs.readdirSync(path.join(MODEL_DIR, "decupate")));
    } catch {
      cutCache = new Set();
    }
  }
  return cutCache;
};

/**
 * Aceeași mașină decupată, cu umbra ei de pe podea (public/modele/decupate), ca să
 * poată sta în studioul albastru sau direct pe pagină. Un model nou, fără decupaj,
 * își arată poza întreagă.
 */
export function modelCut(brandSlug: string, modelSlug: string): CarCut | null {
  const name = `${brandSlug}__${modelSlug}`;
  if (!cuts().has(`${name}.webp`)) return null;
  return { src: `/modele/decupate/${name}.webp`, face: FACES_LEFT.has(name) ? -1 : 1 };
}

/** O mașină a mărcii, oricare: pentru mărcile fără emblemă și fără ani în catalog. */
export function brandCut(brandSlug: string): CarCut | null {
  const file = [...cuts()].toSorted().find((name) => name.startsWith(`${brandSlug}__`));
  return file ? modelCut(brandSlug, file.slice(brandSlug.length + 2, -".webp".length)) : null;
}
