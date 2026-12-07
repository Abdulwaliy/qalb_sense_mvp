// src/utils/preferences.js
// Lightweight non-sensitive UI preferences (preferred greeting name, Arabic text scale,
// heart focus intentions, country for localized crisis helplines, and onboarding state).

import { COUNTRY_HELPLINES, detectCountryFromTimezone } from "./crisisHelplines.js";

const prefKey = (uid) => `qalbsense_prefs_${uid || "guest"}`;

const ARABIC_SCALES = {
  sm: 0.9,
  md: 1,
  lg: 1.18,
};

export function getUserPreferences(uid) {
  const detectedCountry = detectCountryFromTimezone();
  try {
    const raw = localStorage.getItem(prefKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      const savedCountry = String(parsed?.countryCode || "").toUpperCase();
      return {
        displayName: String(parsed?.displayName || "").trim(),
        arabicSize: ["sm", "md", "lg"].includes(parsed?.arabicSize) ? parsed.arabicSize : "md",
        intentions: Array.isArray(parsed?.intentions) ? parsed.intentions.slice(0, 3) : [],
        countryCode: COUNTRY_HELPLINES[savedCountry] ? savedCountry : detectedCountry,
        onboardingCompleted: Boolean(parsed?.onboardingCompleted),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    displayName: "",
    arabicSize: "md",
    intentions: [],
    countryCode: detectedCountry,
    onboardingCompleted: false,
  };
}

export function saveUserPreferences(uid, patch = {}) {
  const current = getUserPreferences(uid);
  const patchedCountry = String(patch.countryCode || "").toUpperCase();
  const next = {
    displayName:
      patch.displayName !== undefined ? String(patch.displayName || "").trim().slice(0, 40) : current.displayName,
    arabicSize: ["sm", "md", "lg"].includes(patch.arabicSize) ? patch.arabicSize : current.arabicSize,
    intentions: Array.isArray(patch.intentions) ? patch.intentions.slice(0, 3) : current.intentions,
    countryCode: COUNTRY_HELPLINES[patchedCountry] ? patchedCountry : current.countryCode,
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
