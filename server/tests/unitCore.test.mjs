import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeLatinText,
  normalizeArabicText,
  validateGroundedOutput,
  ensureArabicTermsTranslated,
} from "../guardrails.js";
import { reportServerError } from "../errorMonitor.js";
import {
  getSunnahStep,
  hasSunnahStep,
  isSunnahStepPracticed,
} from "../../src/utils/sunnahStep.js";
import {
  getUserPreferences,
  saveUserPreferences,
} from "../../src/utils/preferences.js";

/* ── 1. INDIVIDUAL FUNCTIONS, UTILITIES & BUSINESS LOGIC ── */

test("sunnahStep helpers extract verified actions and preserve practiced state", () => {
  const withStep = {
    verifiedSunnah: {
      action: "  Send salawat upon the Prophet ﷺ today  ",
      source: "Sahih Muslim 408",
      title: "Sending Blessings",
    },
    actionCompleted: false,
  };
  assert.deepEqual(getSunnahStep(withStep), {
    action: "Send salawat upon the Prophet ﷺ today",
    source: "Sahih Muslim 408",
    title: "Sending Blessings",
  });
  assert.equal(hasSunnahStep(withStep), true);
  assert.equal(isSunnahStepPracticed(withStep), false);

  const legacyPracticed = { verifiedSunnah: null, actionCompleted: true };
  assert.equal(getSunnahStep(legacyPracticed), null);
  assert.equal(hasSunnahStep(legacyPracticed), true);
  assert.equal(isSunnahStepPracticed(legacyPracticed), true);

  const noStep = { verifiedSunnah: { action: "   " } };
  assert.equal(getSunnahStep(noStep), null);
  assert.equal(hasSunnahStep(noStep), false);
});

test("preferences utility validates displayName length, arabicSize, and intentions cap", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  const defaults = getUserPreferences("u-pref");
  assert.deepEqual(defaults, {
    displayName: "",
    arabicSize: "md",
    intentions: [],
    onboardingCompleted: false,
  });

  const saved = saveUserPreferences("u-pref", {
    displayName: "  " + "A".repeat(60) + "  ",
    arabicSize: "lg",
    intentions: ["Calm", "Gratitude", "Consistency", "ExtraIgnored"],
    onboardingCompleted: true,
  });
  assert.equal(saved.displayName.length, 40);
  assert.equal(saved.arabicSize, "lg");
  assert.deepEqual(saved.intentions, ["Calm", "Gratitude", "Consistency"]);
  assert.equal(saved.onboardingCompleted, true);

  // Invalid arabicSize falls back to current value
  const afterInvalid = saveUserPreferences("u-pref", { arabicSize: "xxl" });
  assert.equal(afterInvalid.arabicSize, "lg");
});

test("normalizeLatinText and normalizeArabicText strip diacritics and normalize variants", () => {
  assert.equal(normalizeLatinText("  Aṣ-Ṣabr & At-Tawakkul! "), "as sabr at tawakkul");
  assert.equal(normalizeArabicText("إِلَّا مَنْ أَتَى اللَّهَ"), "الا من اتي الله");
});

/* ── 2. INPUT VALIDATION & ERROR HANDLING ── */

test("reportServerError emits sanitized truncated JSON and never throws", () => {
  const logged = [];
  const origErr = console.error;
  console.error = (...args) => logged.push(args.join(" "));
  try {
    reportServerError({
      route: "/api/reflection",
      code: "TEST_ERR",
      message: "x".repeat(400),
      status: 500,
    });
    assert.equal(logged.length, 1);
    assert.ok(logged[0].startsWith("[MONITOR] "));
    const parsed = JSON.parse(logged[0].replace("[MONITOR] ", ""));
    assert.equal(parsed.level, "error");
    assert.equal(parsed.route, "/api/reflection");
    assert.equal(parsed.code, "TEST_ERR");
    assert.equal(parsed.message.length, 240);
  } finally {
    console.error = origErr;
  }
});

/* ── 3. AI RESPONSE PARSING & OUTPUT VALIDATION ── */

test("validateGroundedOutput accepts grounded reflection citing retrieved Qur'an & Hadith", () => {
  const res = validateGroundedOutput(
    "Turn to Allah with patience and hope. As Allah reminds us in 94:5, ease accompanies hardship, and Sahih al-Bukhari 5641 affirms that even small worries expiate sins.",
    {
      allowedSourceText: "Surah Ash-Sharh 94:5 ease with hardship Sahih al-Bukhari 5641",
      allowedVerseKeys: ["94:5"],
    }
  );
  assert.equal(res.valid, true);
});

test("validateGroundedOutput blocks fabricated Qur'an citations and unretrieved Hadith numbers", () => {
  const badVerse = validateGroundedOutput("Allah says in 99:99 to always smile.", {
    allowedSourceText: "Surah 94:5",
    allowedVerseKeys: ["94:5"],
  });
  assert.equal(badVerse.valid, false);
  assert.ok(badVerse.issues.some((i) => i.includes("99:99")));

  const badHadith = validateGroundedOutput("This is reported in Sahih al-Bukhari 99999.", {
    allowedSourceText: "Sahih al-Bukhari 5641",
    allowedVerseKeys: ["94:5"],
  });
  assert.equal(badHadith.valid, false);
  assert.ok(badHadith.issues.some((i) => i.includes("99999")));
});

test("validateGroundedOutput blocks secular self-help, mystical clichés, innovated counts, and fatwas", () => {
  const cases = [
    "Try box breathing and remember the universe is aligning for you.",
    "Recite subhanallah 70 times before sleep every night.",
    "As Rumi said, your heart is the ocean.",
    "It is strictly haram for you to skip this; your fast is invalid.",
  ];
  for (const text of cases) {
    const res = validateGroundedOutput(text, { allowedSourceText: "General Qur'an reminder." });
    assert.equal(res.valid, false, `Should reject: ${text}`);
    assert.ok(res.issues.length > 0);
  }
});

test("validateGroundedOutput strictPrescriptions blocks ungrounded worship prescriptions & exaggerated claims", () => {
  const res = validateGroundedOutput(
    "Perform wudu right now and recite Surah Yasin; it immediately cures all anxiety.",
    {
      allowedSourceText: "Have patience and rely upon Allah.",
      strictPrescriptions: true,
    }
  );
  assert.equal(res.valid, false);
  assert.ok(res.issues.some((i) => i.includes("wudu")));
  assert.ok(res.issues.some((i) => i.includes("Surah Yasin")));
  assert.ok(res.issues.some((i) => i.includes("exaggerated claim")));
});

test("ensureArabicTermsTranslated adds English glosses once without double-glossing", () => {
  const out = ensureArabicTermsTranslated(
    "Hold onto Sabr and Tawakkul in every season while already knowing Shukr (gratitude)."
  );
  assert.ok(out.includes("Sabr (patience)"));
  assert.ok(out.includes("Tawakkul (trust in Allah)"));
  assert.ok(!out.includes("Shukr (gratitude) (gratitude)"));
});
