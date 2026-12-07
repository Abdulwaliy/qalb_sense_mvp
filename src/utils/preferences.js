// src/utils/preferences.js
// Lightweight non-sensitive UI preferences (preferred greeting name, Arabic text scale,
// heart focus intentions, and first-time onboarding completion flag).

const prefKey = (uid) => `qalbsense_prefs_${uid || "guest"}`;

const ARABIC_SCALES = {
  sm: 0.9,
  md: 1,
  lg: 1.18,
};

export function getUserPreferences(uid) {
  try {
    const raw = localStorage.getItem(prefKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        displayName: String(parsed?.displayName || "").trim(),
        arabicSize: ["sm", "md", "lg"].includes(parsed?.arabicSize) ? parsed.arabicSize : "md",
        intentions: Array.isArray(parsed?.intentions) ? parsed.intentions.slice(0, 3) : [],
        onboardingCompleted: Boolean(parsed?.onboardingCompleted),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { displayName: "", arabicSize: "md", intentions: [], onboardingCompleted: false };
}

export function saveUserPreferences(uid, patch = {}) {
  const current = getUserPreferences(uid);
  const next = {
    displayName:
      patch.displayName !== undefined ? String(patch.displayName || "").trim().slice(0, 40) : current.displayName,
    arabicSize: ["sm", "md", "lg"].includes(patch.arabicSize) ? patch.arabicSize : current.arabicSize,
    intentions: Array.isArray(patch.intentions) ? patch.intentions.slice(0, 3) : current.intentions,
    onboardingCompleted:
      typeof patch.onboardingCompleted === "boolean"
        ? patch.onboardingCompleted
        : current.onboardingCompleted,
  };
  try {
    localStorage.setItem(prefKey(uid), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  applyDisplayPreferences(next);
  return next;
}

export function applyDisplayPreferences(prefs) {
  if (typeof document === "undefined") return;
  const scale = ARABIC_SCALES[prefs?.arabicSize] || 1;
  document.documentElement.style.setProperty("--qalb-arabic-scale", String(scale));
}
