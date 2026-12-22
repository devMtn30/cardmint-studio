/**
 * Default ECDSA P-256 PUBLIC key used to verify offline `CMPRO1.<payload>.<sig>` license keys.
 * SECURITY NOTE: Only the public key lives here — private signing keys NEVER enter this repository.
 * Override at build time with the GitHub Actions Variable `VITE_LICENSE_PUBLIC_KEY_JWK`.
 */
export const DEFAULT_LICENSE_PUBLIC_KEY_JWK: JsonWebKey = {
  kty: 'EC',
  crv: 'P-256',
  x: '7dQJra_KctRbSMo1cwhrQBY4HswENtBm06hxYt8rjP4',
  y: 'I4eDygXeSP5Q_fGxn9A0ewPgtYAEqUTYqjCJT5TD-Hc',
};
