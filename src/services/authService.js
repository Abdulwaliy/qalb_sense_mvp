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
  clearLocalUserSession();
  return signOut(auth);
};

export const observeAuthState = (callback) =>
  onAuthStateChanged(auth, callback);