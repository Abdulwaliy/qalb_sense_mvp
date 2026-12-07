import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_CONSENT_VERSION,
  createAiGuard,
  createRequireAiConsent,
  createRequireFirebaseAuth,
  getClientIp,
  securityErrorHandler,
  validateConsentPayload,
} from "../securityMiddleware.js";

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

/* ── 1. Strict Boolean Validation for POST /api/consent ── */
test("validateConsentPayload accepts strict booleans only", () => {
  assert.deepEqual(validateConsentPayload({ granted: true }), { valid: true, granted: true });
  assert.deepEqual(validateConsentPayload({ granted: false }), { valid: true, granted: false });

  for (const bad of ["false", "true", 1, 0, null, undefined, {}, []]) {
    const res = validateConsentPayload({ granted: bad });
    assert.equal(res.valid, false, `Expected ${JSON.stringify(bad)} to be rejected`);
  }
  assert.equal(validateConsentPayload(null).valid, false);
});

/* ── 2. Firebase ID-Token Auth & Email Verification Enforcement ── */
test("requireFirebaseAuth rejects missing Bearer token with 401", async () => {
  const mw = createRequireFirebaseAuth({ isConfigured: () => true });
  const req = { path: "/api/reflection", headers: {}, ip: "203.0.113.10" };
  const res = mockRes();
  let calledNext = false;

  await mw(req, res, () => {
    calledNext = true;
  });

  assert.equal(calledNext, false);
  assert.equal(res.statusCode, 401);
});

test("requireFirebaseAuth rejects invalid token with 401", async () => {
  const mw = createRequireFirebaseAuth({
    isConfigured: () => true,
    verifyToken: async () => {
      throw Object.assign(new Error("expired"), { code: "auth/id-token-expired" });
    },
  });
  const req = { path: "/api/reflection", headers: { authorization: "Bearer bad-tok" }, ip: "203.0.113.11" };
  const res = mockRes();
  let calledNext = false;

  await mw(req, res, () => {
    calledNext = true;
  });

  assert.equal(calledNext, false);
  assert.equal(res.statusCode, 401);
});

test("requireFirebaseAuth rejects unverified email accounts with 403 EMAIL_NOT_VERIFIED", async () => {
  const mw = createRequireFirebaseAuth({
    isConfigured: () => true,
    verifyToken: async () => ({ uid: "user-unverified", email_verified: false }),
  });
  const req = { path: "/api/reflection", headers: { authorization: "Bearer valid-tok" }, ip: "203.0.113.12" };
  const res = mockRes();
  let calledNext = false;

  await mw(req, res, () => {
    calledNext = true;
  });

  assert.equal(calledNext, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body?.code, "EMAIL_NOT_VERIFIED");
});

test("requireFirebaseAuth allows verified user and populates req.user", async () => {
  const mw = createRequireFirebaseAuth({
    isConfigured: () => true,
    verifyToken: async () => ({ uid: "user-verified", email_verified: true }),
  });
  const req = { path: "/api/reflection", headers: { authorization: "Bearer good-tok" }, ip: "203.0.113.13" };
  const res = mockRes();
  let calledNext = false;

  await mw(req, res, () => {
    calledNext = true;
  });

  assert.equal(calledNext, true);
  assert.deepEqual(req.user, { uid: "user-verified", emailVerified: true });
});

/* ── 3. Server-Side AI Consent Enforcement & Immediate Revocation ── */
test("requireAiConsent blocks missing or outdated consent with 403 AI_CONSENT_REQUIRED", async () => {
  const mwNone = createRequireAiConsent({
    loadConsent: async () => ({ granted: false, version: null }),
  });
  const res1 = mockRes();
  let next1 = false;
  await mwNone({ path: "/api/reflection", user: { uid: "u1" } }, res1, () => {
    next1 = true;
  });
  assert.equal(next1, false);
  assert.equal(res1.statusCode, 403);
  assert.equal(res1.body?.code, "AI_CONSENT_REQUIRED");

  const mwOld = createRequireAiConsent({
    loadConsent: async () => ({ granted: true, version: "2025-old" }),
  });
  const res2 = mockRes();
  let next2 = false;
  await mwOld({ path: "/api/reflection", user: { uid: "u1" } }, res2, () => {
    next2 = true;
  });
  assert.equal(next2, false);
  assert.equal(res2.statusCode, 403);
});

test("requireAiConsent revokes immediately without stale caching", async () => {
  let state = { granted: true, version: AI_CONSENT_VERSION };
  const mw = createRequireAiConsent({
    loadConsent: async () => state,
  });

  // First call: granted -> allowed
  const res1 = mockRes();
  let next1 = false;
  await mw({ path: "/api/reflection", user: { uid: "u-revoke" } }, res1, () => {
    next1 = true;
  });
  assert.equal(next1, true);

  // Immediately revoke consent
  state = { granted: false, version: AI_CONSENT_VERSION };

  // Next call must be blocked immediately (0ms delay)
  const res2 = mockRes();
  let next2 = false;
  await mw({ path: "/api/reflection", user: { uid: "u-revoke" } }, res2, () => {
    next2 = true;
  });
  assert.equal(next2, false);
  assert.equal(res2.statusCode, 403);
  assert.equal(res2.body?.code, "AI_CONSENT_REQUIRED");
});

test("requireAiConsent returns 503 when consent store fails", async () => {
  const mw = createRequireAiConsent({
    loadConsent: async () => {
      throw new Error("Firestore unreachable");
    },
  });
  const res = mockRes();
  await mw({ path: "/api/reflection", user: { uid: "u-err" } }, res, () => {});
  assert.equal(res.statusCode, 503);
});

/* ── 4. Rate Limiting, Daily Quotas & Trusted IP Extraction ── */
test("getClientIp ignores spoofed X-Forwarded-For and uses Express req.ip", () => {
  const req = {
    ip: "::ffff:198.51.100.42",
    headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
  };
  assert.equal(getClientIp(req), "198.51.100.42");
});

test("createAiGuard enforces per-user burst limit and daily quota with 429 + Retry-After", () => {
  const guard = createAiGuard({
    bucket: "test-bucket",
    ipMax: 10,
    userMax: 2,
    windowMs: 60_000,
    dailyUserQuota: 5,
    quotaLabel: "test requests",
  });

  const makeReq = () => ({ path: "/api/reflection", ip: "198.51.100.99", user: { uid: "u-burst" } });

  let nextCount = 0;
  guard(makeReq(), mockRes(), () => { nextCount += 1; });
  guard(makeReq(), mockRes(), () => { nextCount += 1; });
  assert.equal(nextCount, 2);

  const blockedRes = mockRes();
  guard(makeReq(), blockedRes, () => { nextCount += 1; });
  assert.equal(nextCount, 2);
  assert.equal(blockedRes.statusCode, 429);
  assert.ok(Number(blockedRes.headers["Retry-After"]) >= 1);
});

/* ── 5. Security Error Handler (413 / 400 / 403) ── */
test("securityErrorHandler maps payload size, bad JSON, and CORS errors cleanly", () => {
  const r413 = mockRes();
  securityErrorHandler({ type: "entity.too.large" }, { path: "/api/reflection", ip: "127.0.0.1" }, r413, () => {});
  assert.equal(r413.statusCode, 413);

  const r400 = mockRes();
  securityErrorHandler({ type: "entity.parse.failed" }, { path: "/api/reflection", ip: "127.0.0.1" }, r400, () => {});
  assert.equal(r400.statusCode, 400);

  const r403 = mockRes();
  securityErrorHandler(new Error("Origin not allowed by CORS policy"), { path: "/api/reflection", ip: "127.0.0.1" }, r403, () => {});
  assert.equal(r403.statusCode, 403);
});
