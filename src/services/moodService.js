// src/services/moodService.js
import { collection, addDoc, getDocs, query, where, doc, updateDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { encryptText, decryptText, isEncryptedValue, VaultLockedError } from "../utils/crypto.js";

const moodCollection = collection(db, "moods");

export async function logMood(userId, mood, note = "") {
  try {
    const encMood = await encryptText(mood, userId);
    const encNote = note ? await encryptText(note, userId) : "";
    const docRef = await addDoc(moodCollection, {
      userId,
      mood: encMood,
      note: encNote,
      encrypted: true,
      encryptionVersion: 1,
      timestamp: new Date(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error logging mood:", error);
    throw error;
  }
}

export async function updateMoodNote(moodId, note, userId = "") {
  if (!moodId) return;
  try {
    if (note && !userId) {
      throw new VaultLockedError("User ID is required to encrypt mood updates.");
    }
    const encNote = note ? await encryptText(note, userId) : "";
    await updateDoc(doc(db, "moods", moodId), {
      note: encNote,
      encrypted: true,
      encryptionVersion: 1,
    });
  } catch (error) {
    console.error("Error updating mood intensity:", error);
    throw error;
  }
}

export async function getUserMoods(userId) {
  try {
    const q = query(moodCollection, where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return Promise.all(
      snapshot.docs.map(async (d) => {
        const data = d.data();
        const rawMood = data.mood || "";
        const rawNote = data.note || "";
        const hasEncryptedPayload = isEncryptedValue(rawMood) || isEncryptedValue(rawNote);
        const mood = await decryptText(rawMood, userId);
        const note = rawNote ? await decryptText(rawNote, userId) : "";
        return {
          id: d.id,
          ...data,
          mood,
          note,
          hasEncryptedPayload,
          isLegacyPlaintext: !hasEncryptedPayload && Boolean(rawMood),
        };
      })
    );
  } catch (error) {
    console.error("Error fetching moods:", error);
    throw error;
  }
}