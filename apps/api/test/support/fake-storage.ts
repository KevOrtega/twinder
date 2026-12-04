import type { StorageService } from '../../src/photos/storage.service';

export class FakeStorage implements StorageService {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  async put(key: string, body: Buffer, contentType: string) {
    this.objects.set(key, { body, contentType });
  }

  async get(key: string) {
    const o = this.objects.get(key);
    if (!o) throw new Error(`no object ${key}`);
    return o.body;
  }

  async delete(key: string) {
    this.objects.delete(key);
  }

  async signedUrl(key: string) {
    return `fake://${key}`;
  }
}
