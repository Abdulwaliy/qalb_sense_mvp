import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  hasVaultConfigured,
  isVaultUnlocked,
  lockVault,
  unlockVaultWithPassphrase,
} from "../utils/crypto.js";

export default function SanctuaryLock({ user, onUnlocked, onLocked }) {
  const uid = user?.uid;
  const [configured, setConfigured] = useState(false);
  const [unlocked, setUnlocked] = useState(() => isVaultUnlocked(uid));
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!uid) return;
    setUnlocked(isVaultUnlocked(uid));
    setChecking(true);
    hasVaultConfigured(uid)
      .then((has) => setConfigured(has))
      .finally(() => setChecking(false));
  }, [uid]);

  if (!uid || checking) return null;

  // Automatically unlocked on login/signup: show calm, accurate status pill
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

  // Only shown if user has encrypted entries and opened a fresh browser session without re-logging in
  if (!configured) {
    return null;
  }

  const handleUnlock = async (e) => {
    e.preventDefault();
    setError("");
    if (!password) {
      setError("Please enter your account password.");
      return;
    }
    setBusy(true);
    try {
      const ok = await unlockVaultWithPassphrase(uid, password);
      if (!ok) {
        setError("Incorrect password. Please try again.");
        setBusy(false);
        return;
      }
      setUnlocked(true);
      setPassword("");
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
      <div style={{ fontSize: 12, fontWeight: 700, color: "#7a5b14", marginBottom: 4 }}>
        🔒 Unlock your encrypted entries
      </div>
      <p style={{ margin: "0 0 10px", fontSize: 11.5, lineHeight: 1.5, color: "#7a5b14" }}>
        Enter your account password once to decrypt your journals and reflections for this session.
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Account password…"
          style={{
            flex: 1,
            minWidth: 0,
            padding: "8px 12px",
            borderRadius: 10,
            border: "1px solid #d5e0d5",
            background: "#ffffff",
            color: "#1d3129",
            fontSize: 12.5,
            outline: "none",
          }}
        />
        <button
          type="submit"
          disabled={busy}
          style={{
            padding: "8px 14px",
            borderRadius: 10,
            border: "none",
            background: "#167754",
            color: "#ffffff",
            fontSize: 12,
            fontWeight: 700,
            cursor: busy ? "default" : "pointer",
          }}
        >
          {busy ? "…" : "Unlock"}
        </button>
      </div>
      {error && (
        <div style={{ marginTop: 8, fontSize: 11.5, color: "#a93226", fontWeight: 600 }}>
          {error}
        </div>
      )}
    </form>
  );
}
