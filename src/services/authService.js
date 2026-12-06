import { auth } from "./firebase.js";
import {
  clearLocalUserSession,
  hasVaultConfigured,
  setupVaultPassphrase,
  unlockVaultWithPassphrase,
} from "../utils/crypto.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
} from "firebase/auth";

export const signUp = async (email, password) => {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await setupVaultPassphrase(cred.user.uid, password);
  } catch {
    // Non-blocking fallback
  }
  return cred;
};

export const login = async (email, password) => {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  try {
    const configured = await hasVaultConfigured(cred.user.uid);
    if (configured) {
      await unlockVaultWithPassphrase(cred.user.uid, password);
    } else {
      await setupVaultPassphrase(cred.user.uid, password);
    }
  } catch {
    // Non-blocking fallback
  }
  return cred;
};

export const logout = () => {
  return signOut(auth).then(() => {
    clearLocalUserSession();
  });
};

export const requestPasswordReset = (email) =>
  sendPasswordResetEmail(auth, email, { url: window.location.href });

export const observeAuthState = (callback) =>
  onAuthStateChanged(auth, callback);