import { collection, addDoc, doc, setDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase.js";
import { encryptText, decryptText, isEncryptedValue } from "../utils/crypto.js";

const journalCollectionRef = collection(db, "journals"); // just once

export async function addJournal(userId, content, reflection = "", idempotencyId = "") {
  try {
    const encContent = await encryptText(content, userId);
    const encReflection = reflection ? await encryptText(reflection, userId) : "";
    const payload = {
      userId,
      content: encContent,
      reflection: encReflection,
      encrypted: true,
      encryptionVersion: 1,
      timestamp: new Date(),
    };
    if (idempotencyId) {
      const cleanId = String(idempotencyId).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
      if (cleanId) {
        const ref = doc(db, "journals", cleanId);
        await setDoc(ref, payload);
        return ref.id;
      }
    }
    const docRef = await addDoc(journalCollectionRef, payload);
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