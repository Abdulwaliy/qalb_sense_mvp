import { useState } from "react";
import { Link } from "react-router-dom";
import { updateDisplayName } from "../services/accountService.js";
import { setAiConsent } from "../services/consentService.js";
import { setupVaultPassphrase } from "../utils/crypto.js";
import { saveUserPreferences } from "../utils/preferences.js";
import { BrandLogo } from "./BrandLogo.jsx";

const HEART_INTENTIONS = [
  "Calm & Sakīnah",
  "Easing anxiety & overthinking",
  "Healing from grief or burnout",
  "Consistency in worship & remembrance",
  "Purifying the heart (Tazkiyah)",
  "Daily gratitude (Shukr)",
];

export default function OnboardingFlow({ user, onComplete }) {
  const uid = user?.uid;
  const [step, setStep] = useState(1); // 1: Name, 2: Heart Focus, 3: Vault, 4: AI Choice

  // Step 1
  const [name, setName] = useState(user?.displayName || "");
  // Step 2
  const [intentions, setIntentions] = useState([]);
  // Step 3
  const [passphrase, setPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);
  const [recoveryKey, setRecoveryKey] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggleIntention = (item) => {
    setIntentions((prev) => {
      if (prev.includes(item)) return prev.filter((x) => x !== item);
      if (prev.length >= 3) return prev;
      return [...prev, item];
    });
  };

  const handleStep1Next = async (e) => {
    e?.preventDefault();
    setError("");
    const clean = name.trim();
    if (clean) {
      setBusy(true);
      try {
        await updateDisplayName(clean);
      } catch {
        // Non-blocking: still save locally
      } finally {
        setBusy(false);
      }
      saveUserPreferences(uid, { displayName: clean });
    }
    setStep(2);
  };

  const handleStep2Next = () => {
    saveUserPreferences(uid, { intentions });
    setStep(3);
  };

  const handleCreateVault = async (e) => {
    e.preventDefault();
    setError("");
    if (passphrase.length < 8) {
      setError("Choose a Sanctuary Passphrase of at least 8 characters.");
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError("Passphrases do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await setupVaultPassphrase(uid, passphrase, { rememberDevice });
      setPassphrase("");
      setConfirmPassphrase("");
      setRecoveryKey(res.recoveryKey);
    } catch (err) {
      setError(err?.message || "Could not set up your private vault. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleAiChoice = async (granted) => {
    setError("");
    setBusy(true);
    try {
      await setAiConsent(granted);
      try {
        const key = `qalbsense_ai_consent_v1_${uid || "guest"}`;
        if (granted) localStorage.setItem(key, "accepted");
        else localStorage.removeItem(key);
      } catch { /* ignore */ }
      saveUserPreferences(uid, { onboardingCompleted: true });
      onComplete?.();
    } catch (err) {
      if (!granted) {
        // Save-only choice can still proceed even if offline
        saveUserPreferences(uid, { onboardingCompleted: true });
        onComplete?.();
      } else {
        setError(err?.message || "Could not save your preference right now. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(circle at 50% 18%, rgba(22, 119, 84, 0.08), transparent 55%), #f5f7f0",
        color: "#1d3129",
        fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 18px 40px",
      }}
    >
      <div style={{ marginBottom: 20 }}>
        <BrandLogo size={24} wordSize={20} innerFill="#f5f7f0" />
      </div>

      <div
        style={{
          width: "100%",
          maxWidth: 440,
          background: "#ffffff",
          border: "1px solid #dce6dc",
          borderRadius: 24,
          padding: "26px 24px 24px",
          boxShadow: "0 14px 40px rgba(7, 27, 18, 0.06)",
        }}
      >
        {/* 4-Step Progress Indicator */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {[1, 2, 3, 4].map((s) => (
              <span
                key={s}
                style={{
                  width: s === step ? 22 : 8,
                  height: 8,
                  borderRadius: 999,
                  background: s <= step ? "#167754" : "#dce6dc",
                  transition: "all 0.25s ease",
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: 11, fontWeight: 700, color: "#688074", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            Step {step} of 4
          </span>
        </div>

        {/* ── STEP 1: PREFERRED NAME ── */}
        {step === 1 && (
          <form onSubmit={handleStep1Next}>
            <h1 style={titleStyle}>Assalamu Alaykum — what should we call you?</h1>
            <p style={subStyle}>
              Share a first name or kunyah so your sanctuary feels personal. You can change or
              remove this anytime in Settings.
            </p>
            <input
              type="text"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Abdulwaliy, Aisha, Umm Maryam…"
              autoFocus
              style={{ ...inputStyle, marginBottom: 16 }}
            />
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                onClick={() => setStep(2)}
                style={{ ...secondaryBtnStyle, flex: 1 }}
              >
                Skip
              </button>
              <button type="submit" disabled={busy} style={{ ...primaryBtnStyle(busy), flex: 1.8 }}>
                {busy ? "Saving…" : "Continue →"}
              </button>
            </div>
          </form>
        )}

        {/* ── STEP 2: HEART FOCUS / INTENTION ── */}
        {step === 2 && (
          <div>
            <h1 style={titleStyle}>What is your heart seeking most right now?</h1>
            <p style={subStyle}>
              Choose up to 3 focuses (optional). This gently shapes your starter prompts and
              Tazkiyah reading suggestions.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
              {HEART_INTENTIONS.map((item) => {
                const active = intentions.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleIntention(item)}
                    style={{
                      padding: "9px 13px",
                      borderRadius: 999,
                      border: active ? "1.5px solid #167754" : "1px solid #d8e4da",
                      background: active ? "#eef6f0" : "#fafcf9",
                      color: active ? "#125c41" : "#365044",
                      fontSize: 12.5,
                      fontWeight: active ? 700 : 500,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {active ? "✓ " : ""}
                    {item}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" onClick={() => setStep(1)} style={{ ...secondaryBtnStyle, flex: 0.9 }}>
                ← Back
              </button>
              <button type="button" onClick={handleStep2Next} style={{ ...primaryBtnStyle(false), flex: 2 }}>
                {intentions.length > 0 ? "Continue →" : "Skip for now →"}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: PRIVATE SANCTUARY VAULT + RECOVERY KEY ── */}
        {step === 3 && !recoveryKey && (
          <form onSubmit={handleCreateVault}>
            <h1 style={titleStyle}>Protect your private diary</h1>
            <p style={subStyle}>
              Create a private passphrase (separate from your login password) to encrypt your
              journals and reflections. With 30-day remember enabled, you’ll only enter it once a
              month.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Sanctuary passphrase (min 8 characters)…"
                autoComplete="new-password"
                autoFocus
                style={inputStyle}
              />
              <input
                type="password"
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Confirm sanctuary passphrase…"
                autoComplete="new-password"
                style={inputStyle}
              />
              <label style={rememberLabelStyle}>
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  style={{ accentColor: "#167754" }}
                />
                <span>Remember on this device for 30 days (uncheck on shared computers)</span>
              </label>
            </div>
            {error && <div style={errorStyle}>{error}</div>}
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" onClick={() => setStep(2)} style={{ ...secondaryBtnStyle, flex: 0.9 }}>
                ← Back
              </button>
              <button type="submit" disabled={busy} style={{ ...primaryBtnStyle(busy), flex: 2 }}>
                {busy ? "Securing Vault…" : "Create Private Vault →"}
              </button>
            </div>
          </form>
        )}

        {step === 3 && recoveryKey && (
          <div>
            <h1 style={titleStyle}>Save your one-time Recovery Key</h1>
            <p style={subStyle}>
              Keep this key somewhere safe (like a password manager). If you ever forget your
              Sanctuary Passphrase, this key restores access to all your encrypted journals.
            </p>
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                background: "#eef6f0",
                border: "1.5px dashed #167754",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 13.5,
                fontWeight: 700,
                letterSpacing: "0.04em",
                textAlign: "center",
                color: "#0b281a",
                marginBottom: 16,
                wordBreak: "break-all",
              }}
            >
              {recoveryKey}
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(recoveryKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 2000);
                  } catch { /* ignore */ }
                }}
                style={{ ...secondaryBtnStyle, flex: 1 }}
              >
                {copiedKey ? "Copied ✓" : "Copy Key"}
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                style={{ ...primaryBtnStyle(false), flex: 1.6 }}
              >
                I’ve saved it →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: OPTIONAL AI GUIDANCE CHOICE ── */}
        {step === 4 && (
          <div>
            <h1 style={titleStyle}>Optional Qur’ān &amp; Sunnah AI reflections</h1>
            <p style={subStyle}>
              Your saved journals are always encrypted. When you choose <strong>Reflect</strong> or{" "}
              <strong>Ask QalbSense</strong>, your entry is processed by our AI partners solely to
              offer grounded Qur’ān &amp; Sunnah guidance.
            </p>
            <p style={{ ...subStyle, fontSize: 12, marginTop: -4 }}>
              You can switch between AI reflections and Save-only journaling anytime in Settings.{" "}
              <Link to="/privacy" style={{ color: "#167754", fontWeight: 600, textDecoration: "none" }}>
                Read Privacy Policy →
              </Link>
            </p>
            {error && <div style={errorStyle}>{error}</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAiChoice(true)}
                style={primaryBtnStyle(busy)}
              >
                {busy ? "Entering Sanctuary…" : "Yes, enable AI Reflections"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAiChoice(false)}
                style={secondaryBtnStyle}
              >
                Not now — Save-only journaling
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const titleStyle = {
  margin: "0 0 8px",
  fontSize: 20,
  fontWeight: 800,
  lineHeight: 1.25,
  letterSpacing: "-0.025em",
  color: "#071b12",
};

const subStyle = {
  margin: "0 0 16px",
  fontSize: 13.5,
  lineHeight: 1.6,
  color: "#4a6357",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 14px",
  borderRadius: 12,
  border: "1px solid #d5e0d5",
  background: "#fafcf9",
  color: "#1d3129",
  fontSize: 14,
  outline: "none",
};

const primaryBtnStyle = (busy) => ({
  width: "100%",
  padding: "11px 16px",
  borderRadius: 12,
  border: "none",
  background: "linear-gradient(135deg, #167754 0%, #125c41 100%)",
  color: "#ffffff",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: busy ? "default" : "pointer",
});

const secondaryBtnStyle = {
  width: "100%",
  padding: "11px 14px",
  borderRadius: 12,
  border: "1px solid #d5e0d5",
  background: "#ffffff",
  color: "#3d5649",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};

const rememberLabelStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12,
  color: "#3b594b",
  cursor: "pointer",
  userSelect: "none",
};

const errorStyle = {
  marginBottom: 12,
  fontSize: 12,
  color: "#b43225",
  fontWeight: 600,
  background: "#fdf2f0",
  border: "1px solid #efc5be",
  borderRadius: 10,
  padding: "8px 10px",
};
