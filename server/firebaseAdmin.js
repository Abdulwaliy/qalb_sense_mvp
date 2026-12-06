import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

let cachedDb = null;
let cachedAuth = null;

function parseServiceAccountFromEnv() {
  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.private_key && typeof parsed.private_key === "string") {
        parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
      }
      return parsed;
    } catch (err) {
      throw new Error(`Invalid FIREBASE_SERVICE_ACCOUNT_JSON: ${err.message}`);
    }
  }

  const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = String(process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || "").trim();

  if (projectId && clientEmail && privateKey) {
    return {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

export function isFirebaseAdminConfigured() {
  return Boolean(
    String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim() ||
      (String(process.env.FIREBASE_PROJECT_ID || "").trim() &&
        String(process.env.FIREBASE_CLIENT_EMAIL || "").trim() &&
        String(process.env.FIREBASE_PRIVATE_KEY || "").trim()) ||
      String(process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim()
  );
}

function ensureAdminApp() {
  if (!getApps().length) {
    const serviceAccount = parseServiceAccountFromEnv();
    if (serviceAccount) {
      initializeApp({
        credential: cert(serviceAccount),
      });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      initializeApp({
        credential: applicationDefault(),
      });
    } else {
      throw new Error(
        "Firebase Admin credentials are not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY)."
      );
    }
  }
}

export function getAdminFirestore() {
  if (cachedDb) return cachedDb;
  ensureAdminApp();
  cachedDb = getFirestore();
  return cachedDb;
}

export function getAdminAuth() {
  if (cachedAuth) return cachedAuth;
  ensureAdminApp();
  cachedAuth = getAuth();
  return cachedAuth;
}

export { FieldValue };
