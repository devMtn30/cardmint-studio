import { getMonetizationConfig } from '../config/monetization';
import { DEFAULT_LICENSE_PUBLIC_KEY_JWK } from '../config/licensePublicKey';
import type { LicenseRecord } from '../types/studio';

const LICENSE_STORAGE_KEY = 'cardmint.studio.license.v1';

export type LicenseErrorCode =
  | 'empty'
  | 'format'
  | 'invalid_signature'
  | 'expired'
  | 'invalid_payload'
  | 'remote_rejected'
  | 'network_error';

export type LicenseValidationResult =
  | { ok: true; license: LicenseRecord }
  | { ok: false; errorCode: LicenseErrorCode };

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getActivePublicKeyJwk(overrideJwk?: JsonWebKey): JsonWebKey {
  if (overrideJwk) return overrideJwk;
  const config = getMonetizationConfig();
  if (config.licensePublicKeyJwkRaw) {
    try {
      const parsed = JSON.parse(config.licensePublicKeyJwkRaw) as JsonWebKey;
      if (parsed && parsed.kty === 'EC' && parsed.crv === 'P-256' && parsed.x && parsed.y) {
        return parsed;
      }
    } catch {
      // Fall back to default public key if env JSON is malformed
    }
  }
  return DEFAULT_LICENSE_PUBLIC_KEY_JWK;
}

export async function verifyOfflineLicenseKey(
  rawKey: string,
  options?: { publicKeyJwk?: JsonWebKey; now?: Date },
): Promise<LicenseValidationResult> {
  const key = rawKey.trim();
  if (!key) {
    return { ok: false, errorCode: 'empty' };
  }

  const parts = key.split('.');
  if (parts.length !== 3 || parts[0] !== 'CMPRO1' || !parts[1] || !parts[2]) {
    return { ok: false, errorCode: 'format' };
  }

  const payloadB64 = parts[1];
  const sigB64 = parts[2];

  let payloadBytes: Uint8Array;
  let sigBytes: Uint8Array;
  try {
    payloadBytes = base64UrlToBytes(payloadB64);
    sigBytes = base64UrlToBytes(sigB64);
  } catch {
    return { ok: false, errorCode: 'format' };
  }

  if (sigBytes.length !== 64) {
    return { ok: false, errorCode: 'invalid_signature' };
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return { ok: false, errorCode: 'invalid_signature' };
  }

  try {
    const pubJwk = getActivePublicKeyJwk(options?.publicKeyJwk);
    const cryptoKey = await subtle.importKey(
      'jwk',
      pubJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const signedData = new TextEncoder().encode(`CMPRO1.${payloadB64}`);
    const isValid = await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      sigBytes as BufferSource,
      signedData as BufferSource,
    );
    if (!isValid) {
      return { ok: false, errorCode: 'invalid_signature' };
    }
  } catch {
    return { ok: false, errorCode: 'invalid_signature' };
  }

  let payload: Record<string, unknown>;
  try {
    const jsonText = new TextDecoder().decode(payloadBytes);
    const parsed: unknown = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, errorCode: 'invalid_payload' };
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return { ok: false, errorCode: 'invalid_payload' };
  }

  const plan = payload.plan;
  if (plan !== 'lifetime' && plan !== 'annual') {
    return { ok: false, errorCode: 'invalid_payload' };
  }

  const nowMs = (options?.now ?? new Date()).getTime();
  let expiresAt: string | undefined;
  if (payload.expiresAt !== undefined) {
    if (typeof payload.expiresAt !== 'string') {
      return { ok: false, errorCode: 'invalid_payload' };
    }
    const expMs = Date.parse(payload.expiresAt);
    if (!Number.isFinite(expMs)) {
      return { ok: false, errorCode: 'invalid_payload' };
    }
    if (expMs <= nowMs) {
      return { ok: false, errorCode: 'expired' };
    }
    expiresAt = payload.expiresAt;
  }

  return {
    ok: true,
    license: {
      key,
      plan,
      emailHint: typeof payload.emailHint === 'string' ? payload.emailHint.slice(0, 64) : undefined,
      issuedAt: typeof payload.issuedAt === 'string' ? payload.issuedAt : undefined,
      expiresAt,
      verifiedVia: 'ecdsa-local',
    },
  };
}

