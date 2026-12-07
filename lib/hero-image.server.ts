import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { HERO_IMAGE_WIDTHS, HERO_MEDIA_PATH, isHeroWidth } from "./hero-image";

const DEFAULT_ROOT = path.join(process.cwd(), "private", "uploads", "media");
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif"]);
const KEY = /^[a-f0-9]{32}$/;
const VARIANT_FILE = /^(\d{3,4})\.webp$/;

export class HeroImageError extends Error {}

/**
 * Stores an uploaded board image as WebP variants and returns its stored path.
 * The upload is decoded in memory and never written to disk, so the original
 * file is not kept. EXIF orientation is applied and metadata, including GPS
 * location, is dropped.
 */
export async function storeHeroImage(
  upload: Buffer,
  root: string = DEFAULT_ROOT,
): Promise<string> {
  const format = await sharp(upload)
    .metadata()
    .then((meta) => meta.format)
    .catch(() => undefined);
  if (!format || !ACCEPTED_FORMATS.has(format)) {
    throw new HeroImageError("Choose a PNG, JPEG, WebP, GIF or AVIF image");
  }

  const key = randomBytes(16).toString("hex");
  const dir = path.join(root, key);
  const oriented = sharp(upload).rotate();

  try {
    await mkdir(dir, { recursive: true });
    for (const width of HERO_IMAGE_WIDTHS) {
      const variant = await oriented
        .clone()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      await writeFile(path.join(dir, `${width}.webp`), variant);
    }
  } catch {
    await rm(dir, { recursive: true, force: true });
    throw new HeroImageError("Could not process that image");
  }

  return `/media/${key}`;
}

export async function removeHeroImage(
  stored: string | null | undefined,
  root: string = DEFAULT_ROOT,
): Promise<void> {
  const match = stored ? HERO_MEDIA_PATH.exec(stored) : null;
  if (!match) return;
  await rm(path.join(root, match[1]), { recursive: true, force: true });
}

export async function readHeroVariant(
  key: string,
  file: string,
  root: string = DEFAULT_ROOT,
): Promise<Buffer | null> {
  const widthMatch = VARIANT_FILE.exec(file);
  if (!KEY.test(key) || !widthMatch) return null;
  const width = Number(widthMatch[1]);
  if (!isHeroWidth(width)) return null;
  try {
    return await readFile(path.join(root, key, `${width}.webp`));
  } catch {
    return null;
  }
}
