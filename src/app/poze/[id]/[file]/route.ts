import { readPhoto } from "@/lib/vitrina/photos";

/** Pozele încărcate din CRM, publice ca cele din `public/produse`. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  const photo = await readPhoto(`${id}/${file}`);
  if (!photo) return new Response(null, { status: 404 });
  return new Response(photo, {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
