import { describe, expect, it } from 'vitest';
import { challengeFor, createPkcePair, createState } from '../../src/auth/pkce';

describe('PKCE', () => {
  it('computes the S256 challenge from the RFC 7636 test vector', () => {
    expect(challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('creates a 64-char base64url verifier with its matching challenge', () => {
    const { verifier, challenge } = createPkcePair();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(challenge).toBe(challengeFor(verifier));
  });

  it('creates unpredictable states', () => {
    expect(createState()).not.toBe(createState());
    expect(createState()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
