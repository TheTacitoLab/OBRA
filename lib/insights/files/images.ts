import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { ImageBuilder } from "../project";
import type { MediaRole } from "../taxonomy";
import type { MediaAsset } from "../types";

/**
 * Pictures stored in the repository beside their article. The build
 * checks each one, then writes the sizes the page needs (WebP) under
 * /insights-media/<hash>/ in the static export: the same responsive
 * widths and 4:3 card crop the CMS image CDN produced, so pages render
 * exactly as before. Output files never carry metadata.
 */

export const MEDIA_BASE = "/insights-media/";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Smallest acceptable source, by role: the hero also feeds the 1200×900 card. */
export const MIN_SIZE: Record<MediaRole, { width: number; height: number }> = {
  hero: { width: 1200, height: 900 },
  inline: { width: 800, height: 400 },
};
const WIDTHS = [480, 768, 1024, 1440, 2048];
const CARD_WIDTHS = [400, 640, 960, 1200];
const FORMATS: Record<string, string[]> = { jpeg: [".jpg", ".jpeg"], png: [".png"], webp: [".webp"] };

export type InspectedImage = {
  file: string;
  hash: string;
  width: number;
  height: number;
  format: string;
  problems: string[];
};

/** Everything the rules need to know about one source file. */
export async function inspectImage(file: string, role: MediaRole): Promise<InspectedImage> {
  const problems: string[] = [];
  const name = path.basename(file);
  const bytes = readFileSync(file);
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  if (statSync(file).size > MAX_IMAGE_BYTES) problems.push(`${name} is ${(statSync(file).size / 1048576).toFixed(1)} MB; the limit is 5 MB. Export it smaller.`);
  let meta: sharp.Metadata;
  try {
    meta = await sharp(bytes).metadata();
  } catch {
    return { file, hash, width: 0, height: 0, format: "unknown", problems: [...problems, `${name} is not a readable image.`] };
  }
  const format = meta.format ?? "unknown";
  if (!FORMATS[format]) problems.push(`${name} is ${format}; use JPEG, PNG or WebP.`);
  else if (!FORMATS[format].includes(path.extname(name).toLowerCase())) problems.push(`${name} is really a ${format.toUpperCase()} file; rename it to ${FORMATS[format][0]}.`);
  if (meta.exif || meta.xmp || meta.iptc) {
    problems.push(`${name} still carries metadata (camera, location or editing data), which would be public. Clean it with: npm run insights -- clean-image <file>`);
  }
  // Orientation lives in EXIF, which is refused above, so width and height are as displayed.
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const min = MIN_SIZE[role];
  if (width < min.width || height < min.height) problems.push(`${name} is ${width}×${height}; a ${role} image needs at least ${min.width}×${min.height}.`);
  return { file, hash, width, height, format, problems };
}

export const assetFor = (image: InspectedImage): MediaAsset => ({
  assetId: `file-${image.hash}`,
  url: `${MEDIA_BASE}${image.hash}/`,
  width: image.width,
  height: image.height,
  mimeType: `image/${image.format}`,
});

const articleWidths = (width: number) => WIDTHS.filter((w) => w < width).concat(Math.min(width, 2400));
const variant = (asset: MediaAsset, w: number) => `${asset.url}${w}.webp`;
const cardVariant = (asset: MediaAsset, w: number) => `${asset.url}card-${w}.webp`;

/** Page and card image URLs for a repository picture (see renderImage). */
export const repositoryImage: ImageBuilder = (asset, { alt, caption }) => {
  const widths = articleWidths(asset.width);
  const largest = widths.filter((w) => w <= 1440).pop() ?? widths[0];
  return {
    src: variant(asset, largest),
    srcSet: widths.map((w) => `${variant(asset, w)} ${w}w`).join(", "),
    width: asset.width,
    height: asset.height,
    alt,
    caption,
    card: {
      src: cardVariant(asset, 960),
      srcSet: CARD_WIDTHS.map((w) => `${cardVariant(asset, w)} ${w}w`).join(", "),
      width: 1200,
      height: 900,
    },
  };
};

/**
 * Writes every size repositoryImage refers to, under <publicDir>/insights-media/<hash>/.
 * Files already there (same hash, same content) are kept.
 */
export async function renderImage(image: InspectedImage, publicDir: string): Promise<number> {
  const dir = path.join(publicDir, MEDIA_BASE.slice(1), image.hash);
  mkdirSync(dir, { recursive: true });
  const source = readFileSync(image.file);
  let written = 0;
  for (const w of articleWidths(image.width)) {
    const out = path.join(dir, `${w}.webp`);
    if (existsSync(out)) continue;
    await sharp(source).resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
    written += 1;
  }
  for (const w of CARD_WIDTHS) {
    const out = path.join(dir, `card-${w}.webp`);
    if (existsSync(out)) continue;
    await sharp(source).resize({ width: w, height: Math.round((w * 3) / 4), fit: "cover", position: "centre" }).webp({ quality: 80 }).toFile(out);
    written += 1;
  }
  return written;
}

/**
 * Rewrites a picture without metadata, turned the way it displays. The
 * session runs this on every supplied image before committing it.
 */
export async function cleanImage(file: string): Promise<{ before: number; after: number }> {
  const source = readFileSync(file);
  const before = source.length;
  const meta = await sharp(source).metadata();
  const pipeline = sharp(source).rotate();
  const output =
    meta.format === "png"
      ? await pipeline.png({ compressionLevel: 9 }).toBuffer()
      : meta.format === "webp"
        ? await pipeline.webp({ quality: 90 }).toBuffer()
        : await pipeline.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  writeFileSync(file, output);
  return { before, after: output.length };
}
