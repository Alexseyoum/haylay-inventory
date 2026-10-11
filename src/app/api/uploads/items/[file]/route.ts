import { readFile } from "node:fs/promises";
import { getCurrentUser } from "@/lib/session";
import { resolveItemImage } from "@/lib/uploads";

/** Serves an uploaded item picture to signed-in users only. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { file } = await params;
  const absolute = resolveItemImage(file);
  if (!absolute) return new Response("Not found", { status: 404 });

  try {
    const data = await readFile(absolute);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
