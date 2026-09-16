import { describe, it, expect } from 'vitest';
import type { Request } from 'express';
import { kidsAudioRateKey, loginRateKey } from '../rateLimiter';

function req(init: { ip?: string; body?: unknown; userId?: string }): Request {
  return { ip: init.ip ?? '1.2.3.4', body: init.body, userId: init.userId } as unknown as Request;
}

describe('rate limit keys behind a shared public IP', () => {
  it('scopes sign-in per account, so one account cannot lock out another', () => {
    const victim = loginRateKey(req({ body: { email: 'victim@example.com' } }));
    const neighbour = loginRateKey(req({ body: { email: 'neighbour@example.com' } }));
    expect(victim).not.toBe(neighbour);
  });

  it('treats the same account as one bucket regardless of spelling', () => {
    const a = loginRateKey(req({ body: { email: 'Parent@Example.com ' } }));
    const b = loginRateKey(req({ body: { email: 'parent@example.com' } }));
    expect(a).toBe(b);
  });

  it('still separates the same account seen from different networks', () => {
    const home = loginRateKey(req({ ip: '1.2.3.4', body: { email: 'p@example.com' } }));
    const cafe = loginRateKey(req({ ip: '5.6.7.8', body: { email: 'p@example.com' } }));
    expect(home).not.toBe(cafe);
  });

  it('survives a request with no parsable body', () => {
    expect(() => loginRateKey(req({ body: undefined }))).not.toThrow();
    expect(() => loginRateKey(req({ body: { email: 123 } }))).not.toThrow();
  });

  it('budgets kids audio per child, so siblings on one connection are independent', () => {
    const first = kidsAudioRateKey(req({ userId: 'child-1' }));
    const second = kidsAudioRateKey(req({ userId: 'child-2' }));
    expect(first).toBe('child-1');
    expect(second).toBe('child-2');
    expect(first).not.toBe(second);
  });

  it('falls back to the network when no user is attached', () => {
    expect(kidsAudioRateKey(req({ ip: '9.9.9.9' }))).toContain('9.9.9.9');
  });
});
