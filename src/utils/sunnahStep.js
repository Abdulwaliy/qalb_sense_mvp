/**
 * A reflection only "has a Sunnah step" when it actually cites a verified Hadith
 * whose curated entry carries a concrete action (saved as `verifiedSunnah.action`).
 * Reflections that are pure Qur'an / heart prose have no step and nothing to practice.
 */
export function getSunnahStep(reflection) {
  const sunnah = reflection?.verifiedSunnah;
  const action = typeof sunnah?.action === "string" ? sunnah.action.trim() : "";
  if (!action) return null;
  return {
    action,
    source: sunnah.source || "",
    title: sunnah.title || "",
  };
}

/**
 * True when the reflection offers a Sunnah step. Older reflections that the user already
 * marked as practiced (before steps were tied to a Hadith) still count so progress is kept.
 */
export function hasSunnahStep(reflection) {
  return Boolean(getSunnahStep(reflection)) || reflection?.actionCompleted === true;
}

export function isSunnahStepPracticed(reflection) {
  return hasSunnahStep(reflection) && reflection?.actionCompleted === true;
}
