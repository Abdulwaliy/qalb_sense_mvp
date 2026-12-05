// Seeds all 6,236 Qur'an verses (Uthmani Arabic + Sahih International English + FTS5 index)
// into server/data/hadith.db so Qur'an RAG searches work across the entire Qur'an locally.
// Usage: node scripts/importQuranSql.mjs

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, "..", "data", "hadith.db");

function cleanTranslation(raw = "") {
  return String(raw || "")
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

async function main() {
  if (!fs.existsSync(DB_PATH)) {
    console.error(`❌ Database not found at ${DB_PATH}. Run import-hadith first.`);
    process.exit(1);
  }

  console.log("📖 Fetching 114 Surahs + 6,236 Qur'an verses & translations...");
  const [chRes, arRes, trRes] = await Promise.all([
    fetch("https://api.quran.com/api/v4/chapters?language=en", { signal: AbortSignal.timeout(20000) }),
    fetch("https://api.quran.com/api/v4/quran/verses/uthmani", { signal: AbortSignal.timeout(30000) }),
    fetch("https://api.quran.com/api/v4/quran/translations/20", { signal: AbortSignal.timeout(30000) }),
  ]);

  if (!chRes.ok || !arRes.ok || !trRes.ok) {
    throw new Error(`Quran.com fetch error: chapters=${chRes.status}, ar=${arRes.status}, tr=${trRes.status}`);
  }

  const [chJson, arJson, trJson] = await Promise.all([chRes.json(), arRes.json(), trRes.json()]);
  const chapters = new Map((chJson.chapters || []).map((c) => [c.id, c.name_simple]));
  const arVerses = arJson.verses || [];
  const trVerses = trJson.translations || [];

  if (arVerses.length !== 6236 || trVerses.length !== 6236) {
    throw new Error(`Expected 6236 verses, got ar=${arVerses.length}, tr=${trVerses.length}`);
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    DROP TABLE IF EXISTS quran_fts;
    DROP TABLE IF EXISTS quran_verses;

    CREATE TABLE quran_verses (
      id INTEGER PRIMARY KEY,
      verseKey TEXT NOT NULL UNIQUE,
      surahNumber INTEGER NOT NULL,
      ayahNumber INTEGER NOT NULL,
      surahName TEXT NOT NULL,
      arabic TEXT NOT NULL,
      translation TEXT NOT NULL
    );

    CREATE INDEX idx_quran_key ON quran_verses(verseKey);
    CREATE INDEX idx_quran_surah ON quran_verses(surahNumber, ayahNumber);
  `);

  const insert = db.prepare(`
    INSERT INTO quran_verses (id, verseKey, surahNumber, ayahNumber, surahName, arabic, translation)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec("BEGIN IMMEDIATE");
  for (let i = 0; i < arVerses.length; i++) {
    const v = arVerses[i];
    const [sStr, aStr] = String(v.verse_key).split(":");
    const surahNumber = Number(sStr);
    const ayahNumber = Number(aStr);
    const surahName = chapters.get(surahNumber) || `Surah ${surahNumber}`;
    const translation = cleanTranslation(trVerses[i]?.text || "");
    insert.run(i + 1, v.verse_key, surahNumber, ayahNumber, surahName, v.text_uthmani, translation);
  }
  db.exec("COMMIT");

  db.exec(`
    CREATE VIRTUAL TABLE quran_fts USING fts5(
      verseKey,
      surahName,
      translation,
      content='quran_verses',
      content_rowid='id'
    );
    INSERT INTO quran_fts(quran_fts) VALUES('rebuild');
    PRAGMA wal_checkpoint(TRUNCATE);
  `);
  db.close();

  console.log(`✅ Seeded 6,236 Qur'an verses + FTS5 index into ${DB_PATH}`);
}

main().catch((err) => {
  console.error("❌ Qur'an import failed:", err);
  process.exit(1);
});
