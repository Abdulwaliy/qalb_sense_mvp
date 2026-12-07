import test, { after, before, beforeEach } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { webcrypto } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rulesPath = path.resolve(__dirname, "../../firestore.rules");
const projectId = "qalbsense-rules-test";

let testEnv;
let validCipherA;
let validCipherB;

async function makeRealCiphertext(text) {
  const key = await webcrypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const buf = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return `enc:v1:${Buffer.from(iv).toString("base64")}:${Buffer.from(buf).toString("base64")}`;
}

before(async () => {
  validCipherA = await makeRealCiphertext("Private Muhasabah entry for user A");
  validCipherB = await makeRealCiphertext("Private Muhasabah entry for user B");

  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: fs.readFileSync(rulesPath, "utf8"),
      host: "127.0.0.1",
      port: Number(process.env.FIRESTORE_EMULATOR_PORT || 8080),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

/* ── Task #8: Plaintext journal with encrypted: false -> DENIED ── */
test("#8 denies journal creation with plaintext content and encrypted: false", async () => {
  const dbA = testEnv.authenticatedContext("uid-A").firestore();
  await assertFails(
    setDoc(doc(dbA, "journals", "j-plain-false"), {
      userId: "uid-A",
      content: "This is readable plaintext",
      reflection: "",
      encrypted: false,
    })
  );
});

/* ── Task #9: Plaintext content with encrypted: true -> DENIED ── */
test("#9 denies plaintext journal, reflection, askHistory, and weeklyDigest even when encrypted: true", async () => {
  const dbA = testEnv.authenticatedContext("uid-A").firestore();

  // Journal with spoofed encrypted: true
  await assertFails(
    setDoc(doc(dbA, "journals", "j-spoof"), {
      userId: "uid-A",
      content: "Plaintext pretending to be encrypted",
      reflection: "",
      encrypted: true,
    })
  );

  // Reflection with spoofed encrypted: true
  await assertFails(
    setDoc(doc(dbA, "reflections", "r-spoof"), {
      userId: "uid-A",
      text: "Plaintext reflection",
      journalContent: "",
      mood: "",
      encrypted: true,
    })
  );

  // Ask History with spoofed encrypted: true
  await assertFails(
    setDoc(doc(dbA, "askHistory", "a-spoof"), {
      userId: "uid-A",
      question: "Plaintext question",
      answer: "",
      meta: "{}",
      encrypted: true,
    })
  );

  // Weekly Digest with spoofed encrypted: true
  await assertFails(
    setDoc(doc(dbA, "weeklyDigests", "uid-A_2026-W49"), {
      userId: "uid-A",
      weekKey: "2026-W49",
      summary: "Plaintext summary",
      sunnahQAWrap: "",
      encryptedTopMoods: "[]",
      encrypted: true,
    })
  );
});

/* ── Valid encrypted creations SUCCEED ── */
test("allows valid AES-256-GCM encrypted journals, reflections, askHistory, and weeklyDigests", async () => {
  const dbA = testEnv.authenticatedContext("uid-A").firestore();

  await assertSucceeds(
    setDoc(doc(dbA, "journals", "j-valid"), {
      userId: "uid-A",
      content: validCipherA,
      reflection: "",
      encrypted: true,
      encryptionVersion: 1,
    })
  );

  await assertSucceeds(
    setDoc(doc(dbA, "reflections", "r-valid"), {
      userId: "uid-A",
      text: validCipherA,
      journalContent: validCipherA,
      mood: validCipherA,
      encrypted: true,
      encryptionVersion: 1,
    })
  );

  await assertSucceeds(
    setDoc(doc(dbA, "askHistory", "a-valid"), {
      userId: "uid-A",
      question: validCipherA,
      answer: validCipherA,
      meta: validCipherA,
      encrypted: true,
      encryptionVersion: 1,
    })
  );

  await assertSucceeds(
    setDoc(doc(dbA, "weeklyDigests", "uid-A_2026-W49"), {
      userId: "uid-A",
      weekKey: "2026-W49",
      summary: validCipherA,
      sunnahQAWrap: "",
      encryptedTopMoods: validCipherA,
      encrypted: true,
      encryptionVersion: 1,
    })
  );
});

/* ── Task #10: Cross-user isolation on journals, reflections, moods, askHistory, weeklyDigests ── */
test("#10 denies user A from reading or deleting user B's private documents", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore();
    await setDoc(doc(adminDb, "journals", "j-B"), { userId: "uid-B", content: validCipherB, encrypted: true });
    await setDoc(doc(adminDb, "reflections", "r-B"), { userId: "uid-B", text: validCipherB, encrypted: true });
    await setDoc(doc(adminDb, "askHistory", "a-B"), { userId: "uid-B", question: validCipherB, meta: validCipherB, encrypted: true });
    await setDoc(doc(adminDb, "weeklyDigests", "uid-B_2026-W49"), { userId: "uid-B", summary: validCipherB, encryptedTopMoods: validCipherB, encrypted: true });
    await setDoc(doc(adminDb, "users", "uid-B"), { vaultVersion: 2, vaultCheck: validCipherB });
  });

  const dbA = testEnv.authenticatedContext("uid-A").firestore();
  await assertFails(getDoc(doc(dbA, "journals", "j-B")));
  await assertFails(deleteDoc(doc(dbA, "journals", "j-B")));
  await assertFails(getDoc(doc(dbA, "reflections", "r-B")));
  await assertFails(getDoc(doc(dbA, "askHistory", "a-B")));
  await assertFails(getDoc(doc(dbA, "weeklyDigests", "uid-B_2026-W49")));
  await assertFails(getDoc(doc(dbA, "users", "uid-B")));
});

/* ── Ownership immutability, vault metadata, direct aiConsent block, waitlist lockdown ── */
test("enforces userId immutability, blocks direct aiConsent writes, and locks down waitlist", async () => {
  const dbA = testEnv.authenticatedContext("uid-A").firestore();
  const anonDb = testEnv.unauthenticatedContext().firestore();

  // Seed a reflection owned by uid-A
  await assertSucceeds(
    setDoc(doc(dbA, "reflections", "r-own"), {
      userId: "uid-A",
      text: validCipherA,
      encrypted: true,
      bookmarked: false,
    })
  );

  // Updating allowed flag succeeds; changing userId fails
  await assertSucceeds(updateDoc(doc(dbA, "reflections", "r-own"), { bookmarked: true }));
  await assertFails(updateDoc(doc(dbA, "reflections", "r-own"), { userId: "uid-B" }));

  // Allowed vault metadata write succeeds; direct aiConsent write fails
  await assertSucceeds(
    setDoc(doc(dbA, "users", "uid-A"), { vaultVersion: 2, vaultCheck: validCipherA }, { merge: true })
  );
  await assertFails(
    setDoc(doc(dbA, "users", "uid-A"), { aiConsent: { granted: true, version: "2026-12-v1" } }, { merge: true })
  );

  // Unauthenticated waitlist get & create are both denied
  await assertFails(getDoc(doc(anonDb, "waitlist", "victim%40example.com")));
  await assertFails(
    setDoc(doc(anonDb, "waitlist", "victim%40example.com"), { email: "victim@example.com", source: "landing-page" })
  );
});
