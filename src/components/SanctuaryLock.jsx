import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getVaultStatus,
  isVaultUnlocked,
  lockVault,
  recoverVaultWithRecoveryKey,
  setupVaultPassphrase,
  unlockVaultWithPassphrase,
} from "../utils/crypto.js";

export default function SanctuaryLock({ user, onUnlocked, onLocked }) {
  const uid = user?.uid;
  const [configured, setConfigured] = useState(false);
  const [vaultVersion, setVaultVersion] = useState(0);
  const [unlocked, setUnlocked] = useState(() => isVaultUnlocked(uid));
  const [checking, setChecking] = useState(true);

  const [mode, setMode] = useState("unlock"); // "unlock" | "recover" | "setup"
  const [passphrase, setPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);
  const [issuedRecoveryKey, setIssuedRecoveryKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const wasUnlocked = isVaultUnlocked(uid);
    setUnlocked(wasUnlocked);
    setChecking(true);
    getVaultStatus(uid)
      .then((status) => {
        if (cancelled) return;
        setConfigured(status.configured);
        setVaultVersion(status.version);
        setUnlocked(status.unlocked);
        setMode(status.configured ? "unlock" : "setup");
        // If auto-restored from 30-day IndexedDB key on page load, notify parent to decrypt entries
        if (!wasUnlocked && status.unlocked) {
          onUnlocked?.();
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  if (!uid || checking) return null;

  // One-time Recovery Key confirmation card (shown right after vault setup or recovery)
  if (issuedRecoveryKey) {
    return (
      <div
        style={{
          margin: "0 20px 14px",
          padding: "16px 18px",
          borderRadius: 16,
          background: "#eef6f0",
          border: "1.5px solid #167754",
          color: "#123825",
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
          🔑 Save Your One-Time Recovery Key
        </div>
        <p style={{ margin: "0 0 10px", fontSize: 12, lineHeight: 1.55, color: "#2d4c3e" }}>
          Your Sanctuary Passphrase is separate from your login password. Save this recovery key in
          a safe place (like a password manager) — if you ever forget your passphrase, this key lets
          you restore access to all your encrypted entries.
        </p>
        <div
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            background: "#ffffff",
            border: "1px dashed #167754",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: "0.04em",
            textAlign: "center",
            color: "#0b281a",
            marginBottom: 10,
            wordBreak: "break-all",
          }}
        >
          {issuedRecoveryKey}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(issuedRecoveryKey);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                // fallback if clipboard unavailable
              }
            }}
            style={{
              flex: 1,
              padding: "8px 12px",
              borderRadius: 10,
              border: "1px solid #167754",
              background: "#ffffff",
              color: "#167754",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {copied ? "Copied ✓" : "Copy Recovery Key"}
          </button>
          <button
            type="button"
            onClick={() => {
              setIssuedRecoveryKey("");
              onUnlocked?.();
            }}
            style={{
              flex: 1.3,
              padding: "8px 12px",
              borderRadius: 10,
              border: "none",
              background: "#167754",
              color: "#ffffff",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            I’ve saved it — Continue
          </button>
        </div>
      </div>
    );
  }

  // Unlocked status bar
  if (unlocked) {
    return (
      <div
        style={{
          margin: "0 20px 12px",
          padding: "8px 14px",
          borderRadius: 12,
          background: "#eef6f0",
          border: "1px solid #cce0ce",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
          fontSize: 11.5,
          color: "#167754",
          fontWeight: 600,
        }}
      >
        <span>🔒 Storage encrypted (AES-256)</span>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          <Link
            to="/privacy"
            style={{ fontSize: 10.5, color: "#167754", opacity: 0.88, textDecoration: "underline", textUnderlineOffset: 2 }}
          >
            How privacy works
          </Link>
          <button
            type="button"
            onClick={() => {
              lockVault(uid);
              setUnlocked(false);
              setMode("unlock");
              onLocked?.();
            }}
            style={{
              border: "1px solid #bfdcc4",
              background: "#ffffff",
              color: "#167754",
              borderRadius: 999,
              padding: "2px 9px",
              fontSize: 10.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Lock
          </button>
        </div>
      </div>
    );
  }

  // Setup mode: first-time dedicated Sanctuary Passphrase
  if (!configured || mode === "setup") {
    const handleSetup = async (e) => {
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
        setConfigured(true);
        setVaultVersion(2);
        setUnlocked(true);
        setPassphrase("");
        setConfirmPassphrase("");
        setIssuedRecoveryKey(res.recoveryKey);
      } catch (err) {
        setError(err.message || "Could not set up encryption vault.");
      } finally {
        setBusy(false);
      }
    };

    return (
      <form
        onSubmit={handleSetup}
        style={{
          margin: "0 20px 14px",
          padding: "14px 16px",
          borderRadius: 16,
          background: "#f4f9f5",
          border: "1px solid #cfe3d3",
        }}
      >
        <div style={{ fontSize: 12.5, fontWeight: 700, color: "#144730", marginBottom: 4 }}>
          🔐 Set Up Your Sanctuary Vault Passphrase
        </div>
        <p style={{ margin: "0 0 10px", fontSize: 11.5, lineHeight: 1.5, color: "#3b594b" }}>
          Create a dedicated passphrase (separate from your login password) to encrypt your
          journals, moods, and reflections on this device before saving. You’ll receive a recovery
          key next.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="New sanctuary passphrase (min 8 characters)…"
            autoComplete="new-password"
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
          <button type="submit" disabled={busy} style={primaryBtnStyle(busy)}>
            {busy ? "Creating Vault…" : "Create Encrypted Vault"}
          </button>
        </div>
        {error && (
          <div style={{ marginTop: 8, fontSize: 11.5, color: "#b44332", fontWeight: 600 }}>
            {error}
          </div>
        )}
      </form>
    );
  }

  // Recovery mode (Vault v2 only)
  if (mode === "recover") {
    const handleRecover = async (e) => {
      e.preventDefault();
      setError("");
      if (!recoveryInput.trim()) {
        setError("Enter your QALB recovery key.");
        return;
      }
      if (passphrase.length < 8) {
        setError("New passphrase must be at least 8 characters.");
        return;
      }
      if (passphrase !== confirmPassphrase) {
        setError("New passphrases do not match.");
        return;
      }
      setBusy(true);
      try {
        const res = await recoverVaultWithRecoveryKey(uid, recoveryInput, passphrase, { rememberDevice });
        setUnlocked(true);
        setRecoveryInput("");
        setPassphrase("");
        setConfirmPassphrase("");
        setMode("unlock");
        setIssuedRecoveryKey(res.recoveryKey);
      } catch (err) {
        setError(err.message || "Could not recover vault.");
      } finally {
        setBusy(false);
      }
    };

    return (
      <form
        onSubmit={handleRecover}
        style={{
          margin: "0 20px 14px",
          padding: "14px 16px",
          borderRadius: 16,
          background: "#fdf8ec",
          border: "1px solid #eed9a8",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#7a5b14" }}>
            🔑 Recover Sanctuary Vault
          </span>
          <button
            type="button"
            onClick={() => {
              setError("");
              setMode("unlock");
            }}
            style={linkBtnStyle}
          >
            Back to unlock
          </button>
        </div>
        <p style={{ margin: "0 0 10px", fontSize: 11.5, lineHeight: 1.5, color: "#7a5b14" }}>
          Enter your saved recovery key and choose a new Sanctuary Passphrase. All existing
          encrypted entries will remain intact.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input
            type="text"
            value={recoveryInput}
            onChange={(e) => setRecoveryInput(e.target.value)}
            placeholder="QALB-XXXXX-XXXXX-XXXXX-XXXXX"
            style={{ ...inputStyle, fontFamily: "ui-monospace, monospace" }}
          />
          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="New sanctuary passphrase (min 8 chars)…"
            autoComplete="new-password"
            style={inputStyle}
          />
          <input
            type="password"
            value={confirmPassphrase}
            onChange={(e) => setConfirmPassphrase(e.target.value)}
            placeholder="Confirm new passphrase…"
            autoComplete="new-password"
            style={inputStyle}
          />
          <button type="submit" disabled={busy} style={primaryBtnStyle(busy)}>
            {busy ? "Recovering…" : "Recover & Set New Passphrase"}
          </button>
        </div>
        {error && (
          <div style={{ marginTop: 8, fontSize: 11.5, color: "#b44332", fontWeight: 600 }}>
            {error}
          </div>
        )}
      </form>
    );
  }

  // Standard Unlock mode
  const handleUnlock = async (e) => {
    e.preventDefault();
    setError("");
    if (!passphrase) {
      setError("Please enter your Sanctuary Passphrase.");
      return;
    }
    setBusy(true);
    try {
      const ok = await unlockVaultWithPassphrase(uid, passphrase, { rememberDevice });
      if (!ok) {
        setError("Incorrect passphrase. Please try again.");
        setBusy(false);
        return;
      }
      setUnlocked(true);
      setPassphrase("");
      onUnlocked?.();
    } catch (err) {
      setError(err.message || "Could not unlock entries.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleUnlock}
      style={{
        margin: "0 20px 14px",
        padding: "14px 16px",
        borderRadius: 16,
        background: "#fdf8ec",
        border: "1px solid #eed9a8",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#7a5b14" }}>
          🔒 Unlock your Sanctuary Vault
        </span>
        {vaultVersion === 2 && (
          <button
            type="button"
            onClick={() => {
              setError("");
              setPassphrase("");
              setMode("recover");
            }}
            style={linkBtnStyle}
          >
            Forgot passphrase?
          </button>
        )}
      </div>
      <p style={{ margin: "0 0 10px", fontSize: 11.5, lineHeight: 1.5, color: "#7a5b14" }}>
        Enter your Sanctuary Passphrase to unlock encrypted journaling and view saved entries for
        this browser session.
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="password"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Sanctuary passphrase…"
          style={{ ...inputStyle, flex: 1, minWidth: 0 }}
        />
        <button type="submit" disabled={busy} style={primaryBtnStyle(busy)}>
          {busy ? "…" : "Unlock"}
        </button>
      </div>
      <label style={{ ...rememberLabelStyle, marginTop: 8, color: "#7a5b14" }}>
        <input
          type="checkbox"
          checked={rememberDevice}
          onChange={(e) => setRememberDevice(e.target.checked)}
          style={{ accentColor: "#167754" }}
        />
        <span>Remember on this device for 30 days</span>
      </label>
      {error && (
        <div style={{ marginTop: 8, fontSize: 11.5, color: "#b44332", fontWeight: 600 }}>
          {error}
        </div>
      )}
    </form>
  );
}

const inputStyle = {
  padding: "8px 12px",
  borderRadius: 10,
  border: "1px solid #d5e0d5",
  background: "#ffffff",
  color: "#1d3129",
  fontSize: 12.5,
  outline: "none",
};

const primaryBtnStyle = (busy) => ({
  padding: "8px 14px",
  borderRadius: 10,
  border: "none",
  background: "#167754",
  color: "#ffffff",
  fontSize: 12,
  fontWeight: 700,
  cursor: busy ? "default" : "pointer",
});

const linkBtnStyle = {
  background: "none",
  border: "none",
  padding: 0,
  fontSize: 11,
  fontWeight: 600,
  color: "#7a5b14",
  textDecoration: "underline",
  cursor: "pointer",
};

const rememberLabelStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 11.5,
  color: "#3b594b",
  cursor: "pointer",
  userSelect: "none",
};
