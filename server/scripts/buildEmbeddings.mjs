// Precomputes 768-dim Gemini embeddings (gemini-embedding-001) into SQLite:
// - Respects Gemini Free Tier's 100 items/minute limit (BATCH_SIZE=90 + 62s window wait, minimal 429s)
// - Prioritizes Heart, Character & Emotional Wellness Qur'an verses & Hadiths FIRST
// - Resumable: skips already embedded rows automatically
// Usage:
//   node scripts/buildEmbeddings.mjs              (embeds all queued rows)
//   node scripts/buildEmbeddings.mjs --limit 270  (embeds up to 270 priority rows quickly, ~2 mins)

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, "..");
const DB_PATH = path.join(SERVER_DIR, "data", "hadith.db");

function loadEnvIfNeeded() {
  if (process.env.GEMINI_API_KEY) return;
  const envPath = path.join(SERVER_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]] && val) process.env[m[1]] = val;
  }
}

loadEnvIfNeeded();

const EMBED_DIM = 768;
const BATCH_SIZE = 90;
const RATE_WINDOW_MS = 62000;
const WELLNESS_TERM_RE =
  /\b(heart|hearts|patience|patient|mercy|forgiv|despair|grief|grieve|sorrow|fear|afraid|worry|worried|trust|relies|rely|burden|ease|hardship|envy|envier|jealous|anger|angry|parents|grateful|thankful|soul|repent|tranquil|satan|whisper|kindness|gentle|humble|hopeful|hope)\b/i;

function parseLimitArg() {
  const idx = process.argv.indexOf("--limit");
  if (idx !== -1 && process.argv[idx + 1]) {
    const n = Number(process.argv[idx + 1]);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : Infinity;
  }
  return Infinity;
}

async function batchEmbedTexts(texts) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY in environment");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key=${encodeURIComponent(apiKey)}`;
  const body = JSON.stringify({
    requests: texts.map((t) => ({
      model: "models/gemini-embedding-001",
      outputDimensionality: EMBED_DIM,
      content: { parts: [{ text: String(t || "").slice(0, 600) }] },
    })),
  });

  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(30000),
    });

    if (res.ok) {
      const data = await res.json();
      return (data.embeddings || []).map((e) => e.values);
    }

    const errText = await res.text().catch(() => "");
    if (res.status === 429 || res.status >= 500) {
      const retryMatch = errText.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
      const waitMs = retryMatch ? (Number(retryMatch[1]) + 3) * 1000 : RATE_WINDOW_MS;
      console.warn(`⏳ Gemini (${res.status}) — waiting ${(waitMs / 1000).toFixed(0)}s...`);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    throw new Error(`Gemini batchEmbed error (${res.status}): ${errText.slice(0, 240)}`);
  }
  throw new Error("Exhausted retries on Gemini batchEmbedContents");
}

function vectorToBlob(vec) {
  const f32 = new Float32Array(vec);
  return new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
}

async function embedTableRows({ db, tableName, idCol, rows, formatText, maxItems }) {
  const existingRows = db.prepare(`SELECT ${idCol} AS id FROM ${tableName}`).all();
  const existingSet = new Set(existingRows.map((r) => r.id));
  let pending = rows.filter((r) => !existingSet.has(r[idCol]));
  if (Number.isFinite(maxItems)) {
    pending = pending.slice(0, Math.max(0, maxItems));
  }

  console.log(`🧠 ${tableName}: ${existingSet.size} cached, ${pending.length} queued this run...`);
  if (!pending.length) return 0;

  const insertStmt = db.prepare(`INSERT OR REPLACE INTO ${tableName} (${idCol}, dim, vector) VALUES (?, ?, ?)`);

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const slice = pending.slice(i, i + BATCH_SIZE);
    const texts = slice.map(formatText);
    const vectors = await batchEmbedTexts(texts);

    db.exec("BEGIN IMMEDIATE");
    for (let j = 0; j < slice.length; j++) {
      const vec = vectors[j];
      if (!Array.isArray(vec) || vec.length !== EMBED_DIM) continue;
      insertStmt.run(slice[j][idCol], EMBED_DIM, vectorToBlob(vec));
    }
    db.exec("COMMIT");

    const done = Math.min(i + BATCH_SIZE, pending.length);
    console.log(`   ↳ ${tableName}: ${done} / ${pending.length} embedded`);

    if (i + BATCH_SIZE < pending.length) {
      await new Promise((r) => setTimeout(r, RATE_WINDOW_MS));
    }
  }
  return pending.length;
}

