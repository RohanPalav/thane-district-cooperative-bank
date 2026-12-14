import { randomInt, randomUUID } from "node:crypto";
import { hmac, safeEqual } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";

const TTL_MS = 3 * 60_000;
export const CAPTCHA_LENGTH = 6;

// Each digit is drawn as a smooth line in a 12 x 18 box, so the image holds no readable text.
const glyphs = [
  "M6 0C2 0 0.3 3.5 0.3 9C0.3 14.5 2 18 6 18C10 18 11.7 14.5 11.7 9C11.7 3.5 10 0 6 0Z",
  "M2.5 4L7 0.3L7 18",
  "M1 4.5C1.5 1.5 3.5 0 6.2 0C9 0 11 1.8 11 4.6C11 7.5 9 9.5 6 12L0.8 18L11.8 18",
  "M1.2 2.5C2.5 0.8 4 0 6 0C9 0 11 1.6 11 4.3C11 7 8.8 8.6 5 8.6C9 8.6 11.5 10.3 11.5 13.3C11.5 16.3 9 18 5.8 18C3.5 18 1.7 17 0.8 15.3",
  "M9 18L9 0.3L0.4 12.5L12 12.5",
  "M10.8 0L2 0L1.3 8.4C2.6 7.2 4 6.7 6 6.7C9.5 6.7 11.6 8.9 11.6 12.2C11.6 15.7 9.3 18 5.8 18C3.6 18 1.8 17.2 0.7 15.6",
  "M10.2 1.3C9 0.4 8 0 6.5 0C2.5 0 0.5 4 0.5 10C0.5 15 2.6 18 6.2 18C9.4 18 11.5 15.6 11.5 12.4C11.5 9.2 9.4 7 6.4 7C3.5 7 1.2 8.8 0.7 11.5",
  "M0.3 0.2L11.7 0.2L4.5 18",
  "M6 8.4C3.2 8.4 1.3 6.7 1.3 4.2C1.3 1.7 3.2 0 6 0C8.8 0 10.7 1.7 10.7 4.2C10.7 6.7 8.8 8.4 6 8.4C2.8 8.4 0.6 10.3 0.6 13.2C0.6 16.1 2.8 18 6 18C9.2 18 11.4 16.1 11.4 13.2C11.4 10.3 9.2 8.4 6 8.4Z",
  "M11.3 6.5C10.8 9.2 8.5 11 5.6 11C2.6 11 0.5 8.8 0.5 5.6C0.5 2.4 2.6 0 5.8 0C9.4 0 11.5 3 11.5 8C11.5 14 9.4 18 5.5 18C4.2 18 3 17.6 2 16.8",
];

const jitter = (n: number) => randomInt(-n * 100, n * 100 + 1) / 100;
/** Moves every point a little, so the same digit never has the same outline twice. */
const distort = (path: string) => path.replace(/\d+(\.\d+)?/g, (v) => (Number(v) + jitter(0.3)).toFixed(2));

export function renderCaptcha(answer: string) {
  const strokes = answer.split("").map((ch, i) => {
    const x = 17 + i * 29 + jitter(3);
    const y = 15 + jitter(4);
    return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${jitter(11).toFixed(1)} 8 12) skewX(${jitter(7).toFixed(1)}) scale(1.35)" d="${distort(glyphs[Number(ch)])}"/>`;
  });
  const lines = Array.from({ length: 4 }, () => `<path d="M${randomInt(8, 60)} ${randomInt(8, 48)}L${randomInt(130, 192)} ${randomInt(8, 48)}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="56" viewBox="0 0 200 56"><rect width="200" height="56" rx="6" fill="#eef2f7"/><g fill="none" stroke="#9db9c4" stroke-width="1">${lines.join("")}</g><g fill="none" stroke="#173e70" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${strokes.join("")}</g></svg>`;
}

export async function createCaptcha() {
  const answer = String(randomInt(0, 10 ** CAPTCHA_LENGTH)).padStart(CAPTCHA_LENGTH, "0");
  const id = randomUUID();
  await prisma.captchaChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.captchaChallenge.create({
    data: { id, answerHash: hmac(`${id}:${answer}`), expiresAt: new Date(Date.now() + TTL_MS) },
  });
  return { captchaId: id, image: `data:image/svg+xml;base64,${Buffer.from(renderCaptcha(answer)).toString("base64")}`, answer };
}

/** Single use: the challenge is deleted before the answer is compared. */
export async function consumeCaptcha(id: string, answer: string) {
  const challenge = await prisma.captchaChallenge.findUnique({ where: { id } });
  if (!challenge) return false;
  const { count } = await prisma.captchaChallenge.deleteMany({ where: { id } });
  if (count !== 1 || challenge.expiresAt < new Date()) return false;
  return safeEqual(challenge.answerHash, hmac(`${id}:${answer}`));
}
