import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

export function uuid(): string {
  return randomUUID();
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(length = 8): string {
  const bytes = randomBytes(length);
  let code = '';
  for (let index = 0; index < length; index += 1) {
    code += codeAlphabet[(bytes[index] ?? 0) % codeAlphabet.length];
  }
  return code;
}

export function generateOrderCode(): string {
  return `EXP-${randomCode(6)}`;
}

export function generateTicketCode(): string {
  // String acak panjang dan tidak berurutan; dipakai sebagai isi QR.
  return randomBytes(24).toString('base64url');
}
