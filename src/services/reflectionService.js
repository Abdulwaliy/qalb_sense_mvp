import { db } from "./firebase.js";
import { encryptText, decryptText, isEncryptedValue } from "../utils/crypto.js";
import {
  collection,
  addDoc,
  doc,
  updateDoc,
  query,
  where,
  getDocs,
} from "firebase/firestore";

/* ---------------- SAVE REFLECTION ---------------- */
export const saveReflection = async (userId, data) => {
  try {
    const refCollection = collection(db, "reflections");
    const now = new Date();
    const rawText = data.text || "";
    const rawJournal = data.journalContent || data.journal || "";
    const encText = await encryptText(rawText, userId);
    const encJournal = rawJournal ? await encryptText(rawJournal, userId) : "";
    const encMood = data.mood ? await encryptText(data.mood, userId) : "";

    const docRef = await addDoc(refCollection, {
      userId,
      text: encText,
      journalContent: encJournal,
      encrypted: true,
      encryptionVersion: 1,
      mood: encMood,
      verifiedAyah: data.verifiedAyah || null,
      verifiedSunnah: data.verifiedSunnah || null,
      bookmarked: false,
      actionCompleted: false,
      createdAt: now,
      timestamp: now,
    });

    return docRef;
  } catch (err) {
    console.error("❌ Error saving reflection:", err);
    throw err;
  }
};

/* ---------------- UPDATE REFLECTION FLAG ---------------- */
export const toggleReflectionFlag = async (reflectionId, field, value) => {
  try {
    const refDoc = doc(db, "reflections", reflectionId);
    await updateDoc(refDoc, { [field]: value });
  } catch (err) {
    console.error(`❌ Error updating ${field}:`, err);
    throw err;
  }
};

/* ---------------- GET USER REFLECTIONS ---------------- */
export const getUserReflections = async (userId) => {
  try {
    const refCollection = collection(db, "reflections");

    const q = query(
      refCollection,
      where("userId", "==", userId)
    );

    const snapshot = await getDocs(q);

    const reflections = await Promise.all(
      snapshot.docs.map(async (d) => {
        const data = d.data();
        const rawText = data.text || "";
        const rawJournal = data.journalContent || data.journal || "";
        const hasEncryptedPayload =
          isEncryptedValue(rawText) || isEncryptedValue(rawJournal);
        const text = await decryptText(rawText, userId);
        const journalContent = rawJournal ? await decryptText(rawJournal, userId) : "";
        const mood = data.mood ? await decryptText(data.mood, userId) : "";
        return {
          id: d.id,
          ...data,
          text,
          journalContent,
          mood,
          hasEncryptedPayload,
          isLegacyPlaintext: !hasEncryptedPayload && Boolean(rawText),
        };
      })
    );

    // Sort safely by createdAt or timestamp (handles Firestore + JS Date)
    return reflections.sort((a, b) => {
      const aRaw = a.createdAt || a.timestamp;
      const bRaw = b.createdAt || b.timestamp;

      const aTime = aRaw?.toDate
        ? aRaw.toDate().getTime()
        : aRaw?.seconds
        ? aRaw.seconds * 1000
        : new Date(aRaw || 0).getTime();

      const bTime = bRaw?.toDate
        ? bRaw.toDate().getTime()
        : bRaw?.seconds
        ? bRaw.seconds * 1000
        : new Date(bRaw || 0).getTime();

      return bTime - aTime;
    });

  } catch (err) {
    console.error("❌ Error fetching reflections:", err);
    return [];
  }
};
