// src/services/askHistoryService.js
// Encrypted, account-persistent Ask QalbSense conversation history in Firestore.
// Survives sign-out, browser changes, and cleared local data; encrypted client-side
// using the user's fail-closed Sanctuary Vault key (AES-256-GCM).

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase.js";
import { decryptText, encryptText, isEncryptedValue } from "../utils/crypto.js";

const askHistoryCollection = collection(db, "askHistory");

export async function saveAskHistoryItem(userId, entry) {
  if (!userId || !entry?.question) return null;

  const encQuestion = await encryptText(String(entry.question), userId);
  const encAnswer = entry.answer ? await encryptText(String(entry.answer), userId) : "";
  const rawMeta = JSON.stringify({
    sources: Array.isArray(entry.sources) ? entry.sources : [],
    verifiedAyah: entry.verifiedAyah || null,
    verifiedAyahs: Array.isArray(entry.verifiedAyahs) ? entry.verifiedAyahs : [],
    followUps: Array.isArray(entry.followUps) ? entry.followUps : [],
  });
  const encMeta = await encryptText(rawMeta, userId);

  const askedAtMs = entry.askedAt || Date.now();
  const docRef = await addDoc(askHistoryCollection, {
    userId,
    question: encQuestion,
    answer: encAnswer,
    meta: encMeta,
    ayahSource: String(entry.verifiedAyah?.source || entry.ayahSource || ""),
    topics: Array.isArray(entry.topics) ? entry.topics.slice(0, 4) : [],
    encrypted: true,
    encryptionVersion: 1,
    askedAtMs,
    askedAt: serverTimestamp(),
  });

  return {
    ...entry,
    id: docRef.id,
    askedAt: askedAtMs,
    hasEncryptedPayload: true,
  };
}

export async function getUserAskHistory(userId, { maxItems = 40 } = {}) {
  if (!userId) return [];
  try {
    const q = query(askHistoryCollection, where("userId", "==", userId));
    const snapshot = await getDocs(q);

    const items = await Promise.all(
      snapshot.docs.map(async (d) => {
        const data = d.data();
        const rawQuestion = data.question || "";
        const rawAnswer = data.answer || "";
        const rawMeta = data.meta || "";
        const hasEncryptedPayload =
          isEncryptedValue(rawQuestion) || isEncryptedValue(rawAnswer) || isEncryptedValue(rawMeta);

        const question = await decryptText(rawQuestion, userId);
        const answer = rawAnswer ? await decryptText(rawAnswer, userId) : "";
        let parsedMeta = {};
        if (rawMeta) {
          const decryptedMeta = await decryptText(rawMeta, userId);
          if (decryptedMeta && !decryptedMeta.startsWith("🔒")) {
            try {
              parsedMeta = JSON.parse(decryptedMeta);
            } catch {
              parsedMeta = {};
            }
          }
        }

        const askedAt =
          typeof data.askedAtMs === "number"
            ? data.askedAtMs
            : data.askedAt?.toMillis
            ? data.askedAt.toMillis()
            : data.askedAt?.seconds
            ? data.askedAt.seconds * 1000
            : 0;

        return {
          id: d.id,
          question,
          answer,
          sources: Array.isArray(parsedMeta.sources) ? parsedMeta.sources : [],
          verifiedAyah: parsedMeta.verifiedAyah || null,
          verifiedAyahs: Array.isArray(parsedMeta.verifiedAyahs) ? parsedMeta.verifiedAyahs : [],
          followUps: Array.isArray(parsedMeta.followUps) ? parsedMeta.followUps : [],
          ayahSource: data.ayahSource || parsedMeta.verifiedAyah?.source || "",
          topics: Array.isArray(data.topics) ? data.topics : [],
          askedAt,
          hasEncryptedPayload,
          isLocked: question.startsWith("🔒"),
        };
      })
    );

    return items
      .sort((a, b) => (b.askedAt || 0) - (a.askedAt || 0))
      .slice(0, maxItems);
  } catch (err) {
    console.error("Error fetching Ask QalbSense history:", err);
    return [];
  }
}

export async function deleteAskHistoryItem(docId) {
  if (!docId) return;
  await deleteDoc(doc(db, "askHistory", docId));
}

export async function clearUserAskHistory(userId) {
  if (!userId) return;
  const q = query(askHistoryCollection, where("userId", "==", userId));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return;
  const batch = writeBatch(db);
  snapshot.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}
