"use client";

import Image from "next/image";
import { useTransition } from "react";
import { ImageIcon, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  removeProductPhotoAction,
  saveProductPhotoAction,
  type CatalogActionState,
} from "@/app/catalog/actions";
import { IconLabel, rowDangerIconButtonCls, rowIconButtonCls } from "@/app/components/icon-buttons";

const MAX_SIDE = 1600;

/**
 * Micșorează poza în browser, înainte de trimitere: una de telefon are 5–12 MB,
 * iar serverul primește cel mult 4. Redesenarea scoate și locația GPS din fișier.
 */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG n-are transparență: o piesă decupată ar ieși pe negru.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/jpeg", 0.85),
  );
}

function usePhotoAction(productId: string) {
  const [pending, startTransition] = useTransition();
  const run = (action: (form: FormData) => Promise<CatalogActionState>, file?: File) =>
    startTransition(async () => {
      const form = new FormData();
      form.set("productId", productId);
      if (file) {
        try {
          form.set("photo", await shrink(file), "poza.jpg");
        } catch {
          toast.error("Fișierul nu se poate deschide ca poză. Alege un JPG, PNG sau WebP.");
          return;
        }
      }
      try {
        const result = await action(form);
        (result.ok ? toast.success : toast.error)(result.message);
      } catch {
        toast.error("Nu s-a putut trimite. Verifică internetul și încearcă din nou.");
      }
    });
  return { pending, run };
}

/** Butonul „Adaugă poză” / „Schimbă poza”: pe rând doar iconița, în fișă cu text. */
export function ProductPhotoButton({
  productId,
  photo,
  kind = "row",
}: {
  productId: string;
  photo: string | null;
  kind?: "row" | "secondary";
}) {
  const { pending, run } = usePhotoAction(productId);
  const label = pending ? "Se încarcă poza" : photo ? "Schimbă poza" : "Adaugă poză";
  const Icon = pending ? Loader2 : photo ? ImageIcon : ImagePlus;

  return (
    <label
      title={label}
      className={`${
        kind === "row"
          ? // Pe listă se vede dintr-o privire care piese n-au poză.
            `${rowIconButtonCls} ${photo ? "" : "!border-(--c-accent) !bg-(--c-accent-soft) !text-(--c-accent)"}`
          : "button-secondary relative inline-flex h-10 items-center gap-2 rounded-md border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover)"
      } focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--c-accent) ${
        pending ? "pointer-events-none opacity-60" : "cursor-pointer"
      }`}
    >
      <Icon className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
      {kind === "row" ? <IconLabel>{label}</IconLabel> : <span aria-live="polite">{label}</span>}
      <input
        type="file"
        // Listă, nu `image/*`: așa iPhone-ul trimite pozele HEIC ca JPEG.
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={pending}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Golit, ca aceeași poză să poată fi aleasă din nou după o eroare.
          event.target.value = "";
          if (file) run(saveProductPhotoAction, file);
        }}
      />
    </label>
  );
}

/** Poza din fișa produsului, cu butoanele ei. */
export function ProductPhoto({
  productId,
  photo,
  label,
  canModify,
}: {
  productId: string;
  photo: string | null;
  label: string;
  canModify: boolean;
}) {
  const { pending, run } = usePhotoAction(productId);
  if (!photo && !canModify) return null;
  // Doar pozele încărcate de aici se pot șterge; cele livrate cu site-ul se înlocuiesc.
  const uploaded = photo?.startsWith("/poze/");

  return (
    <section className="crm-card flex flex-wrap items-center gap-4 p-4">
      {photo ? (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-white sm:w-64">
          <Image src={photo} alt={label} fill sizes="(min-width: 640px) 16rem, 100vw" className="object-contain" />
        </div>
      ) : (
        <p className="text-sm text-(--c-muted)">Pe site piesa apare fără poză.</p>
      )}
      {canModify ? (
        <div className="flex items-center gap-2">
          <ProductPhotoButton productId={productId} photo={photo} kind="secondary" />
          {uploaded ? (
            <button
              type="button"
              title="Șterge poza"
              className={`${rowDangerIconButtonCls} !size-10`}
              disabled={pending}
              onClick={() => {
                if (window.confirm(`Ștergi poza produsului „${label}”?`)) run(removeProductPhotoAction);
              }}
            >
              <Trash2 aria-hidden="true" />
              <IconLabel>Șterge poza</IconLabel>
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
