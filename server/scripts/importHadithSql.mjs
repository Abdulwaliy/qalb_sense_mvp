// Streams HadithTable.sql.gz (or .sql) from Sunnah.com into a fast local SQLite + FTS5 database
// Usage: node scripts/importHadithSql.mjs [path-to-HadithTable.sql.gz]

import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, "..");
const ROOT_DIR = path.resolve(SERVER_DIR, "..");

function resolveInputPath() {
  const arg = process.argv[2];
  if (arg) return path.resolve(process.cwd(), arg);
  const candidates = [
    path.join(SERVER_DIR, "data", "HadithTable.sql.gz"),
    path.join(ROOT_DIR, "HadithTable.sql.gz"),
    path.join(SERVER_DIR, "data", "HadithTable.sql"),
    path.join(ROOT_DIR, "HadithTable.sql"),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[1];
}

function stripMarkup(text = "", { preferMatn = false } = {}) {
  let str = String(text || "");
  if (preferMatn) {
    const matnMatches = [...str.matchAll(/\[matn\]([\s\S]*?)\[\/matn\]/gi)].map((m) => m[1].trim());
    if (matnMatches.length > 0) {
      str = matnMatches.join(" ");
    }
  }
  return str
    .replace(/\[narrator[^\]]*\]/gi, "")
    .replace(/\[\/?narrator\]/gi, "")
    .replace(/\[\/?(?:prematn|matn)\]/gi, " ")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Character-level MySQL INSERT VALUES parser supporting multiline escaped strings.
 * Yields parsed row arrays [collection, bookNumber, ..., xrefs] as chunks stream in.
 */
function createTupleStreamParser(onRow) {
  let active = false;
  let inTuple = false;
  let inString = false;
  let escaped = false;
  let token = "";
  let tokenWasString = false;
  let row = [];

  const pushToken = () => {
    const val = tokenWasString ? token : token.trim();
    if (!tokenWasString && val.toUpperCase() === "NULL") {
      row.push(null);
    } else if (!tokenWasString && val !== "" && /^-?\d+(\.\d+)?$/.test(val)) {
      row.push(Number(val));
    } else {
      row.push(val);
    }
    token = "";
    tokenWasString = false;
  };

  return {
    feedLine(line) {
      if (!active) {
        const idx = line.indexOf("INSERT INTO `HadithTable` VALUES");
        if (idx === -1) return;
        active = true;
        line = line.slice(idx + "INSERT INTO `HadithTable` VALUES".length);
      }

      for (let i = 0; i < line.length; i++) {
        const ch = line[i];

        if (inString) {
          if (escaped) {
            escaped = false;
            if (ch === "n") token += "\n";
            else if (ch === "r") token += "\r";
            else if (ch === "t") token += "\t";
            else if (ch === "0") token += "\0";
            else token += ch;
            continue;
          }
          if (ch === "\\") {
            escaped = true;
            continue;
          }
          if (ch === "'") {
            inString = false;
            continue;
          }
          token += ch;
          continue;
        }

        if (!inTuple) {
          if (ch === "(") {
            inTuple = true;
            row = [];
            token = "";
            tokenWasString = false;
          } else if (ch === ";") {
            active = false;
          }
          continue;
        }

        if (ch === "'") {
          inString = true;
          tokenWasString = true;
        } else if (ch === ",") {
          pushToken();
        } else if (ch === ")") {
          pushToken();
          onRow(row);
          inTuple = false;
          row = [];
        } else {
          token += ch;
        }
      }

      if (inString) {
        token += "\n";
      }
    },
  };
}

async function importSql() {
  const inputPath = resolveInputPath();
  if (!fs.existsSync(inputPath)) {
    console.error(`❌ SQL dump not found at: ${inputPath}`);
    process.exit(1);
  }

  const dataDir = path.join(SERVER_DIR, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, "hadith.db");
  const tempDbPath = path.join(dataDir, "hadith.db.tmp");

  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(tempDbPath + suffix)) fs.unlinkSync(tempDbPath + suffix);
  }

  console.log(`📖 Reading Sunnah SQL dump: ${inputPath}`);
  const db = new DatabaseSync(tempDbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE hadiths (
      arabicURN INTEGER PRIMARY KEY,
      englishURN INTEGER,
      collection TEXT NOT NULL,
      bookNumber TEXT NOT NULL,
      babID REAL,
      englishBabNumber TEXT,
      arabicBabNumber TEXT,
      hadithNumber TEXT NOT NULL,
      ourHadithNumber INTEGER,
      arabicBabName TEXT,
      arabicMatn TEXT,
      arabicFull TEXT,
      arabicGrade TEXT,
      englishBabName TEXT,
      englishText TEXT,
      englishGrade TEXT,
      lastUpdated TEXT,
      xrefs TEXT
    );
  `);

  const insertStmt = db.prepare(`
    INSERT OR REPLACE INTO hadiths (
      arabicURN, englishURN, collection, bookNumber, babID,
      englishBabNumber, arabicBabNumber, hadithNumber, ourHadithNumber,
      arabicBabName, arabicMatn, arabicFull, arabicGrade,
      englishBabName, englishText, englishGrade, lastUpdated, xrefs
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let count = 0;
  const collectionCounts = new Map();

  db.exec("BEGIN IMMEDIATE");

  const parser = createTupleStreamParser((vals) => {
    if (vals.length < 17) return;
    const [
      collection,
      bookNumber,
      babID,
      englishBabNumber,
      arabicBabNumber,
      hadithNumber,
      ourHadithNumber,
      arabicURN,
      arabicBabName,
      arabicText,
      arabicgrade1,
      englishURN,
      englishBabName,
      englishText,
      englishgrade1,
      last_updated,
      xrefs,
    ] = vals;

    const cleanMatn = stripMarkup(arabicText, { preferMatn: true });
    const cleanFullArabic = stripMarkup(arabicText, { preferMatn: false });
    const cleanEnglish = stripMarkup(englishText, { preferMatn: false });
    const cleanArabicBab = stripMarkup(arabicBabName);
    const cleanEnglishBab = stripMarkup(englishBabName);
    const colSlug = String(collection || "").trim().toLowerCase();

    insertStmt.run(
      Number(arabicURN),
      Number(englishURN) || null,
      colSlug,
      String(bookNumber ?? ""),
      typeof babID === "number" ? babID : null,
      englishBabNumber != null ? String(englishBabNumber) : null,
      arabicBabNumber != null ? String(arabicBabNumber) : null,
      String(hadithNumber ?? "").trim(),
      Number(ourHadithNumber) || null,
      cleanArabicBab,
      cleanMatn,
      cleanFullArabic,
      String(arabicgrade1 ?? "").trim(),
      cleanEnglishBab,
      cleanEnglish,
      String(englishgrade1 ?? "").trim(),
      last_updated != null ? String(last_updated) : null,
      String(xrefs ?? "").trim()
    );

    count++;
    collectionCounts.set(colSlug, (collectionCounts.get(colSlug) || 0) + 1);
  });

  const rawStream = fs.createReadStream(inputPath);
  const stream = inputPath.endsWith(".gz") ? rawStream.pipe(zlib.createGunzip()) : rawStream;

  let leftover = "";
  for await (const chunk of stream) {
    const text = leftover + chunk.toString("utf8");
    const lines = text.split(/\r?\n/);
    leftover = lines.pop() || "";
    for (const line of lines) {
      parser.feedLine(line);
    }
  }
  if (leftover) parser.feedLine(leftover);

  db.exec("COMMIT");

  console.log(`⚙️  Building indexes & FTS5 search table for ${count} hadiths...`);
  db.exec(`
    CREATE INDEX idx_hadiths_col_num ON hadiths(collection, hadithNumber);
    CREATE INDEX idx_hadiths_col_our ON hadiths(collection, ourHadithNumber);
    CREATE INDEX idx_hadiths_col_book_bab ON hadiths(collection, bookNumber, babID);

    CREATE VIRTUAL TABLE hadiths_fts USING fts5(
      collection,
      englishBabName,
      englishText,
      content='hadiths',
      content_rowid='arabicURN'
    );
    INSERT INTO hadiths_fts(hadiths_fts) VALUES('rebuild');
  `);
  db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  db.close();

  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(dbPath + suffix)) fs.unlinkSync(dbPath + suffix);
  }
  fs.renameSync(tempDbPath, dbPath);
  for (const suffix of ["-wal", "-shm"]) {
    if (fs.existsSync(tempDbPath + suffix)) fs.unlinkSync(tempDbPath + suffix);
  }

  console.log(`✅ Imported ${count} hadiths into ${dbPath}`);
  console.table(Object.fromEntries([...collectionCounts.entries()].sort((a, b) => b[1] - a[1])));
}

importSql().catch((err) => {
  console.error("❌ Import failed:", err);
  process.exit(1);
});
