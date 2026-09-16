import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request } from 'express';
import { extractInviteApiKey } from './inviteApiKey';

const isTest = process.env.NODE_ENV === 'test';

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 100,
  message: { success: false, message: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Every limiter here counts per public IP, and a household, school or mobile
 * carrier puts everyone behind one. Budgets have to fit the busiest shared
 * network we expect, not a single user.
 */
function clientIpKey(req: Request): string {
  return ipKeyGenerator(req.ip ?? '');
}

/**
 * Sensitive auth actions that send mail or create accounts. Successes still
 * count here — that is what stops mass signups and mail bombing.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 30,
  message: { success: false, message: 'Too many auth attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Login, scoped to one account on one network and counting only failures.
 *
 * A correct password costs nothing, so a shared network never locks itself out
 * by simply signing in, while guessing one account still stops after 10 tries.
 */
export function loginRateKey(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return `${clientIpKey(req)}:${email}`;
}

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 10,
  skipSuccessfulRequests: true,
  keyGenerator: loginRateKey,
  message: { success: false, message: 'Too many failed sign-in attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Backstop against spraying many accounts from one IP. Only failures count, so
 * it stays clear of a busy network where people are signing in successfully.
 */
export const authIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 60,
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many failed sign-in attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Token refresh is automatic background traffic, not a credential guess: it
 * needs a valid refresh token to do anything. Sharing the login budget meant a
 * few signed-in tabs on one network could exhaust it and lock out sign-in,
 * which is exactly how this surfaced.
 */
export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 300,
  message: { success: false, message: 'Too many refresh attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 40,
  message: { success: false, message: 'Too many AI requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Per child rather than per IP. These routes authenticate first, so the user is
 * known here; keying by IP made one family or classroom share a single budget
 * and silenced everyone's audio once the first child used it up.
 */
export function kidsAudioRateKey(req: Request): string {
  return req.userId ?? clientIpKey(req);
}

export const kidsAudioLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 240,
  keyGenerator: kidsAudioRateKey,
  message: { success: false, message: 'Too many audio requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 20,
  message: { success: false, message: 'Too many uploads, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

/** Rate-limit only automation (API key) traffic on invite admin routes; JWT admin panel is skipped. */
export const inviteApiKeyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100_000 : 60,
  message: { success: false, message: 'Too many invite API key requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => extractInviteApiKey(req) === null,
});
