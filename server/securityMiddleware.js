import { getAdminAuth, getAdminFirestore, isFirebaseAdminConfigured } from "./firebaseAdmin.js";
import { reportServerError } from "./errorMonitor.js";

export const AI_CONSENT_VERSION = "2026-12-v1";

/* ---------------- Privacy-Safe Abuse Monitoring ---------------- */
const abuseMetrics = {
  startedAt: new Date().toISOString(),
  authFailures: 0,
  unverifiedEmailBlocks: 0,
  consentBlocks: 0,
  rateLimitBlocks: 0,
  dailyQuotaBlocks: 0,
  payloadLimitBlocks: 0,
  corsBlocks: 0,
};

export function getAbuseMetrics() {
  return { ...abuseMetrics };
}

function logSecurityEvent(event, meta = {}) {
  // Never log journal text, questions, or personal email addresses.
  console.warn(
    `[SECURITY] ${JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      ...meta,
    })}`
  );
}

export function getClientIp(req) {
  // Rely on Express's trusted-proxy-aware req.ip (configured via app.set("trust proxy", 1))
  // instead of trusting raw client-supplied X-Forwarded-For headers.
  const raw = String(req.ip || req.socket?.remoteAddress || "unknown").trim();
  return raw.replace(/^::ffff:/, "");
}

/* ---------------- Restricted CORS Allowlist ---------------- */
const DEFAULT_ALLOWED_ORIGINS = [
  "https://qalbsense.com",
  "https://www.qalbsense.com",
  "https://app.qalbsense.com",
  "https://abdulwaliy.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://app.localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "capacitor://localhost",
  "http://localhost",
  "https://localhost",
];

function getAllowedOriginsSet() {
  const extra = String(process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

export function buildCorsOptions() {
  const allowedOrigins = getAllowedOriginsSet();

  return {
    origin(origin, callback) {
      // Allow non-browser / health checks with no Origin header (auth is still enforced by requireFirebaseAuth).
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);

      abuseMetrics.corsBlocks += 1;
      logSecurityEvent("cors_blocked", { origin });
      return callback(new Error("Origin not allowed by CORS policy"));
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  };
}

/* ---------------- Sliding-Window Rate Limiter & Daily Quota ---------------- */
const rateStore = new Map();
const dailyQuotaStore = new Map();

function checkSlidingLimit(key, maxReq, windowMs) {
  const now = Date.now();
  const entry = rateStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxReq - 1, retryAfterSec: 0 };
  }
  if (entry.count >= maxReq) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, remaining: maxReq - entry.count, retryAfterSec: 0 };
}

function getUtcDayKey() {
  return new Date().toISOString().slice(0, 10);
}

function secondsUntilNextUtcDay() {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  return Math.max(60, Math.ceil((next - now.getTime()) / 1000));
}

function checkDailyQuota(uid, bucket, dailyLimit) {
  const day = getUtcDayKey();
  const key = `${day}:${bucket}:${uid}`;
  const current = dailyQuotaStore.get(key) || 0;
  if (current >= dailyLimit) {
    return {
      allowed: false,
      used: current,
      limit: dailyLimit,
      retryAfterSec: secondsUntilNextUtcDay(),
    };
  }
  dailyQuotaStore.set(key, current + 1);
  return {
    allowed: true,
    used: current + 1,
    limit: dailyLimit,
    retryAfterSec: 0,
  };
}

// Periodic cleanup to keep memory bounded
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateStore.entries()) {
    if (now > v.resetAt) rateStore.delete(k);
  }
  const today = getUtcDayKey();
  for (const k of dailyQuotaStore.keys()) {
    if (!k.startsWith(`${today}:`)) dailyQuotaStore.delete(k);
  }
}, 15 * 60 * 1000).unref();

