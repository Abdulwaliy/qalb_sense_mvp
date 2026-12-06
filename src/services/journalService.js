import { collection, addDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase.js";
import { encryptText, decryptText, isEncryptedValue } from "../utils/crypto.js";

const journalCollectionRef = collection(db, "journals"); // just once

export async function addJournal(userId, content, reflection = "") {
  try {
    const encContent = await encryptText(content, userId);
    const encReflection = reflection ? await encryptText(reflection, userId) : "";
    const docRef = await addDoc(journalCollectionRef, {
      userId,
      content: encContent,
      reflection: encReflection,
      encrypted: true,
      encryptionVersion: 1,
      timestamp: new Date(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error adding journal:", error);
    throw error;
  }
}

export async function getUserJournals(userId) {
  try {
    const q = query(
      journalCollectionRef,
      where("userId", "==", userId)
    );
    const snapshot = await getDocs(q);
    return Promise.all(
      snapshot.docs.map(async (d) => {
        const data = d.data();
        const rawContent = data.content || "";
        const rawReflection = data.reflection || "";
        const isLocked =
          isEncryptedValue(rawContent) || isEncryptedValue(rawReflection);
        const content = await decryptText(rawContent, userId);
        const reflection = rawReflection ? await decryptText(rawReflection, userId) : "";
        return {
          id: d.id,
          ...data,
          content,
          reflection,
          hasEncryptedPayload: isLocked,
          isLegacyPlaintext: !isLocked && Boolean(rawContent),
        };
      })
    );
  } catch (error) {
    console.error("Error fetching journals:", error);
    throw error;
  }
}