import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getAiConsentStatus, setAiConsent } from "../services/consentService.js";
import { isAppHost } from "../utils/domain.js";
import { PublicFooter, PublicHeader } from "./PublicLayout.jsx";
import "./PrivacyPage.css";

const LAST_UPDATED = "8 December 2026";

const COLLECTED_DATA_ROWS = [
  [
    "Account",
    "Your email address, email verification status, preferred display/greeting name, and sign-in identifiers managed through Firebase Authentication (email/password or Google Sign-In).",
  ],
  [
    "Encrypted Sanctuary",
    "Your journal entries, mood check-ins, intensity levels, AI reflections, closing du‘ā’s, Weekly Reflections, and Ask QalbSense history — encrypted on your device (AES-256-GCM) before storage in Cloud Firestore. QalbSense cannot read this stored ciphertext.",
  ],
  [
    "Preferences",
    "Lightweight UI settings saved locally in your browser: preferred greeting name, Arabic text size (Compact, Standard, or Large), chosen heart intentions, and onboarding status.",
  ],
  [
    "AI Consent",
    "Your explicit opt-in or withdrawal status for optional AI features, along with the policy version (2026-12-v1) and timestamp, stored server-side so your choice is enforced immediately across all servers.",
  ],
  [
    "Voice Dictation (Optional)",
    "If you tap the Speak button, your browser’s built-in Web Speech API converts speech to text. Depending on your browser or device (such as Chrome/Google or Safari/Apple), audio may be processed by your browser vendor’s speech service outside QalbSense. QalbSense never records or stores your audio.",
  ],
  [
    "Waitlist & Feedback",
    "If you join our founding waitlist, we store your email address and any optional wellness interests you choose to share.",
  ],
  [
    "Tazkiyah Blog",
    "Anonymous aggregate read counts on public essays to understand which topics help readers most — no personal tracking.",
  ],
  [
    "Security",
    "Short-lived IP address and per-account rate-limit / daily quota counters used solely to block abuse, prevent brute-force attempts, and protect service reliability.",
  ],
];

