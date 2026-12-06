// src/utils/crypto.js
// Zero-cost client-side AES-GCM 256-bit encryption using the browser's Web Crypto API.
// Encrypted payloads are prefixed with "enc:v1:" so legacy plaintext entries remain readable.

import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../services/firebase.js";

const ENC_PREFIX = "enc:v1:";
const CHECK_PLAINTEXT = "qalbsense-vault-verified-v1";

const vaultSessionKey = (uid) => `qalbsense_vault_key_${uid}`;
const vaultCheckKey = (uid) => `qalbsense_vault_check_${uid}`;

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

async function deriveAesKey(passphrase, uid) {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode(`qalbsense-salt:${uid}`),
      iterations: 100000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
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

async function storeSessionKey(uid, key) {
  const raw = await window.crypto.subtle.exportKey("raw", key);
  sessionStorage.setItem(vaultSessionKey(uid), toBase64(raw));
}

async function getSessionKey(uid) {
  if (!uid || typeof window === "undefined" || !window.crypto?.subtle) return null;
  const b64 = sessionStorage.getItem(vaultSessionKey(uid));
  if (!b64) return null;
  try {
    const raw = fromBase64(b64);
    return await window.crypto.subtle.importKey(
      "raw",
      raw,
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"]
    );
  } catch {
    return null;
  }
}

export function isEncryptedValue(value) {
  return typeof value === "string" && value.startsWith(ENC_PREFIX);
}

export function isVaultUnlocked(uid) {
  if (!uid || typeof window === "undefined") return false;
  return Boolean(sessionStorage.getItem(vaultSessionKey(uid)));
}

export async function hasVaultConfigured(uid) {
  if (!uid) return false;
  if (localStorage.getItem(vaultCheckKey(uid))) return true;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists() && snap.data()?.vaultCheck) {
      localStorage.setItem(vaultCheckKey(uid), snap.data().vaultCheck);
      return true;
    }
  } catch {
    // ignore Firestore read error if users doc doesn't exist yet
  }
  return false;
}

export async function setupVaultPassphrase(uid, passphrase) {
  if (!uid || !passphrase || passphrase.length < 4) {
    throw new Error("Passphrase must be at least 4 characters.");
  }
  const key = await deriveAesKey(passphrase, uid);
  const checkToken = await encryptWithKey(CHECK_PLAINTEXT, key);
  localStorage.setItem(vaultCheckKey(uid), checkToken);
  await storeSessionKey(uid, key);

  try {
    await setDoc(doc(db, "users", uid), { vaultCheck: checkToken }, { merge: true });
  } catch {
    // Local check still works even if users collection rule isn't configured yet
  }
  return true;
}

export async function unlockVaultWithPassphrase(uid, passphrase) {
  if (!uid || !passphrase) return false;
  const key = await deriveAesKey(passphrase, uid);

  let checkToken = localStorage.getItem(vaultCheckKey(uid));
  if (!checkToken) {
    try {
      const snap = await getDoc(doc(db, "users", uid));
      if (snap.exists() && snap.data()?.vaultCheck) {
        checkToken = snap.data().vaultCheck;
        localStorage.setItem(vaultCheckKey(uid), checkToken);
      }
    } catch {
      // ignore
    }
  }

  if (checkToken && isEncryptedValue(checkToken)) {
    try {
      const decrypted = await decryptWithKey(checkToken, key);
      if (decrypted !== CHECK_PLAINTEXT) return false;
    } catch {
      return false;
    }
  }

  await storeSessionKey(uid, key);
  return true;
}

export async function encryptText(plainText, uid) {
  if (!plainText || typeof plainText !== "string") return plainText;
  if (isEncryptedValue(plainText)) return plainText;
  const key = await getSessionKey(uid);
  if (!key) return plainText;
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
  try {
    sessionStorage.removeItem(vaultSessionKey(uid));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalUserSession() {
  try {
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith("qalbsense_vault_key_")) sessionStorage.removeItem(k);
    });
    Object.keys(localStorage).forEach((k) => {
      if (
        k.startsWith("qalbsense_journal_draft_") ||
        k.startsWith("qalbsense_latest_mood_") ||
        k.startsWith("qalbsense_last_ayah_") ||
        k.startsWith("qalbsense_sunnah_qa_recent_") ||
        k.startsWith("qalbsense_sunnah_qa_history_") ||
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