/* ---------------- Firebase ID-Token Verification Middleware ---------------- */
export function createRequireFirebaseAuth({ verifyToken, isConfigured } = {}) {
  return async function requireFirebaseAuth(req, res, next) {
    const ip = getClientIp(req);
    const authHeader = String(req.headers.authorization || "");
    const match = authHeader.match(/^Bearer\s+(.+)$/i);

    if (!match || !match[1]) {
      abuseMetrics.authFailures += 1;
      logSecurityEvent("auth_missing_token", { route: req.path, ip });
      return res.status(401).json({
        error: "Please sign in to your QalbSense account to use this feature.",
      });
    }

    const adminReady = isConfigured ? isConfigured() : isFirebaseAdminConfigured();
    if (!adminReady) {
      logSecurityEvent("auth_admin_unconfigured", { route: req.path });
      return res.status(503).json({
        error: "Authentication verification service is not configured on the server.",
      });
    }

    let verifier = verifyToken;
    if (!verifier) {
      try {
        const adminAuth = getAdminAuth();
        verifier = (t) => adminAuth.verifyIdToken(t);
      } catch (initErr) {
        logSecurityEvent("auth_admin_init_error", { route: req.path, message: initErr.message });
        return res.status(503).json({
          error: "Authentication verification service failed to initialize on the server.",
        });
      }
    }

    try {
      const decoded = await verifier(match[1].trim());
      if (!decoded.email_verified) {
        abuseMetrics.unverifiedEmailBlocks += 1;
        logSecurityEvent("auth_unverified_email", { route: req.path, ip, uid: decoded.uid });
        return res.status(403).json({
          error: "Please verify your email address before using QalbSense AI features.",
          code: "EMAIL_NOT_VERIFIED",
        });
      }
      req.user = {
        uid: decoded.uid,
        emailVerified: true,
      };
      return next();
    } catch (err) {
      abuseMetrics.authFailures += 1;
      logSecurityEvent("auth_invalid_token", {
        route: req.path,
        ip,
        code: err?.code || "invalid_token",
      });
      return res.status(401).json({
        error: "Your session has expired. Please sign in again.",
      });
    }
  };
}

export const requireFirebaseAuth = createRequireFirebaseAuth();

/* ---------------- Server-Side AI Consent Enforcement (Immediate, No Stale Cache) ---------------- */
export function validateConsentPayload(body) {
  if (!body || typeof body !== "object" || typeof body.granted !== "boolean") {
    return {
      valid: false,
      error: "Field 'granted' must be a strict boolean (true or false).",
    };
  }
  return { valid: true, granted: body.granted };
}

export async function getAiConsentRecord(uid) {
  const db = getAdminFirestore();
  const snap = await db.collection("users").doc(uid).get();
  const data = snap.exists ? snap.data() || {} : {};
  const consent = data.aiConsent || null;
  const granted = Boolean(consent?.granted === true && consent?.version === AI_CONSENT_VERSION);
  return {
    granted,
    version: consent?.version || null,
    updatedAt: consent?.updatedAt?.toDate ? consent.updatedAt.toDate().toISOString() : null,
    currentVersion: AI_CONSENT_VERSION,
  };
}

export function createRequireAiConsent({ loadConsent } = {}) {
  return async function requireAiConsent(req, res, next) {
    const uid = req.user?.uid;
    if (!uid) {
      return res.status(401).json({ error: "Authentication required." });
    }

    try {
      const loader = loadConsent || getAiConsentRecord;
      const record = await loader(uid);
      if (!record?.granted || record?.version !== AI_CONSENT_VERSION) {
        abuseMetrics.consentBlocks += 1;
        logSecurityEvent("ai_consent_missing", { route: req.path, uid });
        return res.status(403).json({
          error: "Please review and accept the AI Privacy Notice before using AI features.",
          code: "AI_CONSENT_REQUIRED",
          consentVersion: AI_CONSENT_VERSION,
        });
      }
      return next();
    } catch (err) {
      logSecurityEvent("ai_consent_check_error", { route: req.path, uid, message: err.message });
      return res.status(503).json({
        error: "Unable to verify AI consent status right now. Please try again.",
      });
    }
  };
}

