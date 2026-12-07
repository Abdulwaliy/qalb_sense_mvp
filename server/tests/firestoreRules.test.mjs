import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { webcrypto } from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rulesPath = path.resolve(__dirname, "../../firestore.rules");
const rulesText = fs.readFileSync(rulesPath, "utf8");

// Extract the exact isEncV1 regex declared in firestore.rules
const regexMatch = rulesText.match(/val\.matches\('([^']+)'\)/);
const encV1Regex = regexMatch ? new RegExp(regexMatch[1]) : null;

test("firestore.rules defines strict isEncV1 ciphertext format regex", () => {
  assert.ok(encV1Regex, "Expected isEncV1 regex in firestore.rules");
});

test("isEncV1 accepts genuine AES-256-GCM ciphertexts produced by Web Crypto", async () => {
  const key = await webcrypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  for (const sample of ["a", "Short mood", "A longer private Muhasabah journal entry about Sabr and Shukr."]) {
    const iv = webcrypto.getRandomValues(new Uint8Array(12));
    const buf = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(sample));
    const payload = `enc:v1:${Buffer.from(iv).toString("base64")}:${Buffer.from(buf).toString("base64")}`;
    assert.equal(encV1Regex.test(payload), true, `Valid ciphertext should match: ${payload}`);
  }
});

test("isEncV1 rejects plaintext and spoofed prefixes even if encrypted: true is sent", () => {
  const invalidPayloads = [
    "",
    "My readable plaintext journal",
    "enc:v1:",
    "enc:v1:short:payload",
    "enc:v1:not-base64-iv!!!:not-base64-ciphertext!!!",
    "enc:v2:AAAAAAAAAAAAAAAA:BBBBBBBBBBBBBBBBBBBBBBBB",
  ];
  for (const bad of invalidPayloads) {
    assert.equal(encV1Regex.test(bad), false, `Expected invalid payload to be rejected: "${bad}"`);
  }
});

test("firestore.rules enforces encrypted == true + isEncV1() on all sensitive collections", () => {
  for (const col of ["journals", "reflections", "moods", "askHistory", "weeklyDigests"]) {
    const blockStart = rulesText.indexOf(`match /${col}/{docId}`);
    assert.ok(blockStart !== -1, `Missing match /${col}/{docId} block`);
    const nextMatch = rulesText.indexOf("match /", blockStart + 10);
    const block = nextMatch === -1 ? rulesText.slice(blockStart) : rulesText.slice(blockStart, nextMatch);

    assert.ok(block.includes("request.resource.data.encrypted == true"), `${col} must require encrypted == true`);
    assert.ok(block.includes("isEncV1("), `${col} must validate actual ciphertext format via isEncV1()`);
    assert.ok(block.includes("isOwner(resource.data.userId)"), `${col} must enforce owner check on read/delete`);
    assert.ok(block.includes("isOwner(request.resource.data.userId)"), `${col} must enforce owner check on create`);
  }
});