export default function PrivacyPage({ user = null }) {
  const navigate = useNavigate();
  const isInApp =
    isAppHost() ||
    (typeof window !== "undefined" && window.location.pathname.startsWith("/app"));

  const [consentState, setConsentState] = useState({
    loadState: user ? "loading" : "idle", // "idle" | "loading" | "loaded" | "error"
    granted: false,
    version: null,
    currentVersion: "2026-12-v1",
    error: "",
  });
  const [savingConsent, setSavingConsent] = useState(false);

  const loadConsent = () => {
    if (!user?.uid) return;
    setConsentState((prev) => ({ ...prev, loadState: "loading", error: "" }));
    getAiConsentStatus()
      .then((res) => {
        setConsentState({
          loadState: "loaded",
          granted: Boolean(res.granted),
          version: res.version || null,
          currentVersion: res.currentVersion || "2026-12-v1",
          error: "",
        });
      })
      .catch((err) => {
        setConsentState((prev) => ({
          ...prev,
          loadState: "error",
          error: err?.message || "Could not reach the server to verify your AI consent status.",
        }));
      });
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;
    getAiConsentStatus()
      .then((res) => {
        if (!cancelled) {
          setConsentState({
            loadState: "loaded",
            granted: Boolean(res.granted),
            version: res.version || null,
            currentVersion: res.currentVersion || "2026-12-v1",
            error: "",
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setConsentState((prev) => ({
            ...prev,
            loadState: "error",
            error: err?.message || "Could not reach the server to verify your AI consent status.",
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const handleToggleConsent = async (nextGranted) => {
    setSavingConsent(true);
    try {
      const res = await setAiConsent(nextGranted);
      try {
        const key = `qalbsense_ai_consent_v1_${user?.uid || "guest"}`;
        if (nextGranted) localStorage.setItem(key, "accepted");
        else localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
      setConsentState({
        loadState: "loaded",
        granted: Boolean(res.granted),
        version: res.version || null,
        currentVersion: res.currentVersion || "2026-12-v1",
        error: "",
      });
    } catch (err) {
      setConsentState((prev) => ({
        ...prev,
        error: err?.message || "Could not update AI consent right now.",
      }));
    } finally {
      setSavingConsent(false);
    }
  };

  return (
    <div className="qs-priv-page">
      {!isInApp && <PublicHeader />}

      <div className={`qs-priv-shell${isInApp ? " is-in-app" : ""}`}>
        {isInApp && (
          <div className="qs-priv-inapp-bar">
            <button
              type="button"
              className="qs-priv-back-btn"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
            >
              ← Back
            </button>
            <Link to="/" className="qs-priv-brand-link">
              QalbSense Sanctuary
            </Link>
          </div>
        )}

        <main className="qs-priv-doc">
          <h1>Privacy Policy</h1>
          <p className="qs-priv-updated">Last updated: {LAST_UPDATED}</p>

          {/* THE SHORT VERSION */}
          <section className="qs-priv-summary" aria-label="Privacy policy summary">
            <h2 className="qs-priv-summary-title" style={{ margin: "0 0 10px", padding: 0, border: "none", fontSize: 15 }}>
              The short version
            </h2>
            <ul>
              <li>
                <strong>Your journals are encrypted on your device first.</strong> Journals, mood
                check-ins, reflections, Ask QalbSense history, and weekly reflections are locked with
                your Sanctuary Passphrase before they are stored — not even QalbSense can read them.
              </li>
              <li>
                <strong>Optional AI is always your choice.</strong> Choose <em>Save Entry</em>{" "}
                anytime to keep entries completely private without sending anything to an AI
                provider.
              </li>
              <li>
                <strong>No ads, no data selling, no trackers.</strong> We never sell or rent your
                reflections, never run ad networks, and never use advertising or analytics tracking
                cookies.
              </li>
              <li>
                <strong>You stay in full control.</strong> Export your sanctuary, withdraw AI
                consent instantly, lock your vault in one tap, or permanently delete your entire
                account directly from Settings.
              </li>
            </ul>
          </section>

          {/* 1. WHO WE ARE */}
          <h2 className="first-section">Who we are</h2>
          <p>
            <strong>QalbSense</strong> (a product by Fitrah) is an ad-free Islamic Tazkiyat an-Nafs
            education platform and private <em>Muhasabah</em> (self-reflection) companion available
            at <strong>qalbsense.com</strong>. We treat every reflection entrusted to QalbSense as
            an <em>Amānah</em> (sacred trust).
          </p>
          <p>
            If you have any questions about this policy or your data, you can reach us at{" "}
            <a href="mailto:support@qalbsense.com">support@qalbsense.com</a>.
          </p>

          {/* 2. YOUR SANCTUARY VAULT & ON-DEVICE ENCRYPTION */}
          <h2>Your Sanctuary Vault and on-device encryption</h2>
          <p>
            When you save a journal entry, mood check-in, reflection, closing du‘ā’, Ask QalbSense
            conversation, or Weekly Reflection, QalbSense encrypts those sensitive fields{" "}
            <strong>inside your browser using AES-256-GCM</strong> before sending them to Cloud
            Firestore.
          </p>
          <ul>
            <li>
              <strong>Fail-closed protection:</strong> If your Sanctuary Vault is locked, QalbSense
              refuses to save sensitive entries rather than falling back to unencrypted text. Our
              database security rules also reject writes that are not in valid encrypted format (
              <code>enc:v1:...</code>).
            </li>
            <li>
              <strong>Independent Sanctuary Passphrase &amp; Recovery Key:</strong> Your vault uses
              a 256-bit master key wrapped by your dedicated Sanctuary Passphrase (PBKDF2-SHA256,
              210,000 iterations) and a one-time Recovery Key — completely separate from your login
              password so resetting your login password never breaks access to your history.
            </li>
            <li>
              <strong>Optional 30-day convenience:</strong> If you check{" "}
              <em>Remember on this device for 30 days</em>, your unlocked key is stored in your
              browser’s <code>IndexedDB</code> as a <strong>non-extractable</strong> Web Crypto{" "}
              <code>CryptoKey</code> (raw key bytes cannot be read by JavaScript) and expires
              automatically after 30 days. On shared devices, leave that unchecked to keep your key
              tab-only.
            </li>
          </ul>
          <div className="qs-priv-note">
            <strong>Honest boundary:</strong> Client-side encryption protects your saved reflections
            against database exposure or cloud storage breaches. It cannot protect against a
            compromised device, malicious browser extensions with page access, or someone using your
            unlocked screen. Tap <strong>Lock</strong> in the Sanctuary bar whenever you step away
            from a shared device.
          </div>

          {/* 3. WHAT WE COLLECT */}
          <h2>What we collect</h2>
          <div className="qs-priv-table-wrap">
            <table className="qs-priv-table">
              <thead>
                <tr>
                  <th>Information</th>
                  <th>What it includes</th>
                </tr>
              </thead>
              <tbody>
                {COLLECTED_DATA_ROWS.map(([category, details]) => (
                  <tr key={category}>
                    <td>{category}</td>
                    <td>{details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4. HOW WE USE IT */}
          <h2>How we use it</h2>
          <ul>
            <li>
              Provide your private Muhasabah journal, mood check-ins, reflection history, Ask
              QalbSense history, and Weekly Reflection across your devices.
            </li>
            <li>
              Generate optional Qur’ān and Sunnah reflections or answers — strictly when you have
              granted AI consent and explicitly requested AI guidance.
            </li>
            <li>
              Manage account sign-in, email verification, password resets, and security rate limits
              that keep the sanctuary reliable.
            </li>
            <li>
              Send essential account emails (verification or password reset) and, if you signed up
              for the founding waitlist, occasional launch updates.
            </li>
          </ul>
          <p>
            We never sell or rent your personal information, never show advertisements, and never
            build marketing or behavioral profiles from your reflections. QalbSense is a spiritual
            reflection and education companion — it is <strong>not</strong> medical, clinical, or
            emergency care, and it does <strong>not</strong> issue Islamic legal verdicts (fatwas).
          </p>

          {/* 5. OPTIONAL AI PROCESSING, SEMANTIC RETRIEVAL & CRISIS SAFETY */}
          <h2>Optional AI processing, retrieval, and crisis safety</h2>
          <p>
            Because AI models cannot read encrypted ciphertext, QalbSense clearly separates private
            storage from optional AI processing:
          </p>

          {user && (
            <div
              className="qs-priv-consent-box"
              style={{
                background:
                  consentState.loadState === "error"
                    ? "#fdf2f0"
                    : consentState.granted
                    ? "#eef6f0"
                    : "#fdf8ec",
                border: `1px solid ${
                  consentState.loadState === "error"
                    ? "#efc5be"
                    : consentState.granted
                    ? "#cfe6d8"
                    : "#eed9a8"
                }`,
              }}
            >
              <div className="qs-priv-consent-row">
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#132a20" }}>
                    Your AI Processing Consent:{" "}
                    <span
                      style={{
                        color:
                          consentState.loadState === "error"
                            ? "#b43225"
                            : consentState.granted
                            ? "#167754"
                            : "#8a5a00",
                      }}
                    >
                      {consentState.loadState === "loading"
                        ? "Checking…"
                        : consentState.loadState === "error"
                        ? "Status Unavailable"
                        : consentState.granted
                        ? "Enabled"
                        : "Paused / Not Granted"}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: "#4d675b", marginTop: 2 }}>
                    Policy version: <code>{consentState.currentVersion}</code> · Changes take effect
                    immediately across all servers while Save-only journaling remains active.
                  </div>
                </div>
                {consentState.loadState === "error" ? (
                  <button
                    type="button"
                    onClick={loadConsent}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 10,
                      border: "1px solid #b43225",
                      background: "#ffffff",
                      color: "#b43225",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Retry
                  </button>
                ) : consentState.loadState === "loaded" ? (
                  <button
                    type="button"
                    disabled={savingConsent}
                    onClick={() => handleToggleConsent(!consentState.granted)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 10,
                      border: consentState.granted ? "1px solid #c95645" : "none",
                      background: consentState.granted ? "#ffffff" : "#167754",
                      color: consentState.granted ? "#b43225" : "#ffffff",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: savingConsent ? "default" : "pointer",
                    }}
                  >
                    {savingConsent
                      ? "Updating…"
                      : consentState.granted
                      ? "Withdraw AI Consent"
                      : "Enable AI Consent"}
                  </button>
                ) : null}
              </div>
              {consentState.error && (
                <div style={{ marginTop: 8, fontSize: 12.5, color: "#b43225", fontWeight: 600 }}>
                  {consentState.error}
                </div>
              )}
            </div>
          )}

          <ul>
            <li>
              <strong>Save Entry (zero AI):</strong> Encrypts your entry in your browser and saves it
              to Cloud Firestore. Nothing is ever sent to an AI provider.
            </li>
            <li>
              <strong>Reflect &amp; Ask QalbSense:</strong> Sends only the text needed for that
              specific request over encrypted HTTPS to QalbSense’s authenticated backend (which
              verifies your recorded AI consent). Once returned, your entry and reflection are
              encrypted locally before saving.
            </li>
            <li>
              <strong>Weekly Reflection:</strong> Sends short excerpts (up to 140 characters
              each) of up to your last 5 reflections, along with recent mood themes, over HTTPS to
              generate your weekly reflection.
            </li>
            <li>
              <strong>Groq (Primary Chat Inference — Zero Data Retention Enabled):</strong>{" "}
              Processes prompts over TLS to generate structured Qur’ān and Sunnah reflections. Our
              Groq organization has <strong>Zero Data Retention (ZDR)</strong> enabled, meaning Groq
              does not train on or retain your prompt/response content after inference.
            </li>
            <li>
              <strong>Google Gemini (Semantic Retrieval &amp; Fallback):</strong> Even when Groq
              generates the response, QalbSense may send your query or weekly themes to Google
              Gemini’s embedding endpoint (<code>gemini-embedding-001</code>) solely to retrieve
              relevant Qur’ān verses, Tafsir Ibn Kathir passages, and authenticated Hadiths — or use
              Gemini as a fallback if Groq is unavailable. QalbSense does not store raw personal
              query strings in its server embedding cache.
            </li>
            <li>
              <strong>No server prompt logs:</strong> QalbSense’s backend does not log your journal
              entries or questions to server logs or analytics files.
            </li>
            <li>
              <strong>Crisis-safety pathway:</strong> Before any AI model sees your text, a
              deterministic safety check screens for expressions of imminent self-harm or crisis. If
              triggered, QalbSense bypasses the AI model completely and immediately directs you to
              local emergency services and free confidential helplines worldwide at{" "}
              <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
                findahelpline.com
              </a>
              .
            </li>
          </ul>
          <p>
            <strong>Practical tip:</strong> When using optional AI features, avoid including full
            legal names, home addresses, phone numbers, or other sensitive identifying details in
            your prompt text.
          </p>

          {/* 6. COOKIES & STORAGE ON YOUR DEVICE */}
          <h2>Cookies and storage on your device</h2>
          <p>
            QalbSense uses only strictly essential browser storage needed for your account and
            sanctuary to work:
          </p>
          <ul>
            <li>
              <strong>Authentication session:</strong> Managed by Firebase Authentication so you
              stay signed in securely.
            </li>
            <li>
              <strong>Sanctuary Vault key (<code>IndexedDB</code>):</strong> Stores your
              non-extractable <code>CryptoKey</code> only if you choose 30-day device remember.
            </li>
            <li>
              <strong>Unsaved journal drafts (<code>sessionStorage</code>):</strong> Held
              temporarily while your tab is open and cleared automatically when you save, close the
              tab, or sign out.
            </li>
            <li>
              <strong>UI preferences (<code>localStorage</code>):</strong> Stores non-sensitive
              display preferences such as your Arabic text size and preferred greeting name.
            </li>
          </ul>
          <p>
            We use <strong>zero</strong> advertising cookies, zero third-party analytics trackers,
            and zero cross-site tracking pixels.
          </p>

          {/* 7. SERVICES WE RELY ON */}
          <h2>Services we rely on</h2>
          <p>
            To keep QalbSense fast, reliable, and secure, we rely on a small set of trusted
            infrastructure providers:
          </p>
          <ul>
            <li>
              <strong>Vercel:</strong> Hosts the QalbSense website and web application.
            </li>
            <li>
              <strong>Render:</strong> Hosts QalbSense’s authenticated API server.
            </li>
            <li>
              <strong>Google Firebase (Authentication &amp; Cloud Firestore):</strong> Manages
              account sign-in, email verification, encrypted Sanctuary storage, and AI consent
              records.
            </li>
            <li>
              <strong>Groq:</strong> Primary AI inference provider for optional reflections and
              Q&amp;A (with Zero Data Retention enabled).
            </li>
            <li>
              <strong>Google Gemini:</strong> Semantic retrieval embeddings (
              <code>gemini-embedding-001</code>) and fallback AI inference when primary inference is
              unavailable.
            </li>
            <li>
              <strong>Browser speech services (optional):</strong> Your device or browser vendor’s
              built-in Web Speech API only if you choose to dictate with the Speak button.
            </li>
          </ul>
          <p>
            Some of these providers store or process data outside your home country (including in
            the United States and Europe). We work only with reputable providers that protect data
            with strong encryption and security controls.
          </p>

          {/* 8. HOW LONG WE KEEP IT */}
          <h2>How long we keep it</h2>
          <p>
            We keep your account and encrypted Sanctuary records for as long as your account exists.
            Unsaved drafts clear automatically when you save, close your browser tab, or sign out.
          </p>
          <p>
            If you delete your account from <strong>Settings → Delete Account</strong>, we
            permanently delete your login account along with all stored journals, mood check-ins,
            reflections, weekly reflections, Ask QalbSense history, and consent records. Automated
            infrastructure backup copies expire automatically within a short standard window, and
            temporary in-memory security rate-limit counters clear on their own.
          </p>

          {/* 9. YOUR CHOICES & RIGHTS */}
          <h2>Your choices and rights</h2>
          <ul>
            <li>
              <strong>See and export:</strong> View your history anytime in the app, or download a
              complete JSON export of your unlocked Sanctuary directly from{" "}
              <strong>Settings → Export My Sanctuary</strong>.
            </li>
            <li>
              <strong>Control AI anytime:</strong> Grant or withdraw AI processing consent in{" "}
              <strong>Settings</strong> or on this page — effective immediately across all servers
              without affecting Save-only encrypted journaling.
            </li>
            <li>
              <strong>Lock or sign out:</strong> Tap <strong>Lock</strong> to immediately clear the
              active vault key from your browser, or sign out cleanly (preserving your encrypted
              cloud history for your next sign-in).
            </li>
            <li>
              <strong>Delete:</strong> Delete individual Ask QalbSense conversations, clear your
              entire Ask history, or permanently delete your whole account from{" "}
              <strong>Settings → Delete Account</strong>.
            </li>
            <li>
              <strong>Ask us &amp; legal rights:</strong> Depending on where you live, you have
              rights under laws such as the{" "}
              <strong>Nigeria Data Protection Act (NDPA)</strong>,{" "}
              <strong>UK/EU GDPR</strong>, or <strong>CCPA</strong> to access, correct, export, or
              delete your data. Email{" "}
              <a href="mailto:support@qalbsense.com">support@qalbsense.com</a> for any privacy
              request. You also have the right to lodge a complaint with the{" "}
              <strong>Nigeria Data Protection Commission (NDPC)</strong> or your local data
              protection authority.
            </li>
          </ul>

          {/* 10. SECURITY */}
          <h2>Security</h2>
          <p>
            We protect QalbSense with HTTPS/TLS encryption in transit, fail-closed client-side
            AES-256-GCM encryption at rest, strict Cloud Firestore rules enforcing ownership and
            ciphertext format on every write, verified-email authentication, strict CORS and Helmet
            security headers, and per-user / per-IP abuse rate limiting.
          </p>
          <p>
            No system on the internet can guarantee absolute security, but we treat your trust
            seriously — and if a security breach ever affects your account data, we will notify you
            promptly and transparently.
          </p>

          {/* 11. CHILDREN */}
          <h2>Children</h2>
          <p>
            QalbSense is not intended for children under 13 (or the minimum age of digital consent
            in your country), and we do not knowingly collect personal information from children. If
            you believe a child has created an account, please email{" "}
            <a href="mailto:support@qalbsense.com">support@qalbsense.com</a> so we can delete it
            promptly.
          </p>

          {/* 12. CHANGES TO THIS POLICY */}
          <h2>Changes to this policy</h2>
          <p>
            Whenever we update this policy, we change the “Last updated” date at the top of this
            page. For meaningful changes — especially anything affecting optional AI processing — we
            will notify you clearly inside QalbSense and ask for renewed consent where appropriate
            before the change takes effect.
          </p>
        </main>

        {isInApp && (
          <footer className="qs-priv-inapp-footer">
            <p style={{ margin: "0 0 8px" }}>
              Questions about privacy or security? Email{" "}
              <a href="mailto:support@qalbsense.com">support@qalbsense.com</a>.
            </p>
            <Link to="/">Return to QalbSense →</Link>
          </footer>
        )}
      </div>

      {!isInApp && <PublicFooter />}
    </div>
  );
}
