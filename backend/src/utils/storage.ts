import fs from 'node:fs';
import path from 'node:path';
import { uuid } from './ids';

export const STORAGE_ROOT = path.resolve(__dirname, '../../storage');
export const BUKTI_DIR = path.join(STORAGE_ROOT, 'bukti');
export const QRIS_DIR = path.join(STORAGE_ROOT, 'qris');

export function ensureStorageDirs(): void {
  fs.mkdirSync(BUKTI_DIR, { recursive: true });
  fs.mkdirSync(QRIS_DIR, { recursive: true });
}

export type ImageExtension = 'jpg' | 'png';

export interface ImageKind {
  ext: ImageExtension;
  mime: 'image/jpeg' | 'image/png';
}

export function detectImage(buffer: Buffer): ImageKind | null {
  if (buffer.length < 8) {
    return null;
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngSignature.every((byte, index) => buffer[index] === byte)) {
    return { ext: 'png', mime: 'image/png' };
  }
  return null;
}

export function saveImage(dir: string, buffer: Buffer, kind: ImageKind): string {
  ensureStorageDirs();
  const filename = `${uuid()}.${kind.ext}`;
  fs.writeFileSync(path.join(dir, filename), buffer, { mode: 0o640 });
  return filename;
}

export function removeFileSafe(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Abaikan kegagalan pembersihan file lama.
  }
}

export function resolveStoredFile(dir: string, filename: string): string | null {
  const base = path.basename(filename);
  if (!base || base !== filename) {
    return null;
  }
  const resolved = path.join(dir, base);
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}

export function mimeFromFilename(filename: string): string {
  return filename.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
}
