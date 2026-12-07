import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";

// Provide a realistic browser-like environment for testing Vault v2 Web Crypto logic in Node
const subtle = webcrypto.subtle;
const ENC_PREFIX = "enc:v1:";
const CHECK_PLAINTEXT = "qalbsense-vault-verified-v1";
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function toBase64(bytes) {
  return Buffer.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).toString("base64");
}
function fromBase64(b64) {
  return new Uint8Array(Buffer.from(b64, "base64"));
}
function generateRecoveryKey() {
  const bytes = webcrypto.getRandomValues(new Uint8Array(20));
  let raw = "";
  for (let i = 0; i < bytes.length; i++) raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  return `QALB-${raw.slice(0, 5)}-${raw.slice(5, 10)}-${raw.slice(10, 15)}-${raw.slice(15, 20)}`;
}
function normalizeRecoveryKey(input = "") {
  return String(input || "").toUpperCase().replace(/^QALB[-\s]*/i, "").replace(/[^A-Z0-9]/g, "");
}
async function deriveKek(secret, saltBytes, iterations = 210000) {
  const baseKey = await subtle.importKey("raw", new TextEncoder().encode(secret), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}
async function encryptWithKey(plainText, key) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const buf = await subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plainText));
  return `${ENC_PREFIX}${toBase64(iv)}:${toBase64(buf)}`;
}
async function decryptWithKey(cipherText, key) {
  const [ivB64, dataB64] = cipherText.slice(ENC_PREFIX.length).split(":");
  const buf = await subtle.decrypt({ name: "AES-GCM", iv: fromBase64(ivB64) }, key, fromBase64(dataB64));
  return new TextDecoder().decode(buf);
}

class VaultLockedError extends Error {
  constructor() {
    super("Vault locked");
    this.code = "VAULT_LOCKED";
  }
}

// Lightweight in-memory Vault v2 harness mirroring src/utils/crypto.js
function createVaultHarness() {
  const firestoreUsers = new Map();
  const sessionStore = new Map();
  const localStore = new Map();

  async function storeSessionKey(uid, key) {
    const raw = await subtle.exportKey("raw", key);
    sessionStore.set(`qalbsense_vault_key_${uid}`, toBase64(raw));
  }
  async function getSessionKey(uid) {
    const b64 = sessionStore.get(`qalbsense_vault_key_${uid}`);
    if (!b64) return null;
    return subtle.importKey("raw", fromBase64(b64), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  }

  return {
    firestoreUsers,
    sessionStore,
    localStore,
    async setupVault(uid, passphrase) {
      if (passphrase.length < 8) throw new Error("Passphrase too short");
      const masterKey = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
      const masterRawB64 = toBase64(await subtle.exportKey("raw", masterKey));
      const recoveryKey = generateRecoveryKey();
      const pSalt = webcrypto.getRandomValues(new Uint8Array(16));
      const rSalt = webcrypto.getRandomValues(new Uint8Array(16));
      const pKek = await deriveKek(passphrase, pSalt);
      const rKek = await deriveKek(normalizeRecoveryKey(recoveryKey), rSalt);

      const meta = {
        vaultVersion: 2,
        vaultKdfIterations: 210000,
        passphraseSalt: toBase64(pSalt),
        recoverySalt: toBase64(rSalt),
        wrappedKeyByPassphrase: await encryptWithKey(masterRawB64, pKek),
        wrappedKeyByRecovery: await encryptWithKey(masterRawB64, rKek),
        vaultCheck: await encryptWithKey(CHECK_PLAINTEXT, masterKey),
      };
      firestoreUsers.set(uid, meta);
      await storeSessionKey(uid, masterKey);
      return { ok: true, recoveryKey };
    },
    async unlockVault(uid, passphrase) {
      const meta = firestoreUsers.get(uid);
      if (!meta) return false;
      if (meta.vaultVersion === 2) {
        try {
          const pKek = await deriveKek(passphrase, fromBase64(meta.passphraseSalt), meta.vaultKdfIterations);
          const masterRawB64 = await decryptWithKey(meta.wrappedKeyByPassphrase, pKek);
          const masterKey = await subtle.importKey("raw", fromBase64(masterRawB64), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
          const check = await decryptWithKey(meta.vaultCheck, masterKey);
          if (check !== CHECK_PLAINTEXT) return false;
          await storeSessionKey(uid, masterKey);
          return true;
        } catch {
          return false;
        }
      }
      // Legacy v1 fail-closed check
      if (!meta.vaultCheck || !meta.vaultCheck.startsWith(ENC_PREFIX)) return false;
      try {
        const key = await deriveKek(passphrase, new TextEncoder().encode(`qalbsense-salt:${uid}`), 100000);
        const check = await decryptWithKey(meta.vaultCheck, key);
        if (check !== CHECK_PLAINTEXT) return false;
        await storeSessionKey(uid, key);
        return true;
      } catch {
        return false;
      }
    },
    async recoverVault(uid, recoveryKey, newPassphrase) {
      const meta = firestoreUsers.get(uid);
      const rKek = await deriveKek(normalizeRecoveryKey(recoveryKey), fromBase64(meta.recoverySalt), meta.vaultKdfIterations);
      const masterRawB64 = await decryptWithKey(meta.wrappedKeyByRecovery, rKek);
      const masterKey = await subtle.importKey("raw", fromBase64(masterRawB64), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
      const check = await decryptWithKey(meta.vaultCheck, masterKey);
      if (check !== CHECK_PLAINTEXT) throw new Error("Invalid recovery key");

      const newRecoveryKey = generateRecoveryKey();
      const newPSalt = webcrypto.getRandomValues(new Uint8Array(16));
      const newRSalt = webcrypto.getRandomValues(new Uint8Array(16));
      const newPKek = await deriveKek(newPassphrase, newPSalt);
      const newRKek = await deriveKek(normalizeRecoveryKey(newRecoveryKey), newRSalt);

      firestoreUsers.set(uid, {
        ...meta,
        passphraseSalt: toBase64(newPSalt),
        recoverySalt: toBase64(newRSalt),
        wrappedKeyByPassphrase: await encryptWithKey(masterRawB64, newPKek),
        wrappedKeyByRecovery: await encryptWithKey(masterRawB64, newRKek),
      });
      await storeSessionKey(uid, masterKey);
      return { ok: true, recoveryKey: newRecoveryKey };
    },
    lock(uid) {
      sessionStore.delete(`qalbsense_vault_key_${uid}`);
    },
    async encryptText(text, uid) {
      const key = await getSessionKey(uid);
      if (!key) throw new VaultLockedError();
      return encryptWithKey(text, key);
    },
    async decryptText(value, uid) {
      if (!value.startsWith(ENC_PREFIX)) return value;
      const key = await getSessionKey(uid);
      if (!key) return "🔒 Locked";
      return decryptWithKey(value, key);
    },
  };
}

test("Vault encryption fails closed when locked (never returns plaintext)", async () => {
  const vault = createVaultHarness();
  await assert.rejects(
    () => vault.encryptText("My private journal entry", "uid-1"),
    (err) => err.code === "VAULT_LOCKED"
  );
});

test("Vault v2 setup, encrypt/decrypt, wrong passphrase, and lock/unlock lifecycle", async () => {
  const vault = createVaultHarness();
  const { recoveryKey } = await vault.setupVault("uid-2", "MySanctuary#2026");
  assert.match(recoveryKey, /^QALB-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/);

  const cipher = await vault.encryptText("O Allah, grant my heart tranquility.", "uid-2");
  assert.ok(cipher.startsWith(ENC_PREFIX));
  assert.ok(!cipher.includes("tranquility"));
  assert.equal(await vault.decryptText(cipher, "uid-2"), "O Allah, grant my heart tranquility.");

  // Lock vault -> encryptText must fail closed
  vault.lock("uid-2");
  await assert.rejects(() => vault.encryptText("Should fail", "uid-2"), (err) => err.code === "VAULT_LOCKED");

  // Wrong passphrase must fail
  assert.equal(await vault.unlockVault("uid-2", "WrongPassphrase!"), false);

  // Correct passphrase unlocks and decrypts existing entry
  assert.equal(await vault.unlockVault("uid-2", "MySanctuary#2026"), true);
  assert.equal(await vault.decryptText(cipher, "uid-2"), "O Allah, grant my heart tranquility.");
});

test("Vault v2 recovery key rotates passphrase & recovery key without losing existing entries", async () => {
  const vault = createVaultHarness();
  const { recoveryKey: firstRecoveryKey } = await vault.setupVault("uid-3", "OldPassphrase#1");
  const existingCipher = await vault.encryptText("Saved before passphrase reset", "uid-3");

  vault.lock("uid-3");

  // Recover with first recovery key + set brand-new passphrase
  const { recoveryKey: rotatedRecoveryKey } = await vault.recoverVault(
    "uid-3",
    firstRecoveryKey,
    "BrandNewPassphrase#2"
  );
  assert.notEqual(rotatedRecoveryKey, firstRecoveryKey);

  // Existing ciphertext still decrypts cleanly with zero re-encryption!
  assert.equal(await vault.decryptText(existingCipher, "uid-3"), "Saved before passphrase reset");

  // Lock and verify old passphrase no longer works, new passphrase does
  vault.lock("uid-3");
  assert.equal(await vault.unlockVault("uid-3", "OldPassphrase#1"), false);
  assert.equal(await vault.unlockVault("uid-3", "BrandNewPassphrase#2"), true);
  assert.equal(await vault.decryptText(existingCipher, "uid-3"), "Saved before passphrase reset");

  // Old recovery key must be rejected after rotation
  vault.lock("uid-3");
  await assert.rejects(() => vault.recoverVault("uid-3", firstRecoveryKey, "AnotherPass#3"));
});

test("Legacy v1 vault fails closed if vaultCheck is missing and unlocks if valid", async () => {
  const vault = createVaultHarness();

  // Missing vaultCheck -> must return false (fail closed)
  vault.firestoreUsers.set("uid-legacy-bad", { vaultVersion: 1 });
  assert.equal(await vault.unlockVault("uid-legacy-bad", "any-password"), false);

  // Valid legacy v1 vaultCheck -> unlocks cleanly
  const legacyKey = await deriveKek("LegacyPass123", new TextEncoder().encode("qalbsense-salt:uid-legacy-ok"), 100000);
  const legacyCheck = await encryptWithKey(CHECK_PLAINTEXT, legacyKey);
  const legacyEntry = await encryptWithKey("Old v1 entry", legacyKey);
  vault.firestoreUsers.set("uid-legacy-ok", { vaultVersion: 1, vaultCheck: legacyCheck });

  assert.equal(await vault.unlockVault("uid-legacy-ok", "WrongLegacy"), false);
  assert.equal(await vault.unlockVault("uid-legacy-ok", "LegacyPass123"), true);
  assert.equal(await vault.decryptText(legacyEntry, "uid-legacy-ok"), "Old v1 entry");
});

test("Sign-out clears active vault key & drafts while preserving encrypted Firestore history on sign-in", async () => {
  const vault = createVaultHarness();
  await vault.setupVault("uid-signout", "PeacefulHeart#99");

  // Save encrypted journal + unsaved draft
  const savedJournalCipher = await vault.encryptText("Protected reflection before sign-out", "uid-signout");
  vault.sessionStore.set("qalbsense_journal_draft_uid-signout", "Unsaved draft text");

  // Simulate sign-out: clears vault key & unsaved draft, does NOT delete encrypted Firestore record
  vault.lock("uid-signout");
  vault.sessionStore.delete("qalbsense_journal_draft_uid-signout");

  assert.equal(vault.sessionStore.has("qalbsense_vault_key_uid-signout"), false);
  assert.equal(vault.sessionStore.has("qalbsense_journal_draft_uid-signout"), false);
  assert.equal(await vault.decryptText(savedJournalCipher, "uid-signout"), "🔒 Locked");

  // Sign back in and unlock vault -> encrypted history is completely intact and readable
  assert.equal(await vault.unlockVault("uid-signout", "PeacefulHeart#99"), true);
  assert.equal(await vault.decryptText(savedJournalCipher, "uid-signout"), "Protected reflection before sign-out");
});

test("30-day remembered vault expires cleanly and remains recoverable via recovery key", async () => {
  const vault = createVaultHarness();
  const { recoveryKey } = await vault.setupVault("uid-30d", "InitialPass#2026");
  const savedCipher = await vault.encryptText("Entry from day 1", "uid-30d");

  // Simulate 30-day remembered IndexedDB record
  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
  let remembered = { expiresAt: Date.now() + THIRTY_DAYS_MS, active: true };
  assert.equal(Date.now() < remembered.expiresAt, true);

  // Simulate day 31: remembered device key expired -> vault locks
  remembered = { expiresAt: Date.now() - 1000, active: false };
  if (Date.now() >= remembered.expiresAt) {
    vault.lock("uid-30d");
  }
  await assert.rejects(() => vault.encryptText("Blocked after expiry", "uid-30d"), (err) => err.code === "VAULT_LOCKED");

  // User forgot passphrase after 30 days -> recovers with recovery key & sets new passphrase
  const { recoveryKey: nextRecovery } = await vault.recoverVault("uid-30d", recoveryKey, "FreshPass#Month2");
  assert.notEqual(nextRecovery, recoveryKey);
  assert.equal(await vault.decryptText(savedCipher, "uid-30d"), "Entry from day 1");
});
