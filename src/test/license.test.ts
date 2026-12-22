import { describe, expect, it, beforeEach } from 'vitest';
import { loadSavedLicense, revalidateSavedLicense, verifyOfflineLicenseKey } from '../lib/license';

function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function generateTestKeyPair() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return { pair, publicKeyJwk };
}

async function signTestLicense(
  privateKey: CryptoKey,
  payload: Record<string, unknown>,
): Promise<string> {
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const data = new TextEncoder().encode(`CMPRO1.${payloadB64}`);
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    data,
  );
  return `CMPRO1.${payloadB64}.${toBase64Url(signature)}`;
}

describe('verifyOfflineLicenseKey (WebCrypto ECDSA P-256)', () => {
  it('accepts a validly signed lifetime license key', async () => {
    const { pair, publicKeyJwk } = await generateTestKeyPair();
    const key = await signTestLicense(pair.privateKey, {
      plan: 'lifetime',
      emailHint: 'bu***@example.com',
      issuedAt: '2026-12-23T00:00:00.000Z',
    });

    const result = await verifyOfflineLicenseKey(key, { publicKeyJwk });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.license.plan).toBe('lifetime');
      expect(result.license.verifiedVia).toBe('ecdsa-local');
      expect(result.license.emailHint).toBe('bu***@example.com');
    }
  });

  it('rejects a tampered payload with an intact signature', async () => {
    const { pair, publicKeyJwk } = await generateTestKeyPair();
    const key = await signTestLicense(pair.privateKey, { plan: 'annual' });
    const parts = key.split('.');
    const forgedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify({ plan: 'lifetime' })));
    const tampered = `${parts[0]}.${forgedPayload}.${parts[2]}`;

    const result = await verifyOfflineLicenseKey(tampered, { publicKeyJwk });
    expect(result).toEqual({ ok: false, errorCode: 'invalid_signature' });
  });

  it('rejects keys signed by an untrusted keypair', async () => {
    const trusted = await generateTestKeyPair();
    const attacker = await generateTestKeyPair();
    const key = await signTestLicense(attacker.pair.privateKey, { plan: 'lifetime' });

    const result = await verifyOfflineLicenseKey(key, { publicKeyJwk: trusted.publicKeyJwk });
    expect(result).toEqual({ ok: false, errorCode: 'invalid_signature' });
  });

  it('rejects expired licenses and malformed keys', async () => {
    const { pair, publicKeyJwk } = await generateTestKeyPair();
    const expiredKey = await signTestLicense(pair.privateKey, {
      plan: 'annual',
      expiresAt: '2020-01-01T00:00:00.000Z',
    });

    expect(await verifyOfflineLicenseKey(expiredKey, { publicKeyJwk })).toEqual({
      ok: false,
      errorCode: 'expired',
    });
    expect(await verifyOfflineLicenseKey('', { publicKeyJwk })).toEqual({
      ok: false,
      errorCode: 'empty',
    });
    expect(await verifyOfflineLicenseKey('INVALID-KEY', { publicKeyJwk })).toEqual({
      ok: false,
      errorCode: 'format',
    });
  });
});

describe('loadSavedLicense & revalidateSavedLicense', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('rejects malformed expiresAt and non-CMPRO1 ecdsa-local records in localStorage', () => {
    localStorage.setItem(
      'cardmint.studio.license.v1',
      JSON.stringify({
        key: 'CMPRO1.fake.sig',
        plan: 'lifetime',
        verifiedVia: 'ecdsa-local',
        expiresAt: 'bad-date',
      }),
    );
    expect(loadSavedLicense()).toBeNull();

    localStorage.setItem(
      'cardmint.studio.license.v1',
      JSON.stringify({
        key: 'NOT-CMPRO1',
        plan: 'lifetime',
        verifiedVia: 'ecdsa-local',
      }),
    );
    expect(loadSavedLicense()).toBeNull();

    localStorage.setItem(
      'cardmint.studio.license.v1',
      JSON.stringify({
        key: 'SPOOFED-REMOTE-KEY',
        plan: 'lifetime',
        verifiedVia: 'remote-api',
      }),
    );
    expect(loadSavedLicense()).toBeNull();
  });

  it('revalidates ECDSA signature for saved local license records', async () => {
    const { pair, publicKeyJwk } = await generateTestKeyPair();
    const validKey = await signTestLicense(pair.privateKey, { plan: 'lifetime' });
    const okResult = await revalidateSavedLicense(
      { key: validKey, plan: 'lifetime', verifiedVia: 'ecdsa-local' },
      { publicKeyJwk },
    );
    expect(okResult.ok).toBe(true);

    const forgedResult = await revalidateSavedLicense(
      { key: 'CMPRO1.eyJwbGFuIjoibGlmZXRpbWUifQ.' + 'A'.repeat(86), plan: 'lifetime', verifiedVia: 'ecdsa-local' },
      { publicKeyJwk },
    );
    expect(forgedResult.ok).toBe(false);
  });
});