export async function validateLicenseKey(
  rawKey: string,
  options?: { publicKeyJwk?: JsonWebKey; now?: Date },
): Promise<LicenseValidationResult> {
  const key = rawKey.trim();
  if (!key) return { ok: false, errorCode: 'empty' };

  if (key.startsWith('CMPRO1.')) {
    return verifyOfflineLicenseKey(key, options);
  }

  const config = getMonetizationConfig();
  if (config.licenseVerifyUrl) {
    try {
      const response = await fetch(config.licenseVerifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ license_key: key }),
      });
      if (!response.ok) {
        return { ok: false, errorCode: 'remote_rejected' };
      }
      const data = (await response.json()) as {
        valid?: boolean;
        plan?: string;
        expiresAt?: string;
        emailHint?: string;
      };
      if (!data.valid) {
        return { ok: false, errorCode: 'remote_rejected' };
      }
      return {
        ok: true,
        license: {
          key,
          plan: data.plan === 'annual' ? 'annual' : 'lifetime',
          emailHint: typeof data.emailHint === 'string' ? data.emailHint.slice(0, 64) : undefined,
          expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
          verifiedVia: 'remote-api',
        },
      };
    } catch {
      return { ok: false, errorCode: 'network_error' };
    }
  }

  return { ok: false, errorCode: 'format' };
}

export function loadSavedLicense(): LicenseRecord | null {
  try {
    const raw = globalThis.localStorage?.getItem(LICENSE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LicenseRecord>;
    if (
      typeof parsed.key !== 'string' ||
      (parsed.plan !== 'lifetime' && parsed.plan !== 'annual') ||
      (parsed.verifiedVia !== 'ecdsa-local' && parsed.verifiedVia !== 'remote-api')
    ) {
      return null;
    }
    if (parsed.verifiedVia === 'ecdsa-local' && !parsed.key.startsWith('CMPRO1.')) {
      return null;
    }
    if (parsed.verifiedVia === 'remote-api' && !getMonetizationConfig().licenseVerifyUrl) {
      return null;
    }
    if (parsed.expiresAt !== undefined) {
      if (typeof parsed.expiresAt !== 'string') return null;
      const expMs = Date.parse(parsed.expiresAt);
      if (!Number.isFinite(expMs) || expMs <= Date.now()) {
        return null;
      }
    }
    return {
      key: parsed.key,
      plan: parsed.plan,
      emailHint: typeof parsed.emailHint === 'string' ? parsed.emailHint : undefined,
      issuedAt: typeof parsed.issuedAt === 'string' ? parsed.issuedAt : undefined,
      expiresAt: typeof parsed.expiresAt === 'string' ? parsed.expiresAt : undefined,
      verifiedVia: parsed.verifiedVia,
    };
  } catch {
    return null;
  }
}

export async function revalidateSavedLicense(
  record: LicenseRecord,
  options?: { publicKeyJwk?: JsonWebKey; now?: Date },
): Promise<LicenseValidationResult> {
  if (record.verifiedVia === 'ecdsa-local') {
    return verifyOfflineLicenseKey(record.key, options);
  }
  const nowMs = (options?.now ?? new Date()).getTime();
  if (record.expiresAt !== undefined) {
    const expMs = Date.parse(record.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      return { ok: false, errorCode: 'expired' };
    }
  }
  return { ok: true, license: record };
}

export function saveLicense(record: LicenseRecord): void {
  try {
    globalThis.localStorage?.setItem(LICENSE_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedLicense(): void {
  try {
    globalThis.localStorage?.removeItem(LICENSE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
