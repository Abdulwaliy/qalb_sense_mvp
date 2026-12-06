import { auth } from "./firebase.js";
import {
  clearLocalUserSession,
  hasVaultConfigured,
  setupVaultPassphrase,
  unlockVaultWithPassphrase,
} from "../utils/crypto.js";
import {
  evaluatePasswordStrength,
  validateRegistrationEmail,
} from "../utils/authValidation.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendEmailVerification,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  reload,
  deleteUser,
} from "firebase/auth";

const EMAIL_LINK_STORAGE_KEY = "qalbsense_email_link_pending";

const REMOTE_API_URL = "https://qalb-sense-mvp.onrender.com";

function getApiUrls(endpointPath) {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  return configuredUrl
    ? [`${configuredUrl}${endpointPath}`]
    : isLocalhost
    ? [`http://localhost:5000${endpointPath}`, `${REMOTE_API_URL}${endpointPath}`]
    : [`${REMOTE_API_URL}${endpointPath}`];
}

async function postAuthApi(endpointPath, payload, timeoutMs = 8000) {
  const urls = getApiUrls(endpointPath);
  let lastError = null;
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      lastError = err;
    }
  }
  return { ok: false, status: 0, data: {}, networkError: lastError };
}

async function validateEmailDomainWithServer(email) {
  const res = await postAuthApi("/api/auth/validate-email", { email }, 5000);
  if (res.status === 429) {
    return { valid: false, reason: res.data?.reason || "Too many attempts. Please wait a moment." };
  }
  if (res.ok && res.data) return res.data;
  return { valid: true };
}

function createAuthValidationError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

export const requestSignupOtp = async (email) => {
  const emailCheck = validateRegistrationEmail(email);
  if (!emailCheck.valid) {
    throw createAuthValidationError("auth/invalid-registration-email", emailCheck.error);
  }
  const res = await postAuthApi("/api/auth/send-otp", { email: emailCheck.normalizedEmail }, 10000);
  if (!res.ok && res.status >= 400) {
    throw createAuthValidationError(
      res.status === 429 ? "auth/too-many-requests" : "auth/invalid-registration-email",
      res.data?.error || "Could not validate or send verification code."
    );
  }
  if (res.ok && res.data?.otpRequired) {
    return { otpRequired: true, email: emailCheck.normalizedEmail };
  }
  return { otpRequired: false, email: emailCheck.normalizedEmail };
};

export const verifySignupOtp = async (email, code) => {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanCode = String(code || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanCode)) {
    throw createAuthValidationError("auth/invalid-otp", "Enter the 6-digit verification code.");
  }
  const res = await postAuthApi("/api/auth/verify-otp", { email: cleanEmail, code: cleanCode }, 8000);
  if (!res.ok || !res.data?.verified) {
    throw createAuthValidationError(
      "auth/invalid-otp",
      res.data?.error || "Invalid or expired code. Please try again."
    );
  }
  return true;
};

export const signUp = async (email, password, { preVerifiedViaOtp = false } = {}) => {
  const emailCheck = validateRegistrationEmail(email);
  if (!emailCheck.valid) {
    throw createAuthValidationError("auth/invalid-registration-email", emailCheck.error);
  }

  const strength = evaluatePasswordStrength(password, emailCheck.normalizedEmail);
  if (!strength.isStrong) {
    throw createAuthValidationError("auth/weak-password-policy", strength.firstError);
  }

  if (!preVerifiedViaOtp) {
    const domainCheck = await validateEmailDomainWithServer(emailCheck.normalizedEmail);
    if (domainCheck && domainCheck.valid === false) {
      throw createAuthValidationError(
        "auth/invalid-registration-email",
        domainCheck.reason || "This email domain cannot receive emails. Please use a real email address."
      );
    }
  }

  const cred = await createUserWithEmailAndPassword(auth, emailCheck.normalizedEmail, password);
  try {
    await setupVaultPassphrase(cred.user.uid, password);
  } catch {
    // Non-blocking fallback
  }
  try {
    await sendEmailVerification(cred.user, { url: window.location.href });
  } catch {
    // User can resend from the verification screen
  }
  return cred;
};

/**
 * Cleans up a freshly created unverified Firebase account (created within the last 15 mins)
 * when the user cancels verification or realizes they entered a wrong/fake email,
 * preventing unverified zombie accounts in Firebase Auth.
 */
export const discardUnverifiedUser = async () => {
  const current = auth.currentUser;
  if (current && !current.emailVerified) {
    const createdMs = Date.parse(current.metadata?.creationTime || "");
    const isFresh = Number.isFinite(createdMs) && Date.now() - createdMs < 15 * 60 * 1000;
    if (isFresh) {
      try {
        await deleteUser(current);
        clearLocalUserSession();
        return { deleted: true };
      } catch {
        // Fall through to signOut if recent-login is required
      }
    }
  }
  await signOut(auth);
  clearLocalUserSession();
  return { deleted: false };
};

export const resendVerificationEmail = async () => {
  if (!auth.currentUser) {
    throw createAuthValidationError("auth/no-current-user", "Please sign in again to resend verification.");
  }
  await sendEmailVerification(auth.currentUser, { url: window.location.href });
};

export const reloadCurrentUser = async () => {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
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

export const requestEmailSignInLink = async (email) => {
  const emailCheck = validateRegistrationEmail(email);
  if (!emailCheck.valid) {
    throw createAuthValidationError("auth/invalid-registration-email", emailCheck.error);
  }
  const domainCheck = await validateEmailDomainWithServer(emailCheck.normalizedEmail);
  if (domainCheck && domainCheck.valid === false) {
    throw createAuthValidationError(
      "auth/invalid-registration-email",
      domainCheck.reason || "This email domain cannot receive emails. Please use a real email address."
    );
  }

  const redirectUrl = `${window.location.origin}${window.location.pathname}`;
  await sendSignInLinkToEmail(auth, emailCheck.normalizedEmail, {
    url: redirectUrl,
    handleCodeInApp: true,
  });
  try {
    localStorage.setItem(EMAIL_LINK_STORAGE_KEY, emailCheck.normalizedEmail);
  } catch {
    // Cross-device fallback will prompt for email confirmation
  }
  return emailCheck.normalizedEmail;
};

export const checkIsEmailSignInLink = (url = window.location.href) =>
  isSignInWithEmailLink(auth, url);

export const getPendingEmailLinkAddress = () => {
  try {
    return localStorage.getItem(EMAIL_LINK_STORAGE_KEY) || "";
  } catch {
    return "";
  }
};

export const completeEmailLinkSignIn = async (email, url = window.location.href) => {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) {
    throw createAuthValidationError("auth/invalid-email", "Enter the email address you requested the link with.");
  }
  const cred = await signInWithEmailLink(auth, cleanEmail, url);
  try {
    localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
    if (typeof window !== "undefined" && window.history?.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  } catch {
    // Ignore storage/history cleanup errors
  }
  return cred;
};

export const observeAuthState = (callback) =>
  onAuthStateChanged(auth, callback);