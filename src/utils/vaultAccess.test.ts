import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OWNER_WHATSAPP_NUMBER,
  buildOwnerInviteStoreUrl,
  buildOwnerWhatsAppLink,
  evaluateVaultAccess,
  isOwnerWhatsAppNumber,
  verifyManualWhatsAppInvite,
} from './vaultAccess';

test('denies Vault access for standard visitors without WhatsApp referral', () => {
  const res = evaluateVaultAccess({
    search: '',
    hash: '',
    referrer: 'https://google.com',
    storedToken: null,
  });
  assert.equal(res.hasAccess, false);
  assert.equal(res.source, 'none');
});

test('grants Vault access strictly when arriving with owner WhatsApp number 4651151163', () => {
  const direct = evaluateVaultAccess({
    search: `?wa=${OWNER_WHATSAPP_NUMBER}`,
    referrer: '',
    storedToken: null,
  });
  assert.equal(direct.hasAccess, true);
  assert.equal(direct.shouldPersist, true);
  assert.equal(direct.source, 'url-whatsapp');

  const withCountryCode = evaluateVaultAccess({
    search: '?whatsapp=+524651151163',
    referrer: '',
    storedToken: null,
  });
  assert.equal(withCountryCode.hasAccess, true);
});

test('rejects wrong WhatsApp numbers', () => {
  assert.equal(isOwnerWhatsAppNumber('4651151164'), false);
  assert.equal(isOwnerWhatsAppNumber('5551234567'), false);
  const wrongParam = evaluateVaultAccess({
    search: '?wa=5551234567',
    referrer: 'https://wa.me/',
    storedToken: null,
  });
  assert.equal(wrongParam.hasAccess, false);
});

test('supports revoking Vault access cleanly via salir_vault=1 or wa=0', () => {
  const res = evaluateVaultAccess({
    search: '?salir_vault=1',
    storedToken: OWNER_WHATSAPP_NUMBER,
  });
  assert.equal(res.hasAccess, false);
  assert.equal(res.shouldClearStorage, true);
});

test('manual WhatsApp invite verifier accepts number or valid invite URL and rejects invalid input', () => {
  assert.equal(verifyManualWhatsAppInvite('465 115 1163'), true);
  assert.equal(
    verifyManualWhatsAppInvite('https://importacionesontario.mx/?wa=4651151163'),
    true
  );
  assert.equal(verifyManualWhatsAppInvite('4650000000'), false);
  assert.equal(verifyManualWhatsAppInvite('hola'), false);
});

test('builds valid WhatsApp chat link and owner invite URL', () => {
  const chatUrl = buildOwnerWhatsAppLink('Hola Ontario');
  assert.ok(chatUrl.startsWith('https://wa.me/524651151163?text='));
  const inviteUrl = buildOwnerInviteStoreUrl('https://ontario.app/');
  assert.equal(inviteUrl, 'https://ontario.app/?wa=4651151163');
});
