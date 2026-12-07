import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getAiConsentStatus, setAiConsent } from "../services/consentService.js";

const LAST_UPDATED = "December 2026";

export default function PrivacyPage({ user = null }) {
  const navigate = useNavigate();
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
      } catch { /* ignore */ }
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
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7f0",
        color: "#1d3129",
        fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
        padding: "32px 20px 72px",
      }}
    >
      <div style={{ maxWidth: 780, margin: "0 auto" }}>
        {/* Top Navigation */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 28,
          }}
        >
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
            style={{
              background: "#ffffff",
              border: "1px solid #dce5da",
              borderRadius: 999,
              padding: "8px 16px",
              fontSize: 13.5,
              fontWeight: 500,
              color: "#1d3129",
              cursor: "pointer",
            }}
          >
            ← Back
          </button>

          <Link
            to={user ? "/" : "/"}
            style={{
              fontSize: 13.5,
              fontWeight: 600,
              color: "#167754",
              textDecoration: "none",
            }}
          >
            QalbSense Sanctuary
          </Link>
        </div>

        {/* Header Card */}
        <header
          style={{
            background: "#ffffff",
            border: "1px solid #dce5da",
            borderRadius: 20,
            padding: "32px 28px",
            marginBottom: 22,
          }}
        >
          <span
            style={{
              display: "inline-block",
              fontSize: 11.5,
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#167754",
              background: "#edf6f0",
              border: "1px solid #cfe6d8",
              borderRadius: 999,
              padding: "4px 12px",
              marginBottom: 14,
            }}
          >
            Privacy &amp; AI Transparency
          </span>

          <h1
            style={{
              margin: "0 0 10px",
              fontSize: "clamp(1.65rem, 3.2vw, 2.2rem)",
              lineHeight: 1.2,
              fontWeight: 600,
              color: "#132a20",
            }}
          >
            How QalbSense Protects Your Reflections
          </h1>

          <p
            style={{
              margin: "0 0 14px",
              fontSize: 15.5,
              lineHeight: 1.65,
              color: "#435c50",
            }}
          >
            We believe trust requires clarity, not vague buzzwords. This page explains exactly what
            is encrypted on your device, what is sent when you request an optional AI reflection,
            how your browser session works, and the controls you hold over your sanctuary.
          </p>

          <div style={{ fontSize: 12.5, color: "#688074" }}>
            Last updated: {LAST_UPDATED}
          </div>
        </header>

        {/* At-a-glance Summary */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
            marginBottom: 22,
          }}
        >
          {[
            {
              label: "Stored Journals",
              value: "AES-256-GCM Encrypted",
              detail: "Encrypted in your browser before being saved to Cloud Firestore.",
            },
            {
              label: "Optional AI Reflect",
              value: "Transient HTTPS Processing",
              detail: "Unencrypted text is sent only when you ask AI to reflect or answer.",
            },
            {
              label: "Ads & Data Resale",
              value: "Strictly Zero",
              detail: "No ad trackers, no selling reflections, no profiling.",
            },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                background: "#ffffff",
                border: "1px solid #dce5da",
                borderRadius: 16,
                padding: "18px 18px",
              }}
            >
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "#5f796d",
                  marginBottom: 6,
                }}
              >
                {item.label}
              </div>
              <div
                style={{
                  fontSize: 15.5,
                  fontWeight: 600,
                  color: "#167754",
                  marginBottom: 6,
                }}
              >
                {item.value}
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.5, color: "#4a6357" }}>
                {item.detail}
              </div>
            </div>
          ))}
        </section>

        {/* Detailed Sections */}
        <main style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <PolicySection
            number="01"
            title="What Is Encrypted at Rest (Fail-Closed Client-Side AES-256-GCM)"
          >
            <p>
              When you save a journal entry, mood check-in, AI reflection, closing du‘ā’, or weekly
              mirror summary to your account, QalbSense encrypts those sensitive fields{" "}
              <strong>inside your browser using AES-256-GCM</strong> before sending them to Cloud
              Firestore. Encryption fails closed: if your Sanctuary Vault is locked, QalbSense
              refuses to save rather than falling back to plaintext.
            </p>
            <p>
              Your Sanctuary Vault uses an independent 256-bit master key wrapped by your dedicated{" "}
              <strong>Sanctuary Passphrase</strong> (PBKDF2-SHA256, 210,000 iterations) and a
              one-time <strong>Recovery Key</strong> — completely separate from your Firebase login
              password so password resets never break access to your encrypted journal history.
            </p>
          </PolicySection>

          <PolicySection
            number="02"
            title="Activity-by-Activity Privacy Breakdown"
          >
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 13.5,
                  lineHeight: 1.55,
                }}
              >
                <thead>
                  <tr style={{ borderBottom: "1px solid #dce5da", textAlign: "left", color: "#132a20" }}>
                    <th style={{ padding: "8px 10px 8px 0" }}>Activity</th>
                    <th style={{ padding: "8px 0" }}>How Your Data Is Handled</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    [
                      "Saved journals, moods & reflections",
                      "Encrypted in your browser (AES-256-GCM) before storage in Cloud Firestore. Fails closed if vault is locked.",
                    ],
                    [
                      "Save only",
                      "Encrypted in your browser and saved to Firestore. Never sent to any AI provider.",
                    ],
                    [
                      "AI Reflect & Ask QalbSense",
                      "Only the text required for that request is sent over HTTPS to QalbSense’s authenticated backend (enforcing your recorded AI consent) for retrieval and AI generation, then encrypted locally before saving.",
                    ],
                    [
                      "Weekly Mirror digest",
                      "Sends short excerpts (up to 140 characters each) of up to your last 5 reflections, along with recent mood themes, over HTTPS for Gemini semantic retrieval and weekly digest generation.",
                    ],
                    [
                      "Unsaved journal drafts",
                      "Held temporarily in browser sessionStorage while this tab is open; automatically cleared when the tab closes, on save, or on sign-out.",
                    ],
                    [
                      "Ask QalbSense saved history",
                      "Encrypted in your browser (AES-256-GCM) and stored under your account in Cloud Firestore so it persists across sign-outs, browsers, and devices (and powers Weekly Mirror via the same encrypted pathway). You can delete any individual conversation or clear your entire Ask QalbSense history at any time.",
                    ],
                    [
                      "Voice dictation (Speak button)",
                      "Uses your browser’s built-in Web Speech API (SpeechRecognition). Depending on your browser/OS (e.g. Chrome/Google or Safari/Apple), audio transcription may be processed by the browser vendor’s speech service outside QalbSense.",
                    ],
                  ].map(([activity, handling]) => (
                    <tr key={activity} style={{ borderBottom: "1px solid #eef3ec" }}>
                      <td style={{ padding: "9px 12px 9px 0", fontWeight: 600, color: "#1d3129", verticalAlign: "top", whiteSpace: "nowrap" }}>
                        {activity}
                      </td>
                      <td style={{ padding: "9px 0", color: "#3d5649" }}>{handling}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PolicySection>

          <PolicySection
            number="03"
            title="Optional AI Processing & Semantic Retrieval"
          >
            <p>
              True end-to-end encryption means no server or third-party processor ever sees plaintext
              at any point. Because AI models cannot read ciphertext to offer Qur’ān and Sunnah
              guidance, <strong>QalbSense separates private storage from optional AI processing</strong>:
            </p>
            <ul style={{ margin: "10px 0 12px", paddingLeft: 20, lineHeight: 1.7 }}>
              <li>
                <strong>Save only:</strong> Encrypts your journal entry in your browser and stores
                it in Firestore. Your text is <em>never</em> sent to an AI provider.
              </li>
              <li>
                <strong>Reflect / Ask QalbSense / Weekly Mirror:</strong> Sends only the text needed
                for that request over encrypted HTTPS to QalbSense’s backend server, which forwards
                it to our configured AI inference providers (<strong>Groq</strong> and{" "}
                <strong>Google Gemini</strong>) to generate your reflection or answer.
              </li>
            </ul>
            <p>
              QalbSense’s backend does <strong>not</strong> log your journal entries or questions to
              server logs or analytics files. Once the reflection is returned to your browser, both
              your entry and the reflection are encrypted locally before saving to Firestore.
            </p>
            <p style={{ fontSize: 13.5, color: "#526b5f" }}>
              <strong>Practical tip:</strong> If you use AI features, we recommend avoiding full
              legal names, addresses, phone numbers, or other sensitive identifying details in your
              prompt text.
            </p>
          </PolicySection>

          <PolicySection
            number="04"
            title="AI Providers: Chat Inference vs. Semantic Embeddings"
          >
            <p>
              When you invoke an AI feature (<strong>Reflect</strong>,{" "}
              <strong>Ask QalbSense</strong>, or <strong>Weekly Mirror</strong>), two distinct
              processing steps may occur over encrypted HTTPS:
            </p>
            <ul style={{ margin: "10px 0 0", paddingLeft: 20, lineHeight: 1.7 }}>
              <li>
                <strong>Chat Inference — Groq (Primary, Zero Data Retention Enabled):</strong>{" "}
                Processes your prompt over TLS to generate structured Qur’ān &amp; Sunnah
                reflections and answers. Our Groq organization has{" "}
                <strong>Zero Data Retention (ZDR)</strong> enabled, meaning Groq does not train
                models on your inputs or retain prompt/response content after inference.
              </li>
              <li>
                <strong>Semantic Retrieval Embeddings — Google Gemini (<code>gemini-embedding-001</code>):</strong>{" "}
                Even when Groq generates the chat response, QalbSense may send your query or weekly
                themes to Google’s Gemini embedding endpoint solely to compute vector similarity for
                retrieving relevant Qur’ān verses, Hadiths, or Tazkiyah articles. QalbSense does not
                retain raw personal query strings in its server embedding cache.
              </li>
              <li>
                <strong>Chat Inference Fallback — Google Gemini:</strong> Used only when primary
                Groq inference is unavailable. Requests are transmitted over HTTPS under Google’s
                Gemini API terms.
              </li>
            </ul>
          </PolicySection>

          <PolicySection
            number="05"
            title="Browser Session, Drafts, Voice & Local Device Security Model"
          >
            <p>
              When you choose <strong>Remember on this device for 30 days</strong>, your unlocked
              vault key is stored in your browser’s <code>IndexedDB</code> as a{" "}
              <strong>non-extractable</strong> Web Crypto <code>CryptoKey</code> (meaning its raw
              key bytes cannot be exported by JavaScript) and automatically expires after 30 days.
              On shared devices, uncheck that option to keep the key tab-only. Unsaved journal
              drafts live in <code>sessionStorage</code> and clear when the tab closes or on
              sign-out.
            </p>
            <p>
              If you choose to use the optional <strong>Speak</strong> dictation button, your
              browser’s Web Speech API handles speech-to-text conversion; depending on your browser
              and operating system, audio may be processed by your browser vendor’s speech service.
            </p>
            <p>
              <strong>What this protects against — and what it does not:</strong> Client-side
              encryption protects your saved reflections against unauthorized database exposure or
              cloud storage breaches. It cannot protect against a compromised device, malicious
              browser extensions with page access, or someone using your unlocked browser tab. Use
              the <strong>Lock</strong> button in the Sanctuary Vault bar whenever you step away
              from a shared device.
            </p>
          </PolicySection>

          <PolicySection
            number="06"
            title="Your Controls, AI Consent & Account Data"
          >
            {user && (
              <div
                style={{
                  margin: "6px 0 14px",
                  padding: "14px 16px",
                  borderRadius: 14,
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
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: "#132a20" }}>
                      Server-Enforced AI Processing Consent:{" "}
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
                          ? "Status Unavailable (Connection Error)"
                          : consentState.granted
                          ? "Enabled"
                          : "Not Granted / Withdrawn"}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "#4d675b", marginTop: 2 }}>
                      Policy version: <code>{consentState.currentVersion}</code> · Withdrawing consent takes effect immediately across all servers while keeping Save-only encrypted journaling active.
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
                        : "Grant AI Consent"}
                    </button>
                  ) : null}
                </div>
                {consentState.error && (
                  <div style={{ marginTop: 8, fontSize: 12, color: "#b43225", fontWeight: 600 }}>
                    {consentState.error}
                  </div>
                )}
              </div>
            )}
            <ul style={{ margin: "6px 0 0", paddingLeft: 20, lineHeight: 1.75 }}>
              <li>
                <strong>Journal privately without AI:</strong> Choose <em>Save only</em> anytime to
                keep entries strictly encrypted between your browser and Firestore.
              </li>
              <li>
                <strong>Lock your vault in one tap:</strong> Click <em>Lock</em> in the Sanctuary
                bar to immediately clear the active encryption key from browser session storage.
              </li>
              <li>
                <strong>Sign out cleanly:</strong> Signing out clears your vault key, local drafts,
                and cached session history from the browser.
              </li>
              <li>
                <strong>Zero behavioral advertising:</strong> We do not run ad networks, sell user
                data, or monetize your spiritual reflections.
              </li>
            </ul>
          </PolicySection>
        </main>

        {/* Footer */}
        <footer
          style={{
            marginTop: 32,
            textAlign: "center",
            fontSize: 13,
            color: "#60796d",
          }}
        >
          <p style={{ margin: "0 0 10px" }}>
            Questions about privacy or security? Reach out via the QalbSense community channels.
          </p>
          <Link
            to="/"
            style={{
              color: "#167754",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Return to QalbSense →
          </Link>
        </footer>
      </div>
    </div>
  );
}

function PolicySection({ number, title, children }) {
  return (
    <section
      style={{
        background: "#ffffff",
        border: "1px solid #dce5da",
        borderRadius: 18,
        padding: "24px 26px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: "#167754",
            letterSpacing: "0.06em",
          }}
        >
          {number}
        </span>
        <h2
          style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 600,
            color: "#132a20",
          }}
        >
          {title}
        </h2>
      </div>
      <div
        style={{
          fontSize: 14.8,
          lineHeight: 1.7,
          color: "#365044",
        }}
      >
        {children}
      </div>
    </section>
  );
}
