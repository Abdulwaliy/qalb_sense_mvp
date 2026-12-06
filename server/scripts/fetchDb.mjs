// Downloads & decompresses server/data/hadith.db from HADITH_DB_URL during Render builds.
// Safe no-op if hadith.db already exists (pass --force to overwrite) or HADITH_DB_URL is unset.
// Usage: node scripts/fetchDb.mjs [--force]

import fs from "fs";
import path from "path";
import zlib from "zlib";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { fileURLToPath } from "url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(SERVER_DIR, "data");
const DB_PATH = path.join(DATA_DIR, "hadith.db");
const TMP_PATH = path.join(DATA_DIR, "hadith.db.tmp");

const force = process.argv.includes("--force");

async function main() {
  if (fs.existsSync(DB_PATH) && !force) {
    const mb = (fs.statSync(DB_PATH).size / 1048576).toFixed(1);
    console.log(`✅ Local SQLite DB already present (${mb} MB) — skipping download.`);
    return;
  }

  const dbUrl = String(process.env.HADITH_DB_URL || "").trim();
  if (!dbUrl) {
    console.log("ℹ️ HADITH_DB_URL not set — skipping DB download (server will use curated/API fallback).");
    return;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  const headers = { "User-Agent": "QalbSense-Build/1.0" };
  const ghToken = String(process.env.GITHUB_TOKEN || "").trim();
  if (ghToken) {
    headers.Authorization = `Bearer ${ghToken}`;
    if (dbUrl.includes("api.github.com")) {
      headers.Accept = "application/octet-stream";
    }
  }

  console.log(`⬇️ Downloading QalbSense SQLite DB from ${dbUrl.split("?")[0]} ...`);
  const res = await fetch(dbUrl, { headers, redirect: "follow", signal: AbortSignal.timeout(180000) });
  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Download failed (HTTP ${res.status}): ${errText.slice(0, 200)}`);
  }

  const cleanUrl = dbUrl.toLowerCase().split("?")[0];
  const isBrotli = cleanUrl.endsWith(".br");
  const isGzip =
    cleanUrl.endsWith(".gz") ||
    (!isBrotli && /gzip/i.test(res.headers.get("content-type") || ""));

  try {
    const webStream = Readable.fromWeb(res.body);
    const outStream = fs.createWriteStream(TMP_PATH);
    if (isBrotli) {
      await pipeline(webStream, zlib.createBrotliDecompress(), outStream);
    } else if (isGzip) {
      await pipeline(webStream, zlib.createGunzip(), outStream);
    } else {
      await pipeline(webStream, outStream);
    }

    // Verify SQLite integrity before swapping into place
    const checkDb = new DatabaseSync(TMP_PATH, { readOnly: true });
    const hadithCount = checkDb.prepare("SELECT COUNT(*) AS c FROM hadiths").get()?.c || 0;
    const quranCount = checkDb.prepare("SELECT COUNT(*) AS c FROM quran_verses").get()?.c || 0;
    checkDb.close();

    if (hadithCount < 1000 || quranCount !== 6236) {
      throw new Error(`Unexpected DB row counts (hadiths=${hadithCount}, quran_verses=${quranCount})`);
    }

    fs.renameSync(TMP_PATH, DB_PATH);
    const mb = (fs.statSync(DB_PATH).size / 1048576).toFixed(1);
    console.log(`✅ Ready: server/data/hadith.db (${mb} MB · ${hadithCount} Hadiths · ${quranCount} Ayahs)`);
  } catch (err) {
    if (fs.existsSync(TMP_PATH)) fs.unlinkSync(TMP_PATH);
    throw err;
  }
}

main().catch((err) => {
  console.error("❌ fetchDb failed:", err.message);
  process.exit(1);
});
