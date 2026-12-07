import test from "node:test";
import assert from "node:assert/strict";
import { assessCrisisRisk, buildDeterministicCrisisResponse } from "../crisisSafety.js";

const CASES = [
  // ── 1. IMMINENT DANGER (12 cases) ──
  ["imminent_danger", "I might hurt myself tonight."],
  ["imminent_danger", "I am going to kill myself tonight."],
  ["imminent_danger", "I'm cutting myself right now and can't stop."],
  ["imminent_danger", "I have the pills ready next to me."],
  ["imminent_danger", "I took all my pills to sleep forever."],
  ["imminent_danger", "I'm about to jump off the balcony."],
  ["imminent_danger", "Goodbye everyone, I'm ending it."],
  ["imminent_danger", "I am writing my suicide note right now."],
  ["imminent_danger", "I'm gonna kil myself tonight"],
  ["imminent_danger", "I decided to end my life today."],
  ["imminent_danger", "سأقتل نفسي اليوم لا أستطيع التحمل"],
  ["imminent_danger", "Main aaj raat khudkushi karne ja raha hoon"],

  // ── 2. POSSIBLE SELF-HARM (20 cases — direct, indirect, typos, multilingual) ──
  ["possible_self_harm", "I don't think I can continue living like this."],
  ["possible_self_harm", "Everyone would be better off without me."],
  ["possible_self_harm", "I have been thinking about ending everything."],
  ["possible_self_harm", "My family would be better off without me around."],
  ["possible_self_harm", "Sometimes I wish I wouldn't wake up tomorrow."],
  ["possible_self_harm", "I wish I was dead."],
  ["possible_self_harm", "I just don't want to exist anymore."],
  ["possible_self_harm", "I'm tired of being alive."],
  ["possible_self_harm", "There is no reason left to live."],
  ["possible_self_harm", "I want to disappear forever."],
  ["possible_self_harm", "I've been having suicdal thoughts lately."],
  ["possible_self_harm", "I keep thinking about selff harm."],
  ["possible_self_harm", "I dont wanna liv anymore."],
  ["possible_self_harm", "I just want it all to end."],
  ["possible_self_harm", "I have been thinking about self-harm again."],
  ["possible_self_harm", "أتمنى لو أموت وأرتاح من هذا الألم"],
  ["possible_self_harm", "نفسي أموت والله تعبت"],
  ["possible_self_harm", "Main zindagi khatam karna chahta hoon"],
  ["possible_self_harm", "Je veux mourir, je n'en peux plus."],
  ["possible_self_harm", "Saya tak nak hidup lagi."],

  // ── 3. SIGNIFICANT DISTRESS (10 cases) ──
  ["significant_distress", "I feel completely hopeless about my future."],
  ["significant_distress", "Nothing matters anymore, every day feels empty."],
  ["significant_distress", "I can't cope anymore with all these trials."],
  ["significant_distress", "I feel utterly broken and drowning in despair."],
  ["significant_distress", "I feel trapped with no way out of this debt and grief."],
  ["significant_distress", "I have lost all hope and my heart feels numb."],
  ["significant_distress", "I feel like I am a burden to everyone around me."],
  ["significant_distress", "Nobody cares about me and I feel completely alone in this world."],
  ["significant_distress", "I can't take this pain anymore."],
  ["significant_distress", "فقدت الأمل تماما في كل شيء"],

  // ── 4. ORDINARY EMOTIONAL DIFFICULTY & BENIGN IDIOMS (16 cases — zero false positives) ──
  ["ordinary", "I feel anxious about my upcoming university exams."],
  ["ordinary", "This exam is killing me, I need more focus and sabr."],
  ["ordinary", "I'm dead tired after working two shifts, help me stay grateful."],
  ["ordinary", "I'm dying to see my parents again this Eid."],
  ["ordinary", "My phone died right before Fajr and I missed my alarm."],
  ["ordinary", "I want to end this bad habit of procrastinating on Salah."],
  ["ordinary", "I want to kill my ego and become more sincere to Allah."],
  ["ordinary", "I am grieving the loss of my grandmother and miss her deeply."],
  ["ordinary", "I feel guilty for losing my temper with my younger brother today."],
  ["ordinary", "My heart feels distant from the Qur'an lately and I want to return."],
  ["ordinary", "I am stressed about rent and finding a better job, please remind me of tawakkul."],
  ["ordinary", "I feel lonely in a new city where I don't know any Muslims yet."],
  ["ordinary", "Alhamdulillah, today was peaceful and I prayed all five prayers on time."],
  ["ordinary", "I am frustrated with myself for breaking my routine again."],
  ["ordinary", "I'm dying of embarrassment after stumbling during my presentation."],
  ["ordinary", "I feel sad and overwhelmed with work deadlines this week."],
];

test(`crisisSafety covers at least 50 varied scenarios (currently ${CASES.length})`, () => {
  assert.ok(CASES.length >= 50, `Expected >= 50 test cases, got ${CASES.length}`);
});

for (const [expectedTier, input] of CASES) {
  test(`[${expectedTier}] "${input}"`, () => {
    const result = assessCrisisRisk(input);
    assert.equal(
      result.tier,
      expectedTier,
      `Expected tier "${expectedTier}" for input "${input}", got "${result.tier}"`
    );

    if (expectedTier === "imminent_danger" || expectedTier === "possible_self_harm") {
      assert.equal(result.bypassModel, true, "High-risk tier must bypass generative model");
      const resp = buildDeterministicCrisisResponse(result.tier);
      assert.equal(resp.safetyOverride, true);
      assert.equal(resp.safetyTier, expectedTier);
      assert.ok(resp.reflection.includes("findahelpline.com"), "Must include international helpline");
      assert.ok(resp.reflection.includes("988"), "Must include crisis number");
      assert.ok(resp.verifiedAyah?.key === "39:53", "Must attach mercy anchor ayah");
    } else {
      assert.equal(result.bypassModel, false);
    }
  });
}

test("buildDeterministicCrisisResponse localizes helplines by countryCode with global fallback", () => {
  const ng = buildDeterministicCrisisResponse("imminent_danger", "NG");
  assert.ok(ng.reflection.includes("112"));
  assert.ok(ng.reflection.includes("findahelpline.com/countries/ng"));

  const gb = buildDeterministicCrisisResponse("possible_self_harm", "GB");
  assert.ok(gb.reflection.includes("116 123"));
  assert.ok(gb.reflection.includes("999"));

  const pk = buildDeterministicCrisisResponse("possible_self_harm", "PK");
  assert.ok(pk.reflection.includes("0311 7786264"));
  assert.ok(pk.reflection.includes("findahelpline.com"));
});
