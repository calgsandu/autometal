import * as ort from "onnxruntime-web/webgpu";

/**
 * Scoate fundalul unei poze chiar în browser: poza nu pleacă la niciun serviciu.
 * Rulează într-un worker ca pagina să rămână vie; e oprit după fiecare poză, altfel
 * modelul ar ține câteva sute de MB ocupați pe telefon.
 */
export type CutoutMessage =
  | { kind: "progress"; percent: number }
  | { kind: "done"; photo: Blob }
  | { kind: "empty" }
  | { kind: "error"; error: string };

const MODEL_URL = "/fundal/isnet-q8.onnx";
const MODEL_BYTES = 46_533_265;
/** Schimbat odată cu modelul: cache-ul vechi nu mai e folosit. */
const MODEL_CACHE = "fundal-isnet-q8";
/** Latura pe care a fost antrenat modelul. */
const SIDE = 1024;

const post = (message: CutoutMessage) => self.postMessage(message);

self.onmessage = async ({ data }: MessageEvent<string>) => {
  try {
    const response = await fetch(data);
    if (!response.ok) throw new Error(`poza: ${response.status}`);
    const [model, bitmap] = await Promise.all([
      loadModel(),
      response.blob().then((blob) => createImageBitmap(blob)),
    ]);
    const photo = await compose(bitmap, await predict(model, bitmap));
    post(photo ? { kind: "done", photo } : { kind: "empty" });
  } catch (error) {
    post({ kind: "error", error: String(error) });
  }
};

/** Modelul se descarcă o singură dată pe dispozitiv. */
async function loadModel() {
  // Fără Cache API (fereastră privată, unele telefoane) se descarcă de fiecare dată.
  const cache = await caches.open(MODEL_CACHE).catch(() => null);
  const cached = await cache?.match(MODEL_URL);
  if (cached) return new Uint8Array(await cached.arrayBuffer());

  const response = await fetch(MODEL_URL);
  // Cu sesiunea expirată vine pagina de autentificare, nu modelul.
  if (!response.ok || response.redirected || !response.body) {
    throw new Error(`modelul: ${response.status}`);
  }
  const model = new Uint8Array(MODEL_BYTES);
  let loaded = 0;
  const reader = response.body.getReader();
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    model.set(chunk.value, loaded);
    loaded += chunk.value.length;
    post({ kind: "progress", percent: Math.floor((loaded / MODEL_BYTES) * 100) });
  }
  if (loaded !== MODEL_BYTES) throw new Error(`modelul: ${loaded} octeți`);
  await cache?.put(MODEL_URL, new Response(model)).catch(() => {});
  return model;
}

/** Cât de sigur e modelul, pentru fiecare pixel, că acolo e piesa (0–1). */
async function predict(model: Uint8Array, bitmap: ImageBitmap) {
  const canvas = new OffscreenCanvas(SIDE, SIDE);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0, SIDE, SIDE);
  const { data } = context.getImageData(0, 0, SIDE, SIDE);
  const pixels = SIDE * SIDE;
  const input = new Float32Array(pixels * 3);
  for (let i = 0; i < pixels; i++) {
    for (let channel = 0; channel < 3; channel++) {
      input[channel * pixels + i] = data[i * 4 + channel] / 255 - 0.5;
    }
  }

  let failure: unknown;
  // Placa video e de câteva ori mai rapidă; unde lipsește sau dă greș, procesorul.
  for (const provider of ["webgpu", "wasm"]) {
    try {
      const session = await ort.InferenceSession.create(model, { executionProviders: [provider] });
      const result = await session.run({
        [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]),
      });
      return (await result[session.outputNames[0]].getData()) as Float32Array;
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

/** Piesa pe alb, tăiată strâns în jurul ei; `null` dacă în poză nu s-a găsit nimic. */
async function compose(bitmap: ImageBitmap, prediction: Float32Array) {
  let low = Infinity;
  let high = -Infinity;
  for (const value of prediction) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }

  const mask = new ImageData(SIDE, SIDE);
  let [left, top, right, bottom] = [SIDE, SIDE, -1, -1];
  for (let i = 0; i < prediction.length; i++) {
    const sure = (prediction[i] - low) / (high - low || 1);
    // Sub 50% e umbră sau fundal, peste 80% e piesă; între ele, marginea fină.
    // Măsurat pe 19 piese: praguri mai mici lasă urme șterse din raftul din spate.
    mask.data[i * 4 + 3] = Math.min(1, Math.max(0, (sure - 0.5) / 0.3)) * 255;
    if (sure > 0.5) {
      const x = i % SIDE;
      const y = Math.floor(i / SIDE);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (high < 0.5 || right < left) return null;

  const maskCanvas = new OffscreenCanvas(SIDE, SIDE);
  maskCanvas.getContext("2d")!.putImageData(mask, 0, 0);

  const scaleX = bitmap.width / SIDE;
  const scaleY = bitmap.height / SIDE;
  const width = (right - left + 1) * scaleX;
  const height = (bottom - top + 1) * scaleY;
  const margin = Math.max(width, height) * 0.04;
  const canvas = new OffscreenCanvas(Math.round(width + margin * 2), Math.round(height + margin * 2));
  const context = canvas.getContext("2d")!;
  const place = [margin - left * scaleX, margin - top * scaleY, bitmap.width, bitmap.height] as const;
  context.imageSmoothingQuality = "high";
  context.drawImage(maskCanvas, ...place);
  context.globalCompositeOperation = "source-in";
  context.drawImage(bitmap, ...place);
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
}
