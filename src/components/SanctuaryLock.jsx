import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
  const [dismissed, setDismissed] = useState(false);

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
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!uid || checking) return null;

  // 1. One-time Recovery Key modal overlay (shown right after vault setup or recovery)
  if (issuedRecoveryKey) {
    return createPortal(
      <div role="dialog" aria-modal="true" aria-label="Save your recovery key" style={overlayBackdropStyle}>
        <div style={overlayCardStyle}>
          <div style={{ fontSize: 15, fontWeight: 700, color: "#123825", marginBottom: 6 }}>
            🔑 Save Your One-Time Recovery Key
          </div>
          <p style={{ margin: "0 0 12px", fontSize: 13, lineHeight: 1.6, color: "#355344" }}>
            Your Sanctuary Passphrase is separate from your login password. Save this recovery key
            in a safe place (like a password manager) — if you ever forget your passphrase, this
            key restores access to all your encrypted entries.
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
              marginBottom: 14,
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
                  // ignore clipboard failure
                }
              }}
              style={{
                flex: 1,
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid #167754",
                background: "#ffffff",
                color: "#167754",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {copied ? "Copied ✓" : "Copy Key"}
            </button>
            <button
              type="button"
              onClick={() => {
                setIssuedRecoveryKey("");
                setDismissed(false);
                onUnlocked?.();
              }}
              style={{
                flex: 1.4,
                padding: "10px 14px",
                borderRadius: 12,
                border: "none",
                background: "#167754",
                color: "#ffffff",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              I’ve saved it — Continue
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // 2. Unlocked: quiet status pill at the base of the page (no overlay for 30 days)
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
        <span>🔒 Vault encrypted</span>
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
              setDismissed(false);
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

  // 3. If user temporarily dismissed the overlay, show a compact reopen bar at the base of the page
  if (dismissed) {
    return (
      <div
        style={{
          margin: "0 20px 12px",
          padding: "8px 14px",
          borderRadius: 12,
          background: "#fdf8ec",
          border: "1px solid #eed9a8",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          fontSize: 11.5,
          color: "#7a5b14",
          fontWeight: 600,
        }}
      >
        <span>🔒 Sanctuary Vault locked</span>
        <button
          type="button"
          onClick={() => setDismissed(false)}
          style={{
            border: "none",
            background: "#167754",
            color: "#ffffff",
            borderRadius: 999,
            padding: "4px 12px",
            fontSize: 11,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {configured ? "Unlock Vault" : "Set Up Vault"}
        </button>
      </div>
    );
  }

  // 4. First-time Setup overlay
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

    return createPortal(
      <div role="dialog" aria-modal="true" aria-label="Set up Sanctuary Vault" style={overlayBackdropStyle}>
        <form onSubmit={handleSetup} style={overlayCardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={badgeStyle}>Sanctuary Vault</span>
            <button type="button" aria-label="Dismiss for now" onClick={() => setDismissed(true)} style={closeBtnStyle}>
              ✕
            </button>
          </div>
          <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, color: "#0d2419" }}>
            Set Up Your Vault Passphrase
          </h3>
          <p style={{ margin: "0 0 14px", fontSize: 13, lineHeight: 1.55, color: "#42594e" }}>
            Create a private passphrase (separate from your login password) to encrypt your
            journals and reflections on this device. You’ll only enter it once every 30 days.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="New sanctuary passphrase (min 8 characters)…"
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
            {error && <div style={errorStyle}>{error}</div>}
            <button type="submit" disabled={busy} style={primaryBtnStyle(busy)}>
              {busy ? "Creating Vault…" : "Create Encrypted Vault"}
            </button>
          </div>
        </form>
      </div>,
      document.body
    );
  }

  // 5. Recovery overlay (Vault v2)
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

    return createPortal(
      <div role="dialog" aria-modal="true" aria-label="Recover Sanctuary Vault" style={overlayBackdropStyle}>
        <form onSubmit={handleRecover} style={overlayCardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <button
              type="button"
              onClick={() => {
                setError("");
                setMode("unlock");
              }}
              style={linkBtnStyle}
            >
              ← Back to unlock
            </button>
            <button type="button" aria-label="Dismiss for now" onClick={() => setDismissed(true)} style={closeBtnStyle}>
              ✕
            </button>
          </div>
          <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, color: "#0d2419" }}>
            Recover Sanctuary Vault
          </h3>
          <p style={{ margin: "0 0 14px", fontSize: 13, lineHeight: 1.55, color: "#42594e" }}>
            Enter your saved recovery key and choose a new Sanctuary Passphrase. All existing
            encrypted entries remain intact.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input
              type="text"
              value={recoveryInput}
              onChange={(e) => setRecoveryInput(e.target.value)}
              placeholder="QALB-XXXXX-XXXXX-XXXXX-XXXXX"
              autoFocus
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
            <label style={rememberLabelStyle}>
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                style={{ accentColor: "#167754" }}
              />
              <span>Remember on this device for 30 days</span>
            </label>
            {error && <div style={errorStyle}>{error}</div>}
            <button type="submit" disabled={busy} style={primaryBtnStyle(busy)}>
              {busy ? "Recovering…" : "Recover & Set New Passphrase"}
            </button>
          </div>
        </form>
      </div>,
      document.body
    );
  }

  // 6. Standard Unlock overlay — disappears immediately upon unlock and stays away for 30 days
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
      setDismissed(false);
      setPassphrase("");
      onUnlocked?.();
    } catch (err) {
      setError(err.message || "Could not unlock entries.");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Unlock Sanctuary Vault" style={overlayBackdropStyle}>
      <form onSubmit={handleUnlock} style={overlayCardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span style={badgeStyle}>🔒 Sanctuary Vault</span>
          <button type="button" aria-label="Dismiss for now" onClick={() => setDismissed(true)} style={closeBtnStyle}>
            ✕
          </button>
        </div>
        <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, color: "#0d2419" }}>
          Unlock Your Sanctuary
        </h3>
        <p style={{ margin: "0 0 14px", fontSize: 13, lineHeight: 1.55, color: "#42594e" }}>
          Enter your Sanctuary Passphrase once to decrypt your journals and reflections. With
          30-day remember enabled, you won’t be asked again for a month.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Sanctuary passphrase…"
            autoFocus
            style={inputStyle}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <label style={rememberLabelStyle}>
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                style={{ accentColor: "#167754" }}
              />
              <span>Remember for 30 days</span>
            </label>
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
          {error && <div style={errorStyle}>{error}</div>}
          <button type="submit" disabled={busy} style={primaryBtnStyle(busy)}>
            {busy ? "Unlocking…" : "Unlock Sanctuary"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}

const overlayBackdropStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 10000,
  background: "rgba(13, 30, 22, 0.52)",
  backdropFilter: "blur(6px)",
  WebkitBackdropFilter: "blur(6px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const overlayCardStyle = {
  width: "100%",
  maxWidth: 400,
  background: "#ffffff",
  border: "1px solid #dce6dc",
  borderRadius: 20,
  padding: "22px 22px 20px",
  boxShadow: "0 20px 56px rgba(7, 27, 18, 0.22)",
  fontFamily: "'DM Sans', sans-serif",
  color: "#1d3129",
};

const badgeStyle = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "#167754",
  background: "#edf6f0",
  border: "1px solid #cfe6d8",
  borderRadius: 999,
  padding: "3px 10px",
};

const closeBtnStyle = {
  width: 30,
  height: 30,
  borderRadius: 999,
  border: "1px solid #dce6dc",
  background: "#f7faf7",
  color: "#3d5247",
  fontSize: 14,
  cursor: "pointer",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 13px",
  borderRadius: 12,
  border: "1px solid #d5e0d5",
  background: "#fafcf9",
  color: "#1d3129",
  fontSize: 13.5,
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

const linkBtnStyle = {
  background: "none",
  border: "none",
  padding: 0,
  fontSize: 11.5,
  fontWeight: 600,
  color: "#167754",
  textDecoration: "underline",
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
  fontSize: 12,
  color: "#b43225",
  fontWeight: 600,
  background: "#fdf2f0",
  border: "1px solid #efc5be",
  borderRadius: 10,
  padding: "7px 10px",
};
