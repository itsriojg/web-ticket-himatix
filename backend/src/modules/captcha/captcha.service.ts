import { db } from '../../database/knex';
import { sha256, uuid } from '../../utils/ids';
import { ValidationError } from '../../utils/errors';

const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CAPTCHA_TTL_MS = 5 * 60 * 1000;
const CAPTCHA_LENGTH = 5;

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function escapeSvgText(value: string): string {
  return value.replace(/[<>&"']/g, '');
}

function buildCaptchaSvg(answer: string): string {
  const width = 190;
  const height = 64;
  const colors = ['#292438', '#5a3dd8', '#b93737', '#1d73c4', '#0f7a4a'];
  const lines: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const x1 = randomInt(0, width);
    const y1 = randomInt(6, height - 6);
    const x2 = randomInt(0, width);
    const y2 = randomInt(6, height - 6);
    const color = colors[randomInt(0, colors.length - 1)] ?? '#292438';
    lines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-opacity="0.28" stroke-width="${randomInt(1, 2)}" />`,
    );
  }
  const dots: string[] = [];
  for (let i = 0; i < 24; i += 1) {
    const color = colors[randomInt(0, colors.length - 1)] ?? '#292438';
    dots.push(
      `<circle cx="${randomInt(3, width - 3)}" cy="${randomInt(3, height - 3)}" r="${randomInt(1, 2)}" fill="${color}" fill-opacity="0.35" />`,
    );
  }
  const letters = answer
    .split('')
    .map((char, index) => {
      const x = 28 + index * 32 + randomInt(-3, 3);
      const y = 43 + randomInt(-5, 5);
      const rotate = randomInt(-16, 16);
      const color = colors[randomInt(0, colors.length - 1)] ?? '#292438';
      const fontSize = randomInt(32, 38);
      return `<text x="${x}" y="${y}" fill="${color}" font-family="Verdana, Arial, sans-serif" font-weight="800" font-size="${fontSize}" text-anchor="middle" transform="rotate(${rotate} ${x} ${y})">${escapeSvgText(char)}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Kode CAPTCHA"><rect width="${width}" height="${height}" rx="12" fill="#fff8ed"/>${lines.join('')}${dots.join('')}${letters}</svg>`;
}

export interface CreatedCaptcha {
  captchaId: string;
  svg: string;
  answer: string;
  expiresAt: Date;
}

export async function createCaptcha(): Promise<CreatedCaptcha> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CAPTCHA_TTL_MS);
  const answer = Array.from(
    { length: CAPTCHA_LENGTH },
    () => CAPTCHA_CHARS[randomInt(0, CAPTCHA_CHARS.length - 1)] ?? 'A',
  ).join('');
  const id = uuid();

  await db('captcha')
    .where('expired_at', '<', new Date(now.getTime() - 24 * 60 * 60 * 1000))
    .delete();

  await db('captcha').insert({
    id,
    jawaban_hash: sha256(answer.toLowerCase()),
    expired_at: expiresAt,
    used_at: null,
    created_at: now,
  });

  return { captchaId: id, svg: buildCaptchaSvg(answer), answer, expiresAt };
}

export async function verifyCaptcha(captchaId: string, captchaAnswer: string): Promise<void> {
  const result = await db.transaction(async (trx) => {
    const now = new Date();
    const row = await trx('captcha').where({ id: captchaId }).forUpdate().first<{
      id: string;
      jawaban_hash: string;
      expired_at: Date;
      used_at: Date | null;
    }>();

    if (!row || row.used_at || row.expired_at.getTime() <= now.getTime()) {
      return { status: 'invalid' as const };
    }

    // Tandai terpakai sebelum membandingkan agar CAPTCHA salah pun tidak bisa di-brute force.
    await trx('captcha').where({ id: row.id }).update({ used_at: now });
    const match = row.jawaban_hash === sha256(captchaAnswer.trim().toLowerCase());
    return match ? ({ status: 'ok' as const }) : ({ status: 'wrong' as const });
  });

  if (result.status === 'invalid') {
    throw new ValidationError('CAPTCHA sudah kedaluwarsa atau pernah dipakai. Muat ulang CAPTCHA.', [
      { field: 'captchaAnswer', message: 'CAPTCHA tidak valid. Muat ulang CAPTCHA.' },
    ]);
  }
  if (result.status === 'wrong') {
    throw new ValidationError('Jawaban CAPTCHA salah. Silakan coba dengan kode baru.', [
      { field: 'captchaAnswer', message: 'Jawaban CAPTCHA tidak sesuai.' },
    ]);
  }
}

export async function getPublicCaptcha(): Promise<{ captchaId: string; svg: string; expiresAt: string }> {
  const created = await createCaptcha();
  return {
    captchaId: created.captchaId,
    svg: created.svg,
    expiresAt: created.expiresAt.toISOString(),
  };
}