async function main() {
  if (!fs.existsSync(DB_PATH)) {
    console.error(`❌ Database not found at ${DB_PATH}`);
    process.exit(1);
  }

  const maxLimit = parseLimitArg();
  const quranLimit = Number.isFinite(maxLimit) ? Math.ceil(maxLimit / 2) : Infinity;
  const hadithLimit = Number.isFinite(maxLimit) ? Math.floor(maxLimit / 2) : Infinity;

  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS quran_embeddings (
      verseId INTEGER PRIMARY KEY,
      dim INTEGER NOT NULL,
      vector BLOB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hadith_embeddings (
      arabicURN INTEGER PRIMARY KEY,
      dim INTEGER NOT NULL,
      vector BLOB NOT NULL
    );
  `);

  const quranRows = db
    .prepare("SELECT id AS verseId, verseKey, surahName, translation FROM quran_verses ORDER BY id ASC")
    .all()
    .sort((a, b) => {
      const aHit = WELLNESS_TERM_RE.test(a.translation) ? 0 : 1;
      const bHit = WELLNESS_TERM_RE.test(b.translation) ? 0 : 1;
      return aHit - bHit || a.verseId - b.verseId;
    });

  const qAdded = await embedTableRows({
    db,
    tableName: "quran_embeddings",
    idCol: "verseId",
    rows: quranRows,
    formatText: (r) => `Surah ${r.surahName} (${r.verseKey}): ${r.translation}`,
    maxItems: quranLimit,
  });

  if (qAdded > 0) {
    await new Promise((r) => setTimeout(r, RATE_WINDOW_MS));
  }

  const hadithRows = db
    .prepare(`
      SELECT arabicURN, collection, hadithNumber, englishBabName, englishText
      FROM hadiths
      WHERE (
        collection IN ('riyadussalihin', 'adab', 'hisn', 'forty', 'shamail')
        OR (
          collection IN ('bukhari', 'muslim', 'abudawud')
          AND (
            LOWER(englishBabName) LIKE '%heart%' OR LOWER(englishBabName) LIKE '%manners%'
            OR LOWER(englishBabName) LIKE '%repent%' OR LOWER(englishBabName) LIKE '%forgiv%'
            OR LOWER(englishBabName) LIKE '%invocat%' OR LOWER(englishBabName) LIKE '%supplicat%'
            OR LOWER(englishBabName) LIKE '%patience%' OR LOWER(englishBabName) LIKE '%anger%'
            OR LOWER(englishBabName) LIKE '%grief%' OR LOWER(englishBabName) LIKE '%remembrance%'
            OR LOWER(englishBabName) LIKE '%affliction%' OR LOWER(englishBabName) LIKE '%mercy%'
            OR LOWER(englishText) LIKE '%worry%' OR LOWER(englishText) LIKE '%grief%'
            OR LOWER(englishText) LIKE '%envy%' OR LOWER(englishText) LIKE '%jealous%'
            OR LOWER(englishText) LIKE '%angry%' OR LOWER(englishText) LIKE '%gentleness%'
            OR LOWER(englishText) LIKE '%despair%' OR LOWER(englishText) LIKE '%tranquil%'
            OR LOWER(englishText) LIKE '%repent%' OR LOWER(englishText) LIKE '%anxiety%'
            OR LOWER(englishText) LIKE '%whisper%' OR LOWER(englishText) LIKE '%burden%'
            OR LOWER(englishText) LIKE '%patience%' OR LOWER(englishText) LIKE '%grateful%'
          )
        )
      )
      AND LOWER(englishGrade) NOT LIKE '%da''if%'
      AND LOWER(englishGrade) NOT LIKE '%mawdu%'
      ORDER BY arabicURN ASC
    `)
    .all()
    .sort((a, b) => {
      const aPriority =
        a.collection === "forty" || a.collection === "hisn" || WELLNESS_TERM_RE.test(`${a.englishBabName} ${a.englishText}`)
          ? 0
          : 1;
      const bPriority =
        b.collection === "forty" || b.collection === "hisn" || WELLNESS_TERM_RE.test(`${b.englishBabName} ${b.englishText}`)
          ? 0
          : 1;
      return aPriority - bPriority || a.arabicURN - b.arabicURN;
    });

  console.log(`📚 Selected ${hadithRows.length} wellness & character Hadiths for semantic indexing.`);

  await embedTableRows({
    db,
    tableName: "hadith_embeddings",
    idCol: "arabicURN",
    rows: hadithRows,
    formatText: (r) =>
      `${r.collection} ${r.hadithNumber}${r.englishBabName ? ` (${r.englishBabName})` : ""}: ${String(r.englishText || "").slice(0, 500)}`,
    maxItems: hadithLimit,
  });

  db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  const qCount = db.prepare("SELECT COUNT(*) AS c FROM quran_embeddings").get().c;
  const hCount = db.prepare("SELECT COUNT(*) AS c FROM hadith_embeddings").get().c;
  db.close();

  console.log(`✅ Embedding build complete! quran_embeddings=${qCount}, hadith_embeddings=${hCount}`);
}

main().catch((err) => {
  console.error("❌ Embedding build failed:", err);
  process.exit(1);
});
