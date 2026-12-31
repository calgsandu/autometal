"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Eraser, ImageIcon, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  removeProductPhotoAction,
  saveProductPhotoAction,
  type CatalogActionState,
} from "@/app/catalog/actions";
import type { CutoutMessage } from "@/app/catalog/cutout.worker";
import { IconLabel, rowDangerIconButtonCls, rowIconButtonCls } from "@/app/components/icon-buttons";

const MAX_SIDE = 1600;

const buttonCls =
  "button-secondary relative inline-flex h-10 items-center gap-2 rounded-md border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover) disabled:cursor-not-allowed disabled:opacity-60";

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
  const run = (
    action: (form: FormData) => Promise<CatalogActionState>,
    photo?: () => Promise<Blob>,
    onSaved?: () => void,
  ) =>
    startTransition(async () => {
      const form = new FormData();
      form.set("productId", productId);
      if (photo) {
        try {
          form.set("photo", await photo(), "poza.jpg");
        } catch {
          toast.error("Fișierul nu se poate deschide ca poză. Alege un JPG, PNG sau WebP.");
          return;
        }
      }
      try {
        const result = await action(form);
        (result.ok ? toast.success : toast.error)(result.message);
        if (result.ok) onSaved?.();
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
          : buttonCls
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
          if (file) run(saveProductPhotoAction, () => shrink(file));
        }}
      />
    </label>
  );
}

type Cutout = { of: string; photo: Blob; url: string };

/** Decuparea rulează într-un worker, oprit când s-a terminat sau fișa s-a închis. */
function useCutout() {
  const [working, setWorking] = useState<string | null>(null);
  const [cutout, setCutout] = useState<Cutout | null>(null);
  const worker = useRef<Worker | null>(null);

  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => () => void (cutout && URL.revokeObjectURL(cutout.url)), [cutout]);

  const start = (photo: string) => {
    const current = new Worker(new URL("./cutout.worker.ts", import.meta.url), { type: "module" });
    worker.current = current;
    const stop = (error?: string) => {
      current.terminate();
      setWorking(null);
      if (error) toast.error(error);
    };
    const failed = (error: unknown) => {
      console.error("[fundal]", error);
      stop("Fundalul nu s-a putut scoate pe dispozitivul ăsta. Încearcă de pe calculator.");
    };
    setWorking("Se scoate fundalul");
    current.onerror = (event) => failed(event.message);
    current.onmessage = ({ data }: MessageEvent<CutoutMessage>) => {
      if (data.kind === "progress") {
        setWorking(data.percent < 100 ? `Se pregătește, ${data.percent}%` : "Se scoate fundalul");
      } else if (data.kind === "done") {
        setCutout({ of: photo, photo: data.photo, url: URL.createObjectURL(data.photo) });
        stop();
      } else if (data.kind === "empty") {
        stop("Nu am găsit piesa în poză. Fotografiaz-o mai de aproape.");
      } else {
        failed(data.error);
      }
    };
    current.postMessage(photo);
  };

  return { working, cutout, start, clear: () => setCutout(null) };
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
  const { working, cutout, start, clear } = useCutout();
  if (!photo && !canModify) return null;
  // Doar pozele încărcate de aici se pot decupa și șterge. Cele livrate cu site-ul se
  // înlocuiesc: multe sunt ale furnizorilor, iar fundalul lor poartă marca și drepturile.
  const uploaded = photo?.startsWith("/poze/") ? photo : null;
  // O poză schimbată între timp face decuparea veche fără rost.
  const preview = cutout && cutout.of === photo ? cutout : null;

  return (
    <section className="crm-card flex flex-wrap items-center gap-4 p-4">
      {photo ? (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-white sm:w-64">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.url} alt={`${label}, fără fundal`} className="absolute inset-0 size-full object-contain" />
          ) : (
            <Image
              src={photo}
              alt={label}
              fill
              sizes="(min-width: 640px) 16rem, 100vw"
              className={`object-contain transition-opacity ${working ? "opacity-40" : ""}`}
            />
          )}
        </div>
      ) : (
        <p className="text-sm text-(--c-muted)">Pe site piesa apare fără poză.</p>
      )}
      {canModify && preview ? (
        <div className="grid gap-2.5">
          <p className="text-sm text-(--c-ink)">Așa va arăta pe site.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="button-primary inline-flex h-10 items-center gap-2 rounded-md bg-(--c-accent) px-3.5 text-sm font-semibold text-white hover:bg-(--c-accent-hover) disabled:opacity-60"
              disabled={pending}
              onClick={() => run(saveProductPhotoAction, async () => preview.photo, clear)}
            >
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
              Păstrează
            </button>
            <button type="button" className={buttonCls} disabled={pending} onClick={clear}>
              <X className="size-4" aria-hidden="true" />
              Renunță
            </button>
          </div>
        </div>
      ) : canModify ? (
        <div className="flex flex-wrap items-center gap-2">
          {working ? null : <ProductPhotoButton productId={productId} photo={photo} kind="secondary" />}
          {uploaded ? (
            <button
              type="button"
              className={buttonCls}
              disabled={pending || working != null}
              onClick={() => start(uploaded)}
            >
              {working ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Eraser className="size-4" aria-hidden="true" />}
              <span aria-live="polite" className="tabular-nums">{working ?? "Scoate fundalul"}</span>
            </button>
          ) : null}
          {uploaded && !working ? (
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
