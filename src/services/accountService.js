import { updateProfile } from "firebase/auth";
import { auth } from "./firebase.js";
import { logout } from "./authService.js";
import { getUserJournals } from "./journalService.js";
import { getUserReflections } from "./reflectionService.js";
import { getUserMoods } from "./moodService.js";
import { getUserAskHistory } from "./askHistoryService.js";
import { clearLocalUserSession, isVaultUnlocked, VaultLockedError } from "../utils/crypto.js";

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

export async function updateDisplayName(name) {
  const clean = String(name || "").trim().slice(0, 40);
  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: clean });
  }
  return clean;
}

/**
 * Exports all decrypted personal sanctuary records locally as a JSON file.
 * Fails closed if the Sanctuary Vault is locked.
 */
export async function exportMySanctuary(uid) {
  if (!uid || !isVaultUnlocked(uid)) {
    throw new VaultLockedError("Unlock your Sanctuary Vault before exporting your entries.");
  }

  const [journals, reflections, moods, askHistory] = await Promise.all([
    getUserJournals(uid),
    getUserReflections(uid),
    getUserMoods(uid),
    getUserAskHistory(uid, { maxItems: 200 }),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "QalbSense",
    counts: {
      journals: journals.length,
      reflections: reflections.length,
      moods: moods.length,
      askHistory: askHistory.length,
    },
    journals: journals.map((j) => ({
      content: j.content,
      reflection: j.reflection || "",
      timestamp: j.timestamp?.toDate ? j.timestamp.toDate().toISOString() : j.timestamp || null,
    })),
    reflections: reflections.map((r) => ({
      mood: r.mood || "",
      journalContent: r.journalContent || "",
      reflection: r.text || "",
      ayah: r.verifiedAyah?.source || "",
      bookmarked: Boolean(r.bookmarked),
      timestamp: r.createdAt?.toDate ? r.createdAt.toDate().toISOString() : r.timestamp || null,
    })),
    moods: moods.map((m) => ({
      mood: m.mood || "",
      intensity: m.note || "",
      timestamp: m.timestamp?.toDate ? m.timestamp.toDate().toISOString() : m.timestamp || null,
    })),
    askQalbSenseHistory: askHistory.map((a) => ({
      question: a.question,
      answer: a.answer,
      ayahSource: a.ayahSource || "",
      askedAt: a.askedAt ? new Date(a.askedAt).toISOString() : null,
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `qalbsense-sanctuary-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return payload.counts;
}

/**
 * Permanently deletes the user's Firebase Auth account and all Firestore collections
 * via the trusted backend (Google Play Store compliant).
 */
export async function deleteMyAccount() {
  const token = await auth.currentUser?.getIdToken(true);
  if (!token) {
    throw new Error("Please sign in again before deleting your account.");
  }

  const urls = getApiUrls("/api/account");
  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        clearLocalUserSession();
        await logout().catch(() => {});
        return { ok: true };
      }
      const err = new Error(data?.error || `Server returned ${res.status}`);
      err.status = res.status;
      if (res.status === 401 || res.status === 403 || res.status === 429) {
        throw err;
      }
      lastErr = err;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403 || err?.status === 429) {
        throw err;
      }
      lastErr = err;
    }
  }
  throw lastErr || new Error("Unable to delete account right now. Please try again.");
}
