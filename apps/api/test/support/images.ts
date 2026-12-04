import sharp from 'sharp';

/** A JPEG with EXIF including GPS-like data, to prove it gets stripped. */
export function jpegWithExif(width = 2400, height = 1200): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#29B6F6' } })
    .withExif({ IFD0: { Copyright: 'secret', ImageDescription: 'Lat -34.6037 Lng -58.3816' } })
    .jpeg()
    .toBuffer();
}

export function smallPng(): Promise<Buffer> {
  return sharp({ create: { width: 40, height: 40, channels: 4, background: '#FF3D8B' } }).png().toBuffer();
}
