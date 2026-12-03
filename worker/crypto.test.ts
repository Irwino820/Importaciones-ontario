import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectImageMagicBytes,
  hashPassword,
  signOwnerJWT,
  verifyOwnerJWT,
  verifyPassword,
} from './crypto';

test('PBKDF2 password hashing and constant-time verification', async () => {
  const hash = await hashPassword('OntarioAdmin2026!');
  assert.ok(hash.startsWith('pbkdf2_sha256$100000$'));
  assert.equal(await verifyPassword('OntarioAdmin2026!', hash), true);
  assert.equal(await verifyPassword('otra-clave', hash), false);
});

test('Owner HS256 JWT signs, verifies, and rejects tampering', async () => {
  const secret = 'test-secret-key-at-least-32-characters-long';
  const token = await signOwnerJWT(
    { id: 1, email: 'iluevanomunoz@gmail.com', name: 'Dueño' },
    secret,
    3600
  );

  const claims = await verifyOwnerJWT(token, secret);
  assert.ok(claims);
  assert.equal(claims.email, 'iluevanomunoz@gmail.com');
  assert.equal(claims.role, 'owner');
  assert.equal(claims.sub, '1');

  assert.equal(await verifyOwnerJWT(`${token}x`, secret), null);
  assert.equal(await verifyOwnerJWT(token, 'wrong-secret-key'), null);
});

test('detectImageMagicBytes validates JPEG, PNG, WebP and rejects arbitrary text/SVG', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

  assert.deepEqual(detectImageMagicBytes(jpeg), { mime: 'image/jpeg', ext: '.jpg' });
  assert.deepEqual(detectImageMagicBytes(png), { mime: 'image/png', ext: '.png' });
  assert.deepEqual(detectImageMagicBytes(webp), { mime: 'image/webp', ext: '.webp' });
  assert.equal(detectImageMagicBytes(svg), null);
});
