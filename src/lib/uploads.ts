import "server-only";
import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Item pictures live outside the repo tree by default (./uploads, git-ignored) and are
// served only through the authenticated route at /api/uploads/items/[file].
// The folder is runtime data, not code to trace: see the turbopackIgnore hint from `next build`.
const ROOT = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOADS_DIR ?? path.join(process.cwd(), "uploads"));
const ITEMS_DIR = path.join(ROOT, "items");

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const FILE_NAME = /^[a-z0-9]+-[a-z0-9]+(\.thumb)?\.webp$/i;

/** Saves a resized copy and a square thumbnail; returns the stored file name. */
export async function saveItemImage(itemId: string, buffer: Buffer): Promise<string> {
  await mkdir(ITEMS_DIR, { recursive: true });
  const stamp = Date.now().toString(36);
  const name = `${itemId}-${stamp}.webp`;
  const image = sharp(buffer, { failOn: "error" }).rotate();
  await image.clone().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(ITEMS_DIR, name));
  await image.clone().resize({ width: 240, height: 240, fit: "cover" }).webp({ quality: 78 }).toFile(path.join(ITEMS_DIR, thumbName(name)));
  return name;
}

export function thumbName(name: string): string {
  return name.replace(/\.webp$/, ".thumb.webp");
}

export async function deleteItemImage(name: string | null | undefined): Promise<void> {
  if (!name || !FILE_NAME.test(name)) return;
  for (const f of [name, thumbName(name)]) {
    try {
      await unlink(path.join(ITEMS_DIR, f));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }
}

/** Absolute path for a stored file name, or null if the name is not one we produce. */
export function resolveItemImage(name: string): string | null {
  if (!FILE_NAME.test(name)) return null;
  return path.join(ITEMS_DIR, name);
}

export function imageUrl(name: string | null): string | null {
  return name ? `/api/uploads/items/${name}` : null;
}

export function thumbUrl(name: string | null): string | null {
  return name ? `/api/uploads/items/${thumbName(name)}` : null;
}
