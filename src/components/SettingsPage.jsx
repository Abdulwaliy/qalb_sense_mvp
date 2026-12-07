import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { logout, requestPasswordReset } from "../services/authService.js";
import { getAiConsentStatus, setAiConsent } from "../services/consentService.js";
import { deleteMyAccount, exportMySanctuary, updateDisplayName } from "../services/accountService.js";
import { clearUserAskHistory } from "../services/askHistoryService.js";
import { getVaultStatus, isVaultLockedError, lockVault } from "../utils/crypto.js";
import { getLandingUrl } from "../utils/domain.js";
import { COUNTRY_OPTIONS, getHelplinesForCountry } from "../utils/crisisHelplines.js";
import { getUserPreferences, saveUserPreferences } from "../utils/preferences.js";
import { AppTopBar } from "./BrandLogo.jsx";
import BottomNav from "./BottomNav.jsx";
import SanctuaryLock from "./SanctuaryLock.jsx";

export default function SettingsPage({ user }) {
  const uid = user?.uid;
  const navigate = useNavigate();
  const donateUrl = String(import.meta.env.VITE_DONATE_URL || "").trim();
  const isNativeApp = Boolean(typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.());

  const initialPrefs = getUserPreferences(uid);
  const [displayName, setDisplayName] = useState(
    initialPrefs.displayName || user?.displayName || ""
  );
  const [arabicSize, setArabicSize] = useState(initialPrefs.arabicSize || "md");
  const [countryCode, setCountryCode] = useState(initialPrefs.countryCode || "OTHER");
  const [savingName, setSavingName] = useState(false);

  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [vaultVersion, setVaultVersion] = useState(0);

  const [consent, setConsent] = useState({
    loadState: "loading", // "loading" | "loaded" | "error"
    granted: false,
    error: "",
  });
  const [savingConsent, setSavingConsent] = useState(false);

  const [busyAction, setBusyAction] = useState("");
  const [toast, setToast] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const showToast = (msg, type = "emerald") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const refreshVault = () => {
    if (!uid) return;
    getVaultStatus(uid).then((s) => {
      setVaultUnlocked(s.unlocked);
      setVaultVersion(s.version);
    });
  };

  const loadConsent = () => {
    setConsent((prev) => ({ ...prev, loadState: "loading", error: "" }));
    getAiConsentStatus()
      .then((res) => {
        setConsent({ loadState: "loaded", granted: Boolean(res.granted), error: "" });
      })
      .catch((err) => {
        setConsent({
          loadState: "error",
          granted: false,
          error: err?.message || "Could not check AI consent status right now.",
        });
      });
  };

  useEffect(() => {
    if (!uid) return;
    refreshVault();
    loadConsent();
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveName = async (e) => {
    e.preventDefault();
    setSavingName(true);
    try {
      const clean = await updateDisplayName(displayName);
      saveUserPreferences(uid, { displayName: clean });
      setDisplayName(clean);
      showToast("Greeting name saved ✓");
    } catch {
      saveUserPreferences(uid, { displayName });
      showToast("Saved locally ✓");
    } finally {
      setSavingName(false);
    }
  };

  const handleArabicSizeChange = (size) => {
    setArabicSize(size);
    saveUserPreferences(uid, { arabicSize: size });
    showToast("Arabic reading size updated ✓");
  };

  const handleResetPassword = async () => {
    if (!user?.email) return;
    setBusyAction("reset");
    try {
      await requestPasswordReset(user.email);
      showToast("Password reset link sent to your email ✓");
    } catch {
      showToast("Could not send password reset email", "amber");
    } finally {
      setBusyAction("");
    }
  };

  const handleToggleConsent = async (nextGranted) => {
    setSavingConsent(true);
    try {
      const res = await setAiConsent(nextGranted);
      try {
        const key = `qalbsense_ai_consent_v1_${uid || "guest"}`;
        if (nextGranted) localStorage.setItem(key, "accepted");
        else localStorage.removeItem(key);
      } catch { /* ignore */ }
      setConsent({ loadState: "loaded", granted: Boolean(res.granted), error: "" });
      showToast(res.granted ? "AI reflection enabled ✓" : "AI reflection paused ✓");
    } catch (err) {
      setConsent((prev) => ({
        ...prev,
        error: err?.message || "Could not update AI preference.",
      }));
    } finally {
      setSavingConsent(false);
    }
  };

  const handleExport = async () => {
    setBusyAction("export");
    try {
      const counts = await exportMySanctuary(uid);
      showToast(`Exported ${counts.journals + counts.reflections + counts.moods + counts.askHistory} records ✓`);
    } catch (err) {
      showToast(
        isVaultLockedError(err)
          ? "🔒 Unlock your Sanctuary Vault first to export"
          : "Could not export sanctuary data",
        "amber"
      );
    } finally {
      setBusyAction("");
    }
  };

  const handleClearAskHistory = async () => {
    if (!window.confirm("Delete all saved Ask QalbSense questions from your account? This cannot be undone.")) {
      return;
    }
    setBusyAction("clearAsk");
    try {
      await clearUserAskHistory(uid);
      showToast("Ask QalbSense history cleared ✓");
    } catch {
      showToast("Could not clear Ask QalbSense history", "amber");
    } finally {
      setBusyAction("");
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Please type DELETE to confirm permanent account removal.');
      return;
    }
    setDeleteError("");
    setBusyAction("deleteAccount");
    try {
      await deleteMyAccount();
      setDeleteModalOpen(false);
      navigate("/login", { replace: true });
    } catch (err) {
      setDeleteError(err?.message || "Unable to delete account right now.");
    } finally {
      setBusyAction("");
    }
  };

  const previewScale = arabicSize === "sm" ? 19 : arabicSize === "lg" ? 26 : 22;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7f0",
        color: "#1d3129",
        fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
      }}
    >
      <div style={{ maxWidth: 480, margin: "0 auto", paddingBottom: 100 }}>
        <AppTopBar landingUrl={getLandingUrl()} user={user} logout={logout} />

        {/* Header */}
        <header style={{ padding: "22px 20px 14px" }}>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#167754",
            }}
          >
            Profile &amp; Settings
          </span>
          <h1
            style={{
              margin: "4px 0 4px",
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: "-0.03em",
              color: "#071b12",
            }}
          >
            Your Sanctuary
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "#586b61" }}>
            Personalize your greeting, privacy preferences, and account data.
          </p>
        </header>

        {/* 1. PROFILE & ACCOUNT */}
        <SettingsCard title="Account & Profile">
          <form onSubmit={handleSaveName} style={{ marginBottom: 14 }}>
            <label
              htmlFor="settings-display-name"
              style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#3d5649", marginBottom: 6 }}
            >
              Preferred greeting name
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id="settings-display-name"
                type="text"
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Abdulwaliy, Aisha…"
                style={inputStyle}
              />
              <button type="submit" disabled={savingName} style={primaryBtnStyle}>
                {savingName ? "Saving…" : "Save"}
              </button>
            </div>
          </form>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              paddingTop: 12,
              borderTop: "1px solid #eef3ec",
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "#1d3129" }}>{user?.email}</div>
              <div style={{ fontSize: 11, color: "#167754", fontWeight: 600 }}>
                ✓ Verified account
              </div>
            </div>
            <button
              type="button"
              disabled={busyAction === "reset"}
              onClick={handleResetPassword}
              style={secondaryBtnStyle}
            >
              {busyAction === "reset" ? "Sending…" : "Reset Password"}
            </button>
          </div>
        </SettingsCard>

        {/* 2. SANCTUARY VAULT & PRIVACY */}
        <SettingsCard title="Vault & AI Privacy">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              paddingBottom: 12,
              borderBottom: "1px solid #eef3ec",
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#1d3129" }}>
                Sanctuary Vault {vaultVersion === 2 ? "(v2)" : ""}
              </div>
              <div style={{ fontSize: 11.5, color: vaultUnlocked ? "#167754" : "#8a5a00", fontWeight: 600 }}>
                {vaultUnlocked ? "🔒 Unlocked (remembered for 30 days)" : "🔒 Locked"}
              </div>
            </div>
            {vaultUnlocked && (
              <button
                type="button"
                onClick={() => {
                  lockVault(uid);
                  setVaultUnlocked(false);
                  showToast("Vault locked ✓");
                }}
                style={secondaryBtnStyle}
              >
                Lock Now
              </button>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "12px 0",
              borderBottom: "1px solid #eef3ec",
              flexWrap: "wrap",
            }}
          >
            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#1d3129" }}>
                Optional AI Reflection
              </div>
              <div style={{ fontSize: 11.5, color: "#586b61", lineHeight: 1.45 }}>
                {consent.loadState === "loading"
                  ? "Checking status…"
                  : consent.loadState === "error"
                  ? "Status unavailable — tap Retry."
                  : consent.granted
                  ? "Enabled for Reflect, Ask QalbSense & Weekly Mirror."
                  : "Paused — Save-only encrypted journaling stays active."}
              </div>
            </div>
            {consent.loadState === "error" ? (
              <button type="button" onClick={loadConsent} style={secondaryBtnStyle}>
                Retry
              </button>
            ) : consent.loadState === "loaded" ? (
              <button
                type="button"
                disabled={savingConsent}
                onClick={() => handleToggleConsent(!consent.granted)}
                style={consent.granted ? dangerOutlineBtnStyle : primaryBtnStyle}
              >
                {savingConsent ? "…" : consent.granted ? "Withdraw" : "Enable"}
              </button>
            ) : null}
          </div>

          <div style={{ paddingTop: 10 }}>
            <Link
              to="/privacy"
              style={{ fontSize: 12.5, fontWeight: 600, color: "#167754", textDecoration: "none" }}
            >
              Read Privacy &amp; AI Transparency Policy →
            </Link>
          </div>
        </SettingsCard>

        {/* 3. DISPLAY & READING */}
        <SettingsCard title="Reading & Display">
          <div style={{ fontSize: 12, fontWeight: 600, color: "#3d5649", marginBottom: 8 }}>
            Arabic Qur’ān &amp; Hadith text size
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            {[
              { id: "sm", label: "Compact" },
              { id: "md", label: "Standard" },
              { id: "lg", label: "Large" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleArabicSizeChange(opt.id)}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: arabicSize === opt.id ? "1.5px solid #167754" : "1px solid #d5e0d5",
                  background: arabicSize === opt.id ? "#eef6f0" : "#ffffff",
                  color: arabicSize === opt.id ? "#167754" : "#42594e",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div
            dir="rtl"
            lang="ar"
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              background: "#fafcf9",
              border: "1px solid #e7ede2",
              fontFamily: "'Amiri', serif",
              fontSize: previewScale,
              textAlign: "center",
              color: "#071b12",
              lineHeight: 1.75,
            }}
          >
            إِلَّا مَنْ أَتَى اللَّهَ بِقَلْبٍ سَلِيمٍ
          </div>
        </SettingsCard>

        {/* 4. DATA & ACCOUNT CONTROLS */}
        <SettingsCard title="Your Data & Account">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              type="button"
              disabled={busyAction === "export"}
              onClick={handleExport}
              style={{ ...secondaryBtnStyle, width: "100%", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px" }}
            >
              <span>Export My Sanctuary (JSON)</span>
              <span style={{ color: "#167754" }}>{busyAction === "export" ? "Exporting…" : "↓"}</span>
            </button>

            <button
              type="button"
              disabled={busyAction === "clearAsk"}
              onClick={handleClearAskHistory}
              style={{ ...secondaryBtnStyle, width: "100%", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px" }}
            >
              <span>Clear Ask QalbSense History</span>
              <span style={{ color: "#718276" }}>{busyAction === "clearAsk" ? "Clearing…" : "✕"}</span>
            </button>

            <button
              type="button"
              onClick={logout}
              style={{ ...secondaryBtnStyle, width: "100%", padding: "10px 14px", fontWeight: 700 }}
            >
              Sign Out
            </button>

            <div style={{ paddingTop: 8, borderTop: "1px solid #f0e4e2" }}>
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmText("");
                  setDeleteError("");
                  setDeleteModalOpen(true);
                }}
                style={{ ...dangerOutlineBtnStyle, width: "100%", padding: "10px 14px" }}
              >
                Delete Account &amp; All Data
              </button>
            </div>
          </div>
        </SettingsCard>

        {/* 5. SUPPORT QALBSENSE */}
        {!isNativeApp && (
          <SettingsCard title="Support QalbSense">
            <p style={{ margin: "0 0 12px", fontSize: 12.5, lineHeight: 1.6, color: "#4a6357" }}>
              If QalbSense has brought calm and benefit to your heart, you can optionally support
              its ongoing care and development.
            </p>
            {donateUrl ? (
              <a
                href={donateUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  ...primaryBtnStyle,
                  display: "block",
                  textAlign: "center",
                  textDecoration: "none",
                  padding: "10px 16px",
                }}
              >
                Support QalbSense →
              </a>
            ) : (
              <button
                type="button"
                onClick={() =>
                  showToast("Our support link is opening soon — JazākAllāhu khayran 🤲")
                }
                style={{
                  ...primaryBtnStyle,
                  width: "100%",
                  padding: "10px 16px",
                }}
              >
                Support QalbSense
              </button>
            )}
          </SettingsCard>
        )}

        {/* 6. SUPPORT & CRISIS RESOURCES */}
        <SettingsCard title="Support & Crisis Helplines">
          <p style={{ margin: "0 0 10px", fontSize: 12.5, lineHeight: 1.55, color: "#4a6357" }}>
            QalbSense is a spiritual reflection companion, not emergency or clinical care. Choose
            your country so local confidential helplines appear when needed:
          </p>
          <div style={{ marginBottom: 12 }}>
            <label
              htmlFor="settings-country"
              style={{ display: "block", fontSize: 11.5, fontWeight: 600, color: "#3d5649", marginBottom: 5 }}
            >
              Country / Region (auto-detected from device timezone)
            </label>
            <select
              id="settings-country"
              value={countryCode}
              onChange={(e) => {
                const next = e.target.value;
                setCountryCode(next);
                saveUserPreferences(uid, { countryCode: next });
                showToast("Crisis helplines updated for your region ✓");
              }}
              style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }}
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7, color: "#2c463a" }}>
            {getHelplinesForCountry(countryCode).lines.map((line) => (
              <li key={line.label}>
                <strong>{line.label}:</strong> {line.value}
              </li>
            ))}
            <li>
              <strong>Worldwide Directory:</strong> https://findahelpline.com
            </li>
          </ul>
        </SettingsCard>

        <div style={{ marginTop: 14 }}>
          <SanctuaryLock
            user={user}
            onUnlocked={refreshVault}
            onLocked={() => setVaultUnlocked(false)}
          />
        </div>
      </div>

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm permanent account deletion"
            onClick={() => setDeleteModalOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10000,
              background: "rgba(13, 30, 22, 0.56)",
              backdropFilter: "blur(6px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: 400,
                background: "#ffffff",
                borderRadius: 20,
                border: "1px solid #efc5be",
                padding: "22px",
                boxShadow: "0 20px 56px rgba(7, 27, 18, 0.24)",
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              <h3 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#9c281c" }}>
                Delete Account Permanently?
              </h3>
              <p style={{ margin: "0 0 12px", fontSize: 13, lineHeight: 1.55, color: "#42594e" }}>
                This permanently deletes your login account and all saved journals, moods,
                reflections, weekly mirrors, and Ask QalbSense history. This action cannot be
                undone.
              </p>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#1d3129", marginBottom: 6 }}>
                Type <strong>DELETE</strong> to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }}
              />
              {deleteError && (
                <div style={{ marginBottom: 10, fontSize: 12, color: "#b43225", fontWeight: 600 }}>
                  {deleteError}
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  style={{ ...secondaryBtnStyle, flex: 1, padding: "10px 12px" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyAction === "deleteAccount"}
                  onClick={handleConfirmDeleteAccount}
                  style={{
                    flex: 1.3,
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "none",
                    background: "#b43225",
                    color: "#ffffff",
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: busyAction === "deleteAccount" ? "default" : "pointer",
                  }}
                >
                  {busyAction === "deleteAccount" ? "Deleting…" : "Delete Permanently"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            top: 20,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            padding: "10px 18px",
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 600,
            background: toast.type === "amber" ? "#fdf8ec" : "#1d3129",
            border: `1px solid ${toast.type === "amber" ? "#c9aa5b" : "#167754"}`,
            color: toast.type === "amber" ? "#7a5b14" : "#ffffff",
            boxShadow: "0 8px 28px rgba(0,0,0,0.14)",
          }}
        >
          {toast.msg}
        </div>
      )}

      <BottomNav />
    </div>
  );
}

function SettingsCard({ title, children }) {
  return (
    <section
      style={{
        margin: "0 20px 14px",
        padding: "16px 18px",
        borderRadius: 18,
        background: "#ffffff",
        border: "1px solid #e2e9df",
        boxShadow: "0 2px 12px rgba(29, 49, 41, 0.03)",
      }}
    >
      <h2
        style={{
          margin: "0 0 12px",
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "#167754",
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

const inputStyle = {
  flex: 1,
  minWidth: 0,
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px solid #d5e0d5",
  background: "#fafcf9",
  color: "#1d3129",
  fontSize: 13,
  outline: "none",
};

const primaryBtnStyle = {
  padding: "8px 14px",
  borderRadius: 10,
  border: "none",
  background: "#167754",
  color: "#ffffff",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const secondaryBtnStyle = {
  padding: "7px 12px",
  borderRadius: 10,
  border: "1px solid #d5e0d5",
  background: "#ffffff",
  color: "#2c463a",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const dangerOutlineBtnStyle = {
  padding: "7px 12px",
  borderRadius: 10,
  border: "1px solid #e2b8b2",
  background: "#ffffff",
  color: "#b43225",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
};
