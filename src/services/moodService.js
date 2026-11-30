// src/services/moodService.js
import { collection, addDoc, getDocs, query, where, doc, updateDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { encryptText, decryptText, isEncryptedValue } from "../utils/crypto.js";

const moodCollection = collection(db, "moods");

export async function logMood(userId, mood, note = "") {
  try {
    const encMood = await encryptText(mood, userId);
    const encNote = note ? await encryptText(note, userId) : "";
    const docRef = await addDoc(moodCollection, {
      userId,
      mood: encMood,
      note: encNote,
      encrypted: isEncryptedValue(encMood),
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
    const encNote = userId && note ? await encryptText(note, userId) : note;
    await updateDoc(doc(db, "moods", moodId), { note: encNote });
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
        const mood = await decryptText(data.mood || "", userId);
        const note = data.note ? await decryptText(data.note, userId) : "";
        return { id: d.id, ...data, mood, note };
      })
    );
  } catch (error) {
    console.error("Error fetching moods:", error);
    throw error;
  }
}