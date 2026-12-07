// src/utils/crypto.js
// Client-side AES-GCM 256-bit encryption using the browser's Web Crypto API.
//
// Vault v2 Architecture (Independent from Firebase Auth password):
// - Generates a random 256-bit Master Data Encryption Key (DEK).
// - Wraps the Master Key twice:
//     1) With a KEK derived from the user's dedicated Sanctuary Passphrase (PBKDF2-SHA256, 210k iterations)
//     2) With a KEK derived from a one-time Recovery Key (PBKDF2-SHA256, 210k iterations)
// - Stores only the wrapped keys, random salts, and encrypted verifier in Firestore /users/{uid}.
// - Password resets on Firebase Auth never affect vault decryption; Recovery Key lets users
//   set a new Sanctuary Passphrase without losing access to any existing encrypted entries.
// - Backward-compatible with legacy v1 vaults (PBKDF2 with qalbsense-salt:<uid>, 100k iterations).

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../services/firebase.js";

const ENC_PREFIX = "enc:v1:";
const CHECK_PLAINTEXT = "qalbsense-vault-verified-v1";
const VAULT_V2_ITERATIONS = 210000;
const LEGACY_V1_ITERATIONS = 100000;
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // Crockford-like (no 0/O/1/I/L)
const DEFAULT_REMEMBER_DAYS = 30;
const IDB_NAME = "qalbsense_vault_db";
const IDB_STORE = "keys";

const memoryKeyCache = new Map(); // uid -> non-extractable CryptoKey

const vaultSessionKey = (uid) => `qalbsense_vault_key_${uid}`;
const vaultCheckKey = (uid) => `qalbsense_vault_check_${uid}`;
const vaultMetaKey = (uid) => `qalbsense_vault_meta_${uid}`;

function openVaultIdb() {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const dbInst = req.result;
        if (!dbInst.objectStoreNames.contains(IDB_STORE)) {
          dbInst.createObjectStore(IDB_STORE, { keyPath: "uid" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutKey(uid, key, expiresAt) {
  const dbInst = await openVaultIdb();
  if (!dbInst) return false;
  return new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put({ uid, key, expiresAt });
      tx.oncomplete = () => {
        dbInst.close();
        resolve(true);
      };
      tx.onerror = () => {
        dbInst.close();
        resolve(false);
      };
    } catch {
      dbInst.close();
      resolve(false);
    }
  });
}

async function idbGetKey(uid) {
  const dbInst = await openVaultIdb();
  if (!dbInst) return null;
  return new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(uid);
      req.onsuccess = () => {
        dbInst.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        dbInst.close();
        resolve(null);
      };
    } catch {
      dbInst.close();
      resolve(null);
    }
  });
}

async function idbDeleteKey(uid) {
  const dbInst = await openVaultIdb();
  if (!dbInst) return;
  await new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(IDB_STORE, "readwrite");
      if (uid) tx.objectStore(IDB_STORE).delete(uid);
      else tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => {
        dbInst.close();
        resolve();
      };
      tx.onerror = () => {
        dbInst.close();
        resolve();
      };
    } catch {
      dbInst.close();
      resolve();
    }
  });
}

function toBase64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function generateRecoveryKey() {
  const bytes = window.crypto.getRandomValues(new Uint8Array(20));
  let raw = "";
  for (let i = 0; i < bytes.length; i++) {
    raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  // Format as QALB-XXXXX-XXXXX-XXXXX-XXXXX
  return `QALB-${raw.slice(0, 5)}-${raw.slice(5, 10)}-${raw.slice(10, 15)}-${raw.slice(15, 20)}`;
}

function normalizeRecoveryKey(input = "") {
  return String(input || "")
    .toUpperCase()
    .replace(/^QALB[-\s]*/i, "")
    .replace(/[^A-Z0-9]/g, "");
}

async function deriveKek(secret, saltBytes, iterations = VAULT_V2_ITERATIONS) {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

async function deriveLegacyV1Key(passphrase, uid) {
  const enc = new TextEncoder();
  return deriveKek(passphrase, enc.encode(`qalbsense-salt:${uid}`), LEGACY_V1_ITERATIONS);
}

async function generateMasterKey() {
  return window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

async function importRawAesKey(rawBytes) {
  return window.crypto.subtle.importKey(
    "raw",
    rawBytes,
    { name: "AES-GCM" },
    true,
    ["encrypt", "decrypt"]
  );
}

async function encryptWithKey(plainText, key) {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );
  return `${ENC_PREFIX}${toBase64(iv)}:${toBase64(cipherBuf)}`;
}

async function decryptWithKey(cipherText, key) {
  const body = cipherText.slice(ENC_PREFIX.length);
  const parts = body.split(":");
  if (parts.length !== 2) throw new Error("Invalid ciphertext format");
  const iv = fromBase64(parts[0]);
  const data = fromBase64(parts[1]);
  const plainBuf = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    data
  );
  return new TextDecoder().decode(plainBuf);
}

async function storeSessionKey(uid, key, { rememberDevice = true } = {}) {
  const raw = await window.crypto.subtle.exportKey("raw", key);
  // Import a non-extractable copy so raw key bytes cannot be exported by JS from memory or IndexedDB
  const nonExtractableKey = await window.crypto.subtle.importKey(
    "raw",
    raw,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
  memoryKeyCache.set(uid, nonExtractableKey);

  if (rememberDevice) {
    const expiresAt = Date.now() + DEFAULT_REMEMBER_DAYS * 24 * 60 * 60 * 1000;
    const saved = await idbPutKey(uid, nonExtractableKey, expiresAt);
    try {
      if (saved) sessionStorage.removeItem(vaultSessionKey(uid));
      else sessionStorage.setItem(vaultSessionKey(uid), toBase64(raw));
    } catch { /* ignore */ }
  } else {
    await idbDeleteKey(uid);
    try {
      sessionStorage.setItem(vaultSessionKey(uid), toBase64(raw));
    } catch { /* ignore */ }
  }
}

export async function restoreVaultSession(uid) {
  if (!uid || typeof window === "undefined" || !window.crypto?.subtle) {
    return { unlocked: false, expiresAt: null };
  }
  if (memoryKeyCache.has(uid)) {
    return { unlocked: true, expiresAt: null };
  }

  // 1. Check 30-day IndexedDB non-extractable key
  const record = await idbGetKey(uid);
  if (record?.key && typeof record.expiresAt === "number") {
    if (Date.now() < record.expiresAt) {
      memoryKeyCache.set(uid, record.key);
      return { unlocked: true, expiresAt: record.expiresAt };
    }
    await idbDeleteKey(uid);
  }

  // 2. Fallback: tab-only sessionStorage key (when user unchecked "Remember for 30 days")
  const b64 = sessionStorage.getItem(vaultSessionKey(uid));
  if (b64) {
    try {
      const raw = fromBase64(b64);
      const imported = await window.crypto.subtle.importKey(
        "raw",
        raw,
        { name: "AES-GCM" },
        false,
        ["encrypt", "decrypt"]
      );
      memoryKeyCache.set(uid, imported);
      return { unlocked: true, expiresAt: null };
    } catch {
      return { unlocked: false, expiresAt: null };
    }
  }

  return { unlocked: false, expiresAt: null };
}

async function getSessionKey(uid) {
  if (!uid || typeof window === "undefined" || !window.crypto?.subtle) return null;
  if (memoryKeyCache.has(uid)) return memoryKeyCache.get(uid);
  const restored = await restoreVaultSession(uid);
  return restored.unlocked ? memoryKeyCache.get(uid) || null : null;
}

function readCachedVaultMeta(uid) {
  try {
    const raw = localStorage.getItem(vaultMetaKey(uid));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore malformed local cache
  }
  const legacyCheck = localStorage.getItem(vaultCheckKey(uid));
  if (legacyCheck) return { vaultVersion: 1, vaultCheck: legacyCheck };
  return null;
}

function writeCachedVaultMeta(uid, meta) {
  try {
    const cacheable = {
      vaultVersion: meta.vaultVersion || 1,
      vaultKdfIterations: meta.vaultKdfIterations || LEGACY_V1_ITERATIONS,
      passphraseSalt: meta.passphraseSalt || "",
      recoverySalt: meta.recoverySalt || "",
      wrappedKeyByPassphrase: meta.wrappedKeyByPassphrase || "",
      wrappedKeyByRecovery: meta.wrappedKeyByRecovery || "",
      vaultCheck: meta.vaultCheck || "",
    };
    localStorage.setItem(vaultMetaKey(uid), JSON.stringify(cacheable));
    if (cacheable.vaultCheck) {
      localStorage.setItem(vaultCheckKey(uid), cacheable.vaultCheck);
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchVaultMetadata(uid) {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) {
      const data = snap.data() || {};
      if (data.vaultVersion === 2 && data.wrappedKeyByPassphrase && data.vaultCheck) {
        writeCachedVaultMeta(uid, data);
        return data;
      }
      if (data.vaultCheck) {
        const legacy = { vaultVersion: 1, vaultCheck: data.vaultCheck };
        writeCachedVaultMeta(uid, legacy);
        return legacy;
      }
    }
  } catch {
    // Fall back to local cache if offline or rules not yet published
  }
  return readCachedVaultMeta(uid);
}

export function isEncryptedValue(value) {
  return typeof value === "string" && value.startsWith(ENC_PREFIX);
}

export function isVaultUnlocked(uid) {
  if (!uid || typeof window === "undefined") return false;
  return memoryKeyCache.has(uid) || Boolean(sessionStorage.getItem(vaultSessionKey(uid)));
}

export async function getVaultStatus(uid) {
  if (!uid) return { configured: false, unlocked: false, version: 0, expiresAt: null };
  const restored = await restoreVaultSession(uid);
  const meta = await fetchVaultMetadata(uid);
  if (!meta) return { configured: false, unlocked: restored.unlocked, version: 0, expiresAt: restored.expiresAt };
  return {
    configured: true,
    unlocked: restored.unlocked,
    version: meta.vaultVersion === 2 ? 2 : 1,
    expiresAt: restored.expiresAt,
  };
}

export async function hasVaultConfigured(uid) {
  const status = await getVaultStatus(uid);
  return status.configured;
}

/**
 * Creates a brand-new independent Vault v2 with a dedicated Sanctuary Passphrase
 * (separate from the Firebase login password) and returns a one-time Recovery Key.
 */
export async function setupVaultPassphrase(uid, passphrase, { rememberDevice = true } = {}) {
  if (!uid || !passphrase || passphrase.length < 8) {
    throw new Error("Sanctuary passphrase must be at least 8 characters.");
  }

  const masterKey = await generateMasterKey();
  const masterKeyRawB64 = toBase64(await window.crypto.subtle.exportKey("raw", masterKey));

  const recoveryKey = generateRecoveryKey();
  const passphraseSaltBytes = window.crypto.getRandomValues(new Uint8Array(16));
  const recoverySaltBytes = window.crypto.getRandomValues(new Uint8Array(16));

  const passphraseKek = await deriveKek(passphrase, passphraseSaltBytes, VAULT_V2_ITERATIONS);
  const recoveryKek = await deriveKek(
    normalizeRecoveryKey(recoveryKey),
    recoverySaltBytes,
    VAULT_V2_ITERATIONS
  );

  const wrappedKeyByPassphrase = await encryptWithKey(masterKeyRawB64, passphraseKek);
  const wrappedKeyByRecovery = await encryptWithKey(masterKeyRawB64, recoveryKek);
  const vaultCheck = await encryptWithKey(CHECK_PLAINTEXT, masterKey);

  const meta = {
    vaultVersion: 2,
    vaultKdfIterations: VAULT_V2_ITERATIONS,
    passphraseSalt: toBase64(passphraseSaltBytes),
    recoverySalt: toBase64(recoverySaltBytes),
    wrappedKeyByPassphrase,
    wrappedKeyByRecovery,
    vaultCheck,
    vaultUpdatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, "users", uid), meta, { merge: true });
  writeCachedVaultMeta(uid, meta);
  await storeSessionKey(uid, masterKey, { rememberDevice });

  return { ok: true, recoveryKey };
}

/**
 * Unlocks either a Vault v2 (wrapped master key) or a legacy v1 vault.
 */
export async function unlockVaultWithPassphrase(uid, passphrase, { rememberDevice = true } = {}) {
  if (!uid || !passphrase) return false;
  const meta = await fetchVaultMetadata(uid);
  if (!meta) return false;

  if (meta.vaultVersion === 2 && meta.wrappedKeyByPassphrase && meta.passphraseSalt) {
    try {
      const saltBytes = fromBase64(meta.passphraseSalt);
      const iterations = Number(meta.vaultKdfIterations) || VAULT_V2_ITERATIONS;
      const passphraseKek = await deriveKek(passphrase, saltBytes, iterations);
      const masterKeyRawB64 = await decryptWithKey(meta.wrappedKeyByPassphrase, passphraseKek);
      const masterKey = await importRawAesKey(fromBase64(masterKeyRawB64));
      const verified = await decryptWithKey(meta.vaultCheck, masterKey);
      if (verified !== CHECK_PLAINTEXT) return false;

      await storeSessionKey(uid, masterKey, { rememberDevice });
      return true;
    } catch {
      return false;
    }
  }

  // Legacy v1 fallback — fail closed if no trusted vaultCheck token exists
  if (!meta.vaultCheck || !isEncryptedValue(meta.vaultCheck)) {
    return false;
  }
  try {
    const key = await deriveLegacyV1Key(passphrase, uid);
    const decrypted = await decryptWithKey(meta.vaultCheck, key);
    if (decrypted !== CHECK_PLAINTEXT) return false;
    await storeSessionKey(uid, key, { rememberDevice });
    return true;
  } catch {
    return false;
  }
}

/**
 * Recovers a Vault v2 using the one-time Recovery Key and sets a new Sanctuary Passphrase
 * without losing access to any existing encrypted entries. Rotates the Recovery Key.
 */
export async function recoverVaultWithRecoveryKey(uid, recoveryKey, newPassphrase, { rememberDevice = true } = {}) {
  if (!uid) throw new Error("You must be signed in to recover your vault.");
  if (!newPassphrase || newPassphrase.length < 8) {
    throw new Error("New sanctuary passphrase must be at least 8 characters.");
  }

  const normalized = normalizeRecoveryKey(recoveryKey);
  if (normalized.length < 16) {
    throw new Error("Please enter your full QALB recovery key.");
  }

  const meta = await fetchVaultMetadata(uid);
  if (!meta || meta.vaultVersion !== 2 || !meta.wrappedKeyByRecovery || !meta.recoverySalt) {
    throw new Error("Recovery key is only available for Vault v2 accounts.");
  }

  let masterKey;
  let masterKeyRawB64;
  try {
    const recoverySaltBytes = fromBase64(meta.recoverySalt);
    const iterations = Number(meta.vaultKdfIterations) || VAULT_V2_ITERATIONS;
    const recoveryKek = await deriveKek(normalized, recoverySaltBytes, iterations);
    masterKeyRawB64 = await decryptWithKey(meta.wrappedKeyByRecovery, recoveryKek);
    masterKey = await importRawAesKey(fromBase64(masterKeyRawB64));
    const verified = await decryptWithKey(meta.vaultCheck, masterKey);
    if (verified !== CHECK_PLAINTEXT) {
      throw new Error("Invalid recovery key.");
    }
  } catch {
    throw new Error("Incorrect recovery key. Please double-check every character.");
  }

  const newRecoveryKey = generateRecoveryKey();
  const newPassphraseSalt = window.crypto.getRandomValues(new Uint8Array(16));
  const newRecoverySalt = window.crypto.getRandomValues(new Uint8Array(16));

  const newPassphraseKek = await deriveKek(newPassphrase, newPassphraseSalt, VAULT_V2_ITERATIONS);
  const newRecoveryKek = await deriveKek(
    normalizeRecoveryKey(newRecoveryKey),
    newRecoverySalt,
    VAULT_V2_ITERATIONS
  );

  const updatedMeta = {
    vaultVersion: 2,
    vaultKdfIterations: VAULT_V2_ITERATIONS,
    passphraseSalt: toBase64(newPassphraseSalt),
    recoverySalt: toBase64(newRecoverySalt),
    wrappedKeyByPassphrase: await encryptWithKey(masterKeyRawB64, newPassphraseKek),
    wrappedKeyByRecovery: await encryptWithKey(masterKeyRawB64, newRecoveryKek),
    vaultCheck: meta.vaultCheck,
    vaultUpdatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, "users", uid), updatedMeta, { merge: true });
  writeCachedVaultMeta(uid, updatedMeta);
  await storeSessionKey(uid, masterKey, { rememberDevice });

  return { ok: true, recoveryKey: newRecoveryKey };
}

export class VaultLockedError extends Error {
  constructor(
    message = "Your Sanctuary Vault is locked. Unlock or set up your Sanctuary Passphrase before saving encrypted entries."
  ) {
    super(message);
    this.name = "VaultLockedError";
    this.code = "VAULT_LOCKED";
  }
}

export function isVaultLockedError(err) {
  return Boolean(err && (err.code === "VAULT_LOCKED" || err.name === "VaultLockedError"));
}

/**
 * Fail-closed encryption: NEVER returns plaintext if the vault key is unavailable.
 * Throws VaultLockedError so callers refuse to save unencrypted personal data.
 */
export async function encryptText(plainText, uid) {
  if (!plainText || typeof plainText !== "string") return plainText;
  if (isEncryptedValue(plainText)) return plainText;
  const key = await getSessionKey(uid);
  if (!key) {
    throw new VaultLockedError();
  }
  return encryptWithKey(plainText, key);
}

export async function decryptText(value, uid) {
  if (!value || typeof value !== "string" || !isEncryptedValue(value)) {
    return value;
  }
  const key = await getSessionKey(uid);
  if (!key) {
    return "🔒 Encrypted entry — unlock your Sanctuary to view.";
  }
  try {
    return await decryptWithKey(value, key);
  } catch {
    return "🔒 Could not decrypt with current passphrase.";
  }
}

export function lockVault(uid) {
  if (!uid || typeof window === "undefined") return;
  memoryKeyCache.delete(uid);
  idbDeleteKey(uid).catch(() => {});
  try {
    sessionStorage.removeItem(vaultSessionKey(uid));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalUserSession() {
  memoryKeyCache.clear();
  idbDeleteKey(null).catch(() => {});
  try {
    // Clear active vault keys and unsaved session drafts on sign-out,
    // while preserving account-scoped Ask QalbSense 30-day saved history.
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith("qalbsense_vault_key_") || k.startsWith("qalbsense_journal_draft_")) {
        sessionStorage.removeItem(k);
      }
    });
    Object.keys(localStorage).forEach((k) => {
      if (
        k.startsWith("qalbsense_journal_draft_") ||
        k.startsWith("qalbsense_latest_mood_") ||
        k.startsWith("qalbsense_last_ayah_") ||
        k.startsWith("qalbsense_sunnah_ai_suggestions_") ||
        k === "qalbsense_email_link_pending"
      ) {
        localStorage.removeItem(k);
      }
    });
  } catch {
    // ignore storage errors
  }
}
