import sharp from 'sharp';

export type ImageType = 'jpeg' | 'png' | 'webp';
const ALLOWED: readonly string[] = ['jpeg', 'png', 'webp'];
const MAX_SIDE = 1600;

/** Detects the real type from the bytes; null when it is not an allowed image. */
export async function detectImageType(input: Buffer): Promise<ImageType | null> {
  try {
    const { format } = await sharp(input).metadata();
    return format && ALLOWED.includes(format) ? (format as ImageType) : null;
  } catch {
    return null;
  }
}

/** Applies EXIF orientation, caps size and re-encodes to WebP. sharp drops metadata by default. */
export function processImage(input: Buffer): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}
