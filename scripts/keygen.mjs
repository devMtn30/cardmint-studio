import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const command = process.argv[2];

function toBase64Url(buf) {
  return Buffer.from(buf).toString('base64url');
}

function isInsideGitRepo(targetPath) {
  let dir = path.resolve(path.dirname(targetPath));
  while (true) {
    if (fs.existsSync(path.join(dir, '.git'))) return true;
    const parent = path.dirname(dir);
    if (parent === dir) return false;
    dir = parent;
  }
}

function usage() {
  console.log('Usage:');
  console.log('  node scripts/keygen.mjs init --out <path-outside-repo.jwk>');
  console.log('  node scripts/keygen.mjs issue --priv <private-key.jwk> [--plan lifetime|annual] [--email user@example.com] [--days 365]');
}

function getArg(name) {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

if (command === 'init') {
  const outPath = getArg('--out');
  if (!outPath) {
    usage();
    process.exit(1);
  }
  const allowInside = process.argv.includes('--allow-inside-repo');
  if (!allowInside && isInsideGitRepo(outPath)) {
    console.error('Refusing to write private key inside a git repository! Use a safe folder like ~/.cardmint/private.jwk');
    process.exit(1);
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const privJwk = privateKey.export({ format: 'jwk' });
  const pubJwk = publicKey.export({ format: 'jwk' });
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(path.resolve(outPath), JSON.stringify(privJwk, null, 2), { mode: 0o600 });
  console.log('Private key written OUTSIDE repo to:', path.resolve(outPath));
  console.log('Set this PUBLIC JWK as GitHub Actions Variable VITE_LICENSE_PUBLIC_KEY_JWK:');
  console.log(JSON.stringify(pubJwk));
} else if (command === 'issue') {
  const privPath = getArg('--priv');
  if (!privPath || !fs.existsSync(privPath)) {
    console.error('Missing or invalid --priv path.');
    usage();
    process.exit(1);
  }
  const plan = getArg('--plan') === 'annual' ? 'annual' : 'lifetime';
  const email = getArg('--email');
  const daysRaw = getArg('--days');
  const privJwk = JSON.parse(fs.readFileSync(privPath, 'utf8'));
  const privateKey = crypto.createPrivateKey({ key: privJwk, format: 'jwk' });

  const now = new Date();
  const payload = {
    plan,
    issuedAt: now.toISOString(),
  };
  if (email) {
    const [local, domain] = email.split('@');
    payload.emailHint = domain ? `${(local ?? '').slice(0, 2)}***@${domain}` : email.slice(0, 4);
  }
  if (daysRaw && Number.isFinite(Number(daysRaw))) {
    const exp = new Date(now.getTime() + Number(daysRaw) * 86400 * 1000);
    payload.expiresAt = exp.toISOString();
  }

  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const signingInput = Buffer.from(`CMPRO1.${payloadB64}`, 'utf8');
  const sig = crypto.sign('sha256', signingInput, { key: privateKey, dsaEncoding: 'ieee-p1363' });
  const licenseKey = `CMPRO1.${payloadB64}.${toBase64Url(sig)}`;
  console.log(licenseKey);
} else {
  usage();
  process.exit(1);
}
