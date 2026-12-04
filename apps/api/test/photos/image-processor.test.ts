import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { detectImageType, processImage } from '../../src/photos/image-processor';
import { jpegWithExif, smallPng } from '../support/images';

describe('processImage', () => {
  it('re-encodes to WebP, strips EXIF and caps the longest side at 1600px', async () => {
    const out = await processImage(await jpegWithExif(2400, 1200));
    const meta = await sharp(out).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
    expect(Math.max(meta.width!, meta.height!)).toBe(1600);
  });

  it('does not upscale small images', async () => {
    const meta = await sharp(await processImage(await smallPng())).metadata();
    expect(meta.width).toBe(40);
  });
});

describe('detectImageType', () => {
  it('detects JPEG and PNG from their bytes', async () => {
    expect(await detectImageType(await jpegWithExif(10, 10))).toBe('jpeg');
    expect(await detectImageType(await smallPng())).toBe('png');
  });

  it('returns null for text pretending to be an image', async () => {
    expect(await detectImageType(Buffer.from('hola, soy un jpg'))).toBeNull();
  });
});