export const requireAiConsent = createRequireAiConsent();

/* ---------------- Combined Per-IP + Per-User Rate Limit & Daily Quota ---------------- */
export function createAiGuard({
  bucket,
  ipMax = 15,
  userMax = 10,
  windowMs = 15 * 60 * 1000,
  dailyUserQuota = 30,
  quotaLabel = "AI requests",
}) {
  return (req, res, next) => {
    const ip = getClientIp(req);
    const uid = req.user?.uid || "anonymous";

    const ipCheck = checkSlidingLimit(`ip:${bucket}:${ip}`, ipMax, windowMs);
    if (!ipCheck.allowed) {
      abuseMetrics.rateLimitBlocks += 1;
      logSecurityEvent("rate_limit_ip", { route: req.path, bucket, ip, uid });
      res.setHeader("Retry-After", String(ipCheck.retryAfterSec));
      return res.status(429).json({
        error: `Too many requests from this network. Please wait ${ipCheck.retryAfterSec}s and try again.`,
      });
    }

    const userCheck = checkSlidingLimit(`user:${bucket}:${uid}`, userMax, windowMs);
    if (!userCheck.allowed) {
      abuseMetrics.rateLimitBlocks += 1;
      logSecurityEvent("rate_limit_user", { route: req.path, bucket, ip, uid });
      res.setHeader("Retry-After", String(userCheck.retryAfterSec));
      return res.status(429).json({
        error: `You're moving quickly — please pause for ${userCheck.retryAfterSec}s before requesting another reflection.`,
      });
    }

    if (dailyUserQuota > 0 && req.user?.uid) {
      const quotaCheck = checkDailyQuota(uid, bucket, dailyUserQuota);
      if (!quotaCheck.allowed) {
        abuseMetrics.dailyQuotaBlocks += 1;
        logSecurityEvent("daily_quota_exceeded", {
          route: req.path,
          bucket,
          uid,
          limit: dailyUserQuota,
        });
        res.setHeader("Retry-After", String(quotaCheck.retryAfterSec));
        return res.status(429).json({
          error: `You have reached today's sanctuary limit of ${dailyUserQuota} ${quotaLabel}. Your quota resets at midnight UTC — you can still use "Save only" anytime.`,
        });
      }
    }

    return next();
  };
}

export function createPublicReadRateLimit({ bucket, ipMax = 90, windowMs = 60 * 1000 }) {
  return (req, res, next) => {
    const ip = getClientIp(req);
    const ipCheck = checkSlidingLimit(`pub:${bucket}:${ip}`, ipMax, windowMs);
    if (!ipCheck.allowed) {
      abuseMetrics.rateLimitBlocks += 1;
      logSecurityEvent("public_rate_limit_ip", { route: req.path, bucket, ip });
      res.setHeader("Retry-After", String(ipCheck.retryAfterSec));
      return res.status(429).json({
        error: `Too many requests. Please wait ${ipCheck.retryAfterSec}s and try again.`,
      });
    }
    return next();
  };
}

/* ---------------- Payload Size & CORS Error Handler ---------------- */
export function securityErrorHandler(err, req, res, next) {
  if (!err) return next();

  if (err.type === "entity.too.large") {
    abuseMetrics.payloadLimitBlocks += 1;
    logSecurityEvent("payload_too_large", { route: req.path, ip: getClientIp(req) });
    return res.status(413).json({
      error: "Request payload is too large. Please shorten your text and try again.",
    });
  }

  if (err.message === "Origin not allowed by CORS policy") {
    return res.status(403).json({ error: "Origin not allowed." });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload." });
  }

  reportServerError({
    route: req.path,
    code: err.code || "UNHANDLED_ERROR",
    message: err.message || "Unexpected server error",
    status: err.status || 500,
  });
  return next(err);
}
