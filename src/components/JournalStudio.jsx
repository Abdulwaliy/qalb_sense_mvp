import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { addJournal } from "../services/journalService.js";
import { logMood, updateMoodNote } from "../services/moodService.js";
import { saveReflection, toggleReflectionFlag } from "../services/reflectionService.js";
import { generateReflection } from "../services/aiService.js";
import { setAiConsent } from "../services/consentService.js";
import { logout } from "../services/authService.js";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getLandingUrl } from "../utils/domain.js";
import StructuredReflection from "./StructuredReflection.jsx";
import BottomNav from "./BottomNav.jsx";
import SanctuaryLock from "./SanctuaryLock.jsx";
import { isVaultLockedError, isVaultUnlocked } from "../utils/crypto.js";
import { AppTopBar } from "./BrandLogo.jsx";
import {
  MOOD_OPTIONS,
  CORE_MOOD_STATES,
  INTENSITY_OPTIONS,
  JOURNAL_PROMPTS,
} from "../constants/moods.js";

/* ─────────────────────────────────────────
   NAV & FEATURE ICONS
───────────────────────────────────────── */
const NavHome = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M3 9.2 10 3.2l7 6v7.1a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 16.3V9.2Z"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" strokeLinejoin="round" />
    <path d="M8 17.8v-4.2a2 2 0 0 1 4 0v4.2"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" strokeLinecap="round" />
  </svg>
);
const NavJournal = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M3.2 4.8A1.8 1.8 0 0 1 5 3h3.6c.8 0 1.4.6 1.4 1.4v12.2c-.5-.5-1.2-.8-2-.8H5a1.8 1.8 0 0 1-1.8-1.8V4.8Z"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M16.8 4.8A1.8 1.8 0 0 0 15 3h-3.6c-.8 0-1.4.6-1.4 1.4v12.2c.5-.5 1.2-.8 2-.8H15a1.8 1.8 0 0 0 1.8-1.8V4.8Z"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);
const NavHistory = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <circle cx="10" cy="10" r="6.8"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" />
    <path d="M10 6.2v4l2.6 1.6"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const NavReflect = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M10 2.5 11.7 8.3 17.5 10l-5.8 1.7L10 17.5l-1.7-5.8L2.5 10l5.8-1.7L10 2.5Z"
      fill={a ? "rgba(22, 119, 84, 0.16)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="15.4" cy="4.6" r="1" fill={a ? "#167754" : "#6b7d72"} />
  </svg>
);
const NavDigest = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <rect x="3.2" y="4.2" width="13.6" height="12.6" rx="2.5"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" />
    <path d="M6.8 2.8v2.6M13.2 2.8v2.6M6.2 9.2h7.6M6.2 12.6h4.8"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);
const NavQA = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M4 5.2A2.2 2.2 0 0 1 6.2 3h7.6A2.2 2.2 0 0 1 16 5.2v6.6a2.2 2.2 0 0 1-2.2 2.2H8.4L4.8 17v-3H6.2A2.2 2.2 0 0 1 4 11.8V5.2Z"
      fill={a ? "rgba(22, 119, 84, 0.15)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M8.5 7.2a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.7.6-.7 1.1M10 11.6h.01"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);
const IconBook = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M2 3.5A1.5 1.5 0 0 1 3.5 2H7v11H3.5A1.5 1.5 0 0 1 2 11.5v-8ZM14 3.5A1.5 1.5 0 0 0 12.5 2H9v11h3.5a1.5 1.5 0 0 0 1.5-1.5v-8Z"
      stroke="#167754" strokeWidth="1.2" strokeLinejoin="round"/>
  </svg>
);
const IconSparkle = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
    <path d="M7.5 1L9 5.5L13.5 7L9 8.5L7.5 13L6 8.5L1.5 7L6 5.5L7.5 1Z"
      stroke="#ffffff" strokeWidth="1.1" strokeLinejoin="round" fill="rgba(255,255,255,0.2)"/>
  </svg>
);

const IconMic = ({ active }) => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="5.5" y="1.8" width="5" height="8" rx="2.5" stroke="currentColor" strokeWidth="1.3" fill={active ? "currentColor" : "none"} />
    <path d="M3.2 7.8a4.8 4.8 0 0 0 9.6 0M8 12.6v2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);
const IconThumbUp = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M5.5 7.2V13H3.2a1 1 0 0 1-1-1V8.2a1 1 0 0 1 1-1h2.3Zm0 0 2-4.2a1.3 1.3 0 0 1 2.4.6V6h2.6a1.3 1.3 0 0 1 1.3 1.5l-.7 4.4a1.4 1.4 0 0 1-1.4 1.1H5.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconThumbDown = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M5.5 8.8V3H3.2a1 1 0 0 0-1 1v3.8a1 1 0 0 0 1 1h2.3Zm0 0 2 4.2a1.3 1.3 0 0 0 2.4-.6V10h2.6a1.3 1.3 0 0 0 1.3-1.5l-.7-4.4A1.4 1.4 0 0 0 11.7 3H5.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconCheckSmall = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.2 8.4 6.5 11.7 13 4.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SectionHeader = ({ icon, title, subtitle, action }) => (
  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
      <span style={{ display: "flex", alignItems: "center", opacity: 0.9 }}>{icon}</span>
      <div>
        <h2 style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 16.5, fontWeight: 700, color: "#071b12", margin: 0, letterSpacing: "-0.025em" }}>
          {title}
        </h2>
        {subtitle && <p style={{ fontSize: 11.5, color: "#586b61", margin: "2px 0 0", letterSpacing: "0.02em" }}>{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
);

const SectionCard = ({ children, style = {} }) => (
  <section style={{
    position: "relative", overflow: "hidden", margin: "0 20px 18px", padding: "22px 20px",
    borderRadius: 20, background: "#ffffff", border: "1px solid #e2e9df",
    boxShadow: "0 4px 20px rgba(29, 49, 41, 0.04)", ...style,
  }}>
    <div style={{
      position: "absolute", top: 0, left: "10%", right: "10%", height: 1,
      background: "linear-gradient(90deg, transparent, rgba(22,119,84,0.35), transparent)",
    }} />
    {children}
  </section>
);

export default function JournalStudio({ user }) {
  const location = useLocation();
  const navigate = useNavigate();

  const latestMoodStorageKey = `qalbsense_latest_mood_${user?.uid || "guest"}`;
  const draftStorageKey = `qalbsense_journal_draft_${user?.uid || "guest"}`;

  // Initialize mood + intensity from navigation state or localStorage
  const getInitialMood = () => {
    if (location.state?.selectedMood) {
      return {
        mood: location.state.selectedMood,
        intensity: location.state.selectedIntensity || "Moderate",
      };
    }
    try {
      const saved = localStorage.getItem(latestMoodStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.mood) {
          return { mood: parsed.mood, intensity: parsed.intensity || "Moderate" };
        }
      }
    } catch { /* ignore */ }
    return { mood: "", intensity: "Moderate" };
  };

  const initial = getInitialMood();
  const [selectedMood, setSelectedMood] = useState(initial.mood);
  const [selectedIntensity, setSelectedIntensity] = useState(initial.intensity);
  const [showMoodPicker, setShowMoodPicker] = useState(!initial.mood);

  const [journal, setJournal] = useState(() => {
    try {
      // Remove any legacy persistent localStorage draft for better shared-device privacy
      localStorage.removeItem(draftStorageKey);
      return sessionStorage.getItem(draftStorageKey) || "";
    } catch {
      return "";
    }
  });
  const [reflection, setReflection] = useState("");
  const [reflectionMeta, setReflectionMeta] = useState(null);
  const [reflectionFeedback, setReflectionFeedback] = useState(null);
  const [reflectionModalOpen, setReflectionModalOpen] = useState(false);
  const [closingDua, setClosingDua] = useState("");
  const [duaSaved, setDuaSaved] = useState(false);
  const [scopeNotice, setScopeNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [savingJournal, setSavingJournal] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const createDraftId = () =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? `j_${crypto.randomUUID().replace(/-/g, "")}`
      : `j_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const draftIdRef = useRef(createDraftId());
  const [aiConsentOpen, setAiConsentOpen] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [consentError, setConsentError] = useState("");
  const [toast, setToast] = useState(null);
  const aiConsentKey = `qalbsense_ai_consent_v1_${user?.uid || "guest"}`;

  // Voice Dictation (Web Speech API)
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const speechSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const showToast = (msg, type = "emerald") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    try {
      if (journal) sessionStorage.setItem(draftStorageKey, journal);
      else sessionStorage.removeItem(draftStorageKey);
    } catch { /* ignore */ }
  }, [journal, draftStorageKey]);

  // Track online/offline connectivity so failed saves never surprise the user
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Stop dictation if the user navigates away while the mic is live
  useEffect(() => () => {
    try { recognitionRef.current?.stop(); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!reflectionModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setReflectionModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reflectionModalOpen]);

  // Keep latest mood synced & saved to Firestore when changed inside JournalStudio
  const [lastLoggedMoodId, setLastLoggedMoodId] = useState(null);
  const [pendingMoodForIntensity, setPendingMoodForIntensity] = useState("");

  useEffect(() => {
    if (!pendingMoodForIntensity) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPendingMoodForIntensity("");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingMoodForIntensity]);

  const handleSelectMoodPill = (moodLabel) => {
    setPendingMoodForIntensity(moodLabel);
  };

  const handleSelectIntensity = async (intensityLabel) => {
    const targetMood = pendingMoodForIntensity || selectedMood;
    if (!targetMood) return;
    const isSameMoodUpdate = targetMood === selectedMood && Boolean(lastLoggedMoodId);

    setSelectedMood(targetMood);
    setSelectedIntensity(intensityLabel);
    setPendingMoodForIntensity("");
    setShowMoodPicker(false);

    try {
      localStorage.setItem(
        latestMoodStorageKey,
        JSON.stringify({ mood: targetMood, intensity: intensityLabel, timestamp: Date.now() })
      );
    } catch { /* ignore */ }

    if (user?.uid) {
      try {
        if (isSameMoodUpdate) {
          await updateMoodNote(lastLoggedMoodId, intensityLabel, user.uid);
        } else {
          const id = await logMood(user.uid, targetMood, intensityLabel);
          setLastLoggedMoodId(id);
        }
        showToast(`Saved: ${targetMood} · ${intensityLabel}`);
      } catch (err) {
        console.error(err);
        showToast(
          isVaultLockedError(err)
            ? "🔒 Unlock or set up your Sanctuary Vault above to save moods"
            : "Could not save mood to history",
          "amber"
        );
      }
    }
  };

  const handleToggleVoice = () => {
    if (!speechSupported) {
      showToast("Voice typing requires Chrome, Edge, or Safari", "amber");
      return;
    }
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.continuous = true;
    rec.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript + " ";
        }
      }
      if (transcript.trim()) {
        setJournal((prev) => (prev ? `${prev.trimEnd()} ${transcript.trim()}` : transcript.trim()));
      }
    };
    rec.onerror = () => {
      setIsListening(false);
      showToast("Microphone permission denied or unavailable", "amber");
    };
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const handleSaveJournal = async () => {
    if (!user || !journal.trim()) return;
    if (!isOnline) {
      showToast("You're offline — your draft is safely held in this tab until you reconnect", "amber");
      return;
    }
    if (!isVaultUnlocked(user.uid)) {
      showToast("🔒 Unlock or set up your Sanctuary Vault above before saving", "amber");
      return;
    }
    setSavingJournal(true);
    try {
      await addJournal(user.uid, journal, "", draftIdRef.current);
      draftIdRef.current = createDraftId();
      setJournal("");
      sessionStorage.removeItem(draftStorageKey);
      showToast("Journal saved privately ✓");
    } catch (e) {
      console.error(e);
      showToast(
        isVaultLockedError(e)
          ? "🔒 Unlock or set up your Sanctuary Vault above before saving"
          : "Could not save journal",
        "amber"
      );
    } finally {
      setSavingJournal(false);
    }
  };

  const handleReflection = async (bypassConsent = false) => {
    if (!user) return;
    if (!journal.trim()) {
      showToast("Please write a brief thought first", "amber");
      return;
    }
    if (!isVaultUnlocked(user.uid)) {
      showToast("🔒 Unlock or set up your Sanctuary Vault above before reflecting", "amber");
      return;
    }
    if (!bypassConsent) {
      let consented = false;
      try {
        consented = localStorage.getItem(aiConsentKey) === "accepted";
      } catch {
        consented = false;
      }
      if (!consented) {
        setAiConsentOpen(true);
        return;
      }
    }
    setLoading(true);
    setReflection("");
    setReflectionMeta(null);
    setReflectionFeedback(null);
    setDuaSaved(false);
    setScopeNotice("");

    try {
      const result = await generateReflection({
        mood: selectedMood || "Uncertain",
        intensity: selectedIntensity,
        journal,
        userId: user.uid,
      });

      const isOutOfScope = Boolean(result?.outOfScope);
      const reflectionText = result?.reflection || result?.text || "";

      if (isOutOfScope) {
        setScopeNotice(reflectionText || "Please keep your entry focused on your emotional or spiritual reflection.");
        showToast("Please stay within emotional & spiritual reflection", "amber");
        setLoading(false);
        return;
      }

      if (!reflectionText) {
        throw new Error("Empty reflection received");
      }

      setReflection(reflectionText);
      setReflectionMeta(result);
      setReflectionModalOpen(true);

      try {
        await addJournal(user.uid, journal, reflectionText, draftIdRef.current);
        draftIdRef.current = createDraftId();
        const savedRef = await saveReflection(user.uid, {
          text: reflectionText,
          journalContent: journal,
          mood: selectedMood || "Not specified",
          verifiedAyah: result?.verifiedAyah || null,
          verifiedSunnah: result?.verifiedSunnah || null,
        });
        if (savedRef?.id) {
          setReflectionMeta((prev) => ({ ...(prev || {}), id: savedRef.id }));
        }
        setJournal("");
        sessionStorage.removeItem(draftStorageKey);
        showToast("Reflection received & saved ✦", "emerald");
      } catch (saveErr) {
        console.error("Failed to save reflection:", saveErr);
        showToast(
          isVaultLockedError(saveErr)
            ? "🔒 Reflection shown, but unlock your Sanctuary Vault to save it encrypted"
            : "Reflection ready, but could not save to history",
          "amber"
        );
      }
    } catch (e) {
      console.error(e);
      if (e?.code === "AI_CONSENT_REQUIRED") {
        try { localStorage.removeItem(aiConsentKey); } catch { /* ignore */ }
        setAiConsentOpen(true);
      } else {
        showToast(e?.message || "Could not generate reflection", "amber");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReflectionFeedback = async (value) => {
    setReflectionFeedback(value);
    if (reflectionMeta?.id) {
      try {
        await toggleReflectionFlag(reflectionMeta.id, "helpful", value === "helpful");
      } catch { /* ignore */ }
    }
    showToast(value === "helpful" ? "JazākAllāhu khayran for your feedback" : "Thank you — we'll keep improving");
  };

  const handleSaveDua = async () => {
    if (!user || !closingDua.trim()) return;
    try {
      await addJournal(user.uid, `🤲 Closing Du‘ā’: ${closingDua.trim()}`, "");
      setDuaSaved(true);
      setClosingDua("");
      showToast("Personal Du‘ā’ saved to your journal 🤲");
    } catch (e) {
      console.error(e);
      showToast(
        isVaultLockedError(e)
          ? "🔒 Unlock your Sanctuary Vault above to save your Du‘ā’"
          : "Could not save Du‘ā’",
        "amber"
      );
    }
  };

  const handleNewEntry = () => {
    setReflection("");
    setReflectionMeta(null);
    setReflectionModalOpen(false);
    setReflectionFeedback(null);
    setClosingDua("");
    setDuaSaved(false);
    setJournal("");
    setScopeNotice("");
    navigate("/");
  };

  const wordCount = journal.trim() ? journal.trim().split(/\s+/).length : 0;
  const activeMoodObj = MOOD_OPTIONS.find((m) => m.label === selectedMood);
  const pendingMoodObj = MOOD_OPTIONS.find((m) => m.label === pendingMoodForIntensity);

  return (
    <>
      <style>{JOURNAL_STYLES}</style>
      <div className="qalb-root">
        <div className="qalb-bg-pattern" />
        <div className="qalb-glow" />

        {toast && (
          <div role="status" aria-live="polite" className={`qalb-toast ${toast.type === "amber" ? "qalb-toast-amber" : "qalb-toast-emerald"}`}>
            <span style={{ fontSize: 13 }}>{toast.type === "amber" ? "🌙" : "✦"}</span>
            {toast.msg}
          </div>
        )}

        <div className="qalb-app">
          {/* ── TOP BAR ── */}
          <AppTopBar landingUrl={getLandingUrl()} user={user} logout={logout} />

          {/* ── HEADER ── */}
          <header style={{ padding: "24px 20px 18px", textAlign: "center" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: 14 }}>
              <div style={{ flex: 1, height: 1, background: "linear-gradient(90deg, transparent, rgba(22,119,84,0.28))" }} />
              <svg width="24" height="24" viewBox="0 0 28 28">
                <path d="M14 3C8.5 3 4 7.5 4 13s4.5 10 10 10c-3 0-5-2.5-5-5.5 0-4.5 3-7.5 5-8.5C11.5 8 9 9 7 11 8.5 5.5 11 3 14 3z" fill="#167754" opacity="0.9"/>
                <circle cx="19" cy="6" r="1.5" fill="#a48a49" opacity="0.8"/>
              </svg>
              <div style={{ flex: 1, height: 1, background: "linear-gradient(90deg, rgba(22,119,84,0.28), transparent)" }} />
            </div>
            <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.24em", textTransform: "uppercase", color: "#167754", margin: "0 0 4px" }}>
              Muhāsabah Studio
            </p>
            <h1 style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 28, fontWeight: 800, color: "#071b12", letterSpacing: "-0.035em", margin: "0 0 6px" }}>
              Write & Reflect
            </h1>
            <p style={{ fontSize: 13, color: "#586b61", margin: 0, lineHeight: 1.5 }}>
              Pour your heart out privately, then receive Qur’ānic & Sunnah guidance.
            </p>
          </header>

          {/* ── CURRENT MOOD CONTEXT BAR ── */}
          <div style={{ margin: "0 20px 14px", padding: "12px 16px", borderRadius: 16, background: "#ffffff", border: "1px solid #e2e9df", boxShadow: "0 2px 10px rgba(29,49,41,0.03)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#718276" }}>
                  Heart State:
                </span>
                {activeMoodObj ? (
                  <span style={{
                    display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 11px",
                    borderRadius: 999, background: "#eef6f0", border: "1px solid #bfdeca",
                    color: "#167754", fontSize: 12, fontWeight: 600,
                  }}>
                    <span>{activeMoodObj.emoji}</span>
                    <span>{activeMoodObj.label}</span>
                    {selectedIntensity && (
                      <button
                        type="button"
                        onClick={() => setPendingMoodForIntensity(activeMoodObj.label)}
                        title="Adjust intensity"
                        style={{
                          background: "transparent", border: "none", padding: 0, margin: 0,
                          color: "inherit", opacity: 0.78, fontSize: 11, fontWeight: 600,
                          cursor: "pointer", fontFamily: "inherit",
                        }}
                      >
                        · {selectedIntensity}
                      </button>
                    )}
                  </span>
                ) : (
                  <span style={{ fontSize: 12, color: "#718276", fontStyle: "italic" }}>Not selected yet</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowMoodPicker((s) => !s)}
                style={{
                  background: "transparent", border: "1px solid #d5e0d5", borderRadius: 999,
                  padding: "4px 11px", fontSize: 11, fontWeight: 600, color: "#167754", cursor: "pointer",
                }}
              >
                {showMoodPicker ? "Hide picker" : selectedMood ? "Change mood" : "+ Pick mood"}
              </button>
            </div>

            {showMoodPicker && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #edf2eb" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {CORE_MOOD_STATES.map((core) => {
                    const groupMoods = MOOD_OPTIONS.filter((m) => m.core === core.id);
                    return (
                      <div key={core.id}>
                        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: core.color, marginBottom: 5 }}>
                          {core.emoji} {core.label}
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                          {groupMoods.map((m) => {
                            const active = selectedMood === m.label;
                            return (
                              <button
                                key={m.label}
                                type="button"
                                onClick={() => handleSelectMoodPill(m.label)}
                                style={{
                                  display: "inline-flex", alignItems: "center", gap: 5,
                                  padding: "5px 10px", borderRadius: 999,
                                  background: active ? core.bg : "#f8fbf7",
                                  border: `1px solid ${active ? core.border : "#e2e9df"}`,
                                  color: active ? core.color : "#2f473a",
                                  fontSize: 11.5, fontWeight: active ? 700 : 500, cursor: "pointer",
                                }}
                              >
                                <span>{m.emoji}</span>
                                <span>{m.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ── JOURNAL CARD ── */}
          <SectionCard>
            <SectionHeader
              icon={<IconBook />}
              title="Muhāsabah Journal"
              subtitle={selectedMood ? `Guided reflection for feeling ${selectedMood.toLowerCase()}` : "Speak freely — only Allah & you"}
              action={
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={handleToggleVoice}
                      title={
                        isListening
                          ? "Stop voice typing"
                          : "Dictate with your voice (uses your browser's speech recognition service)"
                      }
                      aria-label={
                        isListening
                          ? "Stop voice dictation"
                          : "Voice dictation (uses browser speech recognition)"
                      }
                      className={isListening ? "qalb-mic-live" : undefined}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: 5,
                        padding: "5px 10px", borderRadius: 999,
                        background: isListening ? "#fdf2f0" : "#f2f7f3",
                        border: `1px solid ${isListening ? "#e07b6b" : "#cfe0d3"}`,
                        color: isListening ? "#b43225" : "#167754",
                        fontSize: 11, fontWeight: 600, cursor: "pointer",
                      }}
                    >
                      <IconMic active={isListening} />
                      <span>{isListening ? "Listening…" : "Speak"}</span>
                    </button>
                  )}
                  <Link
                    to="/history"
                    state={{ initialTab: "journals" }}
                    style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#167754", textDecoration: "none", padding: "4px 2px" }}
                  >
                    History →
                  </Link>
                </div>
              }
            />

            {selectedMood && JOURNAL_PROMPTS[selectedMood] && (
              <div style={{ marginBottom: 12 }}>
                <div className="qalb-prompt-label">
                  Need a starting point? Tap a prompt for feeling {selectedMood.toLowerCase()}
                </div>
                <div className="qalb-prompt-strip">
                  {JOURNAL_PROMPTS[selectedMood].map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      className="qalb-prompt-chip"
                      onClick={() => setJournal((prev) => (prev ? `${prev.trimEnd()}\n\n${prompt} ` : `${prompt} `))}
                    >
                      <span className="qalb-prompt-plus" aria-hidden="true">+</span>
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              className="qalb-textarea"
              placeholder={
                selectedMood
                  ? `What is on your heart while feeling ${selectedMood.toLowerCase()}? (Auto-saved locally as you type…)`
                  : "Pour your heart out here… what is weighing on you, or what are you grateful for?"
              }
              value={journal}
              onChange={(e) => setJournal(e.target.value)}
              aria-label="Journal entry"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && journal.trim() && !loading) handleReflection();
              }}
            />

            {scopeNotice && (
              <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 12, background: "#fdf8ec", border: "1px solid #f0dfb5", color: "#7a5b14", fontSize: 12.5, lineHeight: 1.55 }}>
                🌙 {scopeNotice}
              </div>
            )}

            {!isOnline && (
              <div
                role="status"
                style={{
                  marginTop: 12,
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "#fdf6e8",
                  border: "1px solid #edd9ad",
                  color: "#7a5610",
                  fontSize: 12.5,
                  lineHeight: 1.5,
                }}
              >
                You appear to be offline — your words are safely held in this tab until your
                connection returns.
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, marginBottom: 14 }}>
              <span style={{ fontSize: 11, color: "#718276", display: "inline-flex", alignItems: "center", gap: 6 }}>
                {journal.length > 0 ? (
                  <>
                    <span className="qalb-draft-badge"><IconCheckSmall /> Session draft</span>
                    <span>{wordCount} word{wordCount !== 1 ? "s" : ""}</span>
                  </>
                ) : (
                  "Private to your account · drafts clear when this tab closes"
                )}
              </span>
              {journal.length > 0 && (
                <button
                  type="button"
                  className="qalb-clear-draft"
                  onClick={() => {
                    setJournal("");
                    draftIdRef.current = createDraftId();
                    sessionStorage.removeItem(draftStorageKey);
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button
                className="qalb-btn-secondary"
                onClick={handleSaveJournal}
                disabled={savingJournal || !journal.trim() || !isOnline}
                style={{ flex: 1 }}
              >
                {savingJournal ? "Saving…" : "Save only"}
              </button>
              <button
                className="qalb-btn-primary"
                onClick={() => handleReflection(false)}
                disabled={loading || !journal.trim() || !isOnline}
                title="Reflect (Ctrl/⌘ + Enter)"
                style={{ flex: 2 }}
              >
                {loading ? (
                  <>
                    <div className="qalb-spinner" />
                    <span>Reflecting…</span>
                  </>
                ) : (
                  <>
                    <IconSparkle />
                    <span>Reflect</span>
                  </>
                )}
              </button>
            </div>
            <p
              style={{
                margin: "10px 2px 0",
                fontSize: 11.5,
                lineHeight: 1.5,
                color: "#6b7e73",
              }}
            >
              <strong>Save only</strong> stays private with no AI.{" "}
              <strong>Reflect</strong> uses AI for Qur’ān &amp; Sunnah guidance — avoid sharing full
              names or sensitive personal details.{" "}
              <Link to="/privacy" style={{ color: "#167754", fontWeight: 600, textDecoration: "none" }}>
                Privacy policy
              </Link>
            </p>
          </SectionCard>

          {/* ── REOPEN REFLECTION PILL ── */}
          {reflection && !reflectionModalOpen && (
            <div style={{ margin: "0 20px 18px" }}>
              <button
                type="button"
                onClick={() => setReflectionModalOpen(true)}
                style={{
                  width: "100%", padding: "14px 18px", borderRadius: 16,
                  background: "linear-gradient(135deg, #167754, #0f523a)", color: "#ffffff",
                  border: "none", fontSize: 13.5, fontWeight: 600, cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  boxShadow: "0 6px 20px rgba(22, 119, 84, 0.25)",
                }}
              >
                <span>✦ Open your reflection</span>
                <span style={{ fontSize: 12, opacity: 0.9 }}>View ↗</span>
              </button>
            </div>
          )}

          {/* ── POP-OUT REFLECTION MODAL ── */}
          {reflection && reflectionModalOpen && createPortal(
            <div
              onClick={() => setReflectionModalOpen(false)}
              style={{
                position: "fixed", inset: 0, zIndex: 9999,
                background: "rgba(18, 36, 28, 0.54)", overscrollBehavior: "contain",
                display: "flex", alignItems: "center", justifyContent: "center", padding: "16px",
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: "100%", maxWidth: 500, maxHeight: "88vh", overflowY: "auto",
                  borderRadius: 24, background: "#ffffff", border: "1px solid #d7e3d8",
                  boxShadow: "0 24px 60px rgba(15, 38, 28, 0.28)", padding: "20px 20px 24px",
                  position: "relative",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid #edf2eb" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 10, background: "#eef6f0", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span style={{ color: "#167754", fontSize: 15 }}>✦</span>
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontFamily: "'DM Sans', sans-serif", fontSize: 17, fontWeight: 700, letterSpacing: "-0.025em", color: "#071b12" }}>
                        Your Reflection
                      </h3>
                      <p style={{ margin: 0, fontSize: 11, color: "#586b61" }}>
                        Qur’ān & Sunnah guidance for your heart
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReflectionModalOpen(false)}
                    aria-label="Close reflection"
                    style={{
                      width: 32, height: 32, borderRadius: 999,
                      border: "1px solid #dce6dc", background: "#f7faf7", color: "#3d5247",
                      fontSize: 16, fontWeight: 600, cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    ✕
                  </button>
                </div>

                <StructuredReflection
                  text={reflection}
                  verifiedAyah={reflectionMeta?.verifiedAyah}
                  verifiedSunnah={reflectionMeta?.verifiedSunnah}
                  structuredJson={reflectionMeta?.structuredJson}
                />

                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  flexWrap: "wrap", gap: 10, marginTop: 18, paddingTop: 14, borderTop: "1px solid #edf2eb",
                }}>
                  <span style={{ fontSize: 11.5, color: "#687b6f" }}>Was this reflection helpful?</span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => handleReflectionFeedback("helpful")}
                      style={{
                        padding: "5px 12px", borderRadius: 999, fontSize: 11.5, fontWeight: 600, cursor: "pointer",
                        background: reflectionFeedback === "helpful" ? "#167754" : "#f4f8f3",
                        color: reflectionFeedback === "helpful" ? "#ffffff" : "#1e4b36",
                        border: "1px solid #cfe0d3",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><IconThumbUp /> Helpful</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReflectionFeedback("missed")}
                      style={{
                        padding: "5px 12px", borderRadius: 999, fontSize: 11.5, fontWeight: 600, cursor: "pointer",
                        background: reflectionFeedback === "missed" ? "#8c6d23" : "#fdf8ec",
                        color: reflectionFeedback === "missed" ? "#ffffff" : "#7a5b14",
                        border: "1px solid #eed9a8",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><IconThumbDown /> Missed the mark</span>
                    </button>
                  </div>
                </div>

                <div style={{
                  marginTop: 14, padding: "14px", borderRadius: 14,
                  background: "#f8fbf7", border: "1px solid #e1ebe0",
                }}>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#167754", marginBottom: 6 }}>
                    🤲 Seal with a personal Du‘ā’
                  </div>
                  {duaSaved ? (
                    <div style={{ fontSize: 12.5, color: "#167754", fontWeight: 600 }}>
                      ✓ Saved to your Journal History. May Allah accept it.
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="text"
                        value={closingDua}
                        onChange={(e) => setClosingDua(e.target.value)}
                        placeholder="Yā Allah, grant me…"
                        style={{
                          flex: 1, padding: "8px 12px", borderRadius: 10,
                          border: "1px solid #d2dfd3", fontSize: 12.5, background: "#ffffff", color: "#1d3129", outline: "none",
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleSaveDua}
                        disabled={!closingDua.trim()}
                        style={{
                          padding: "8px 14px", borderRadius: 10, border: "none",
                          background: closingDua.trim() ? "#167754" : "#c5d6c7",
                          color: "#ffffff", fontSize: 12, fontWeight: 600,
                          cursor: closingDua.trim() ? "pointer" : "default",
                        }}
                      >
                        Save Du‘ā’
                      </button>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <Link
                    to="/reflection-history"
                    style={{ fontSize: 11.5, fontWeight: 600, color: "#167754", textDecoration: "none" }}
                  >
                    All reflections →
                  </Link>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setReflectionModalOpen(false)}
                      style={{
                        background: "#f4f7f2", border: "1px solid #d5e0d5", borderRadius: 999,
                        padding: "7px 14px", fontSize: 11.5, fontWeight: 600, color: "#3d5247", cursor: "pointer",
                      }}
                    >
                      Minimize
                    </button>
                    <button
                      type="button"
                      onClick={handleNewEntry}
                      style={{
                        background: "#167754", border: "none", borderRadius: 999,
                        padding: "7px 14px", fontSize: 11.5, fontWeight: 600, color: "#ffffff", cursor: "pointer",
                      }}
                    >
                      New Check-in
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )}

          {/* ── PICK INTENSITY POP-UP MODAL ── */}
          {pendingMoodForIntensity && createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="journal-intensity-popup-title"
              onClick={() => setPendingMoodForIntensity("")}
              style={{
                position: "fixed", inset: 0, zIndex: 10000,
                background: "rgba(18, 36, 28, 0.48)", overscrollBehavior: "contain",
                display: "flex", alignItems: "center", justifyContent: "center", padding: "16px",
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: "100%", maxWidth: 380,
                  borderRadius: 22, background: "#ffffff", border: "1px solid #d7e3d8",
                  boxShadow: "0 24px 60px rgba(15, 38, 28, 0.26)", padding: "20px",
                  position: "relative",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 14 }}>
                  <span style={{
                    display: "inline-flex", alignItems: "center", gap: 6,
                    padding: "4px 11px", borderRadius: 999,
                    background: pendingMoodObj?.bg || "#eef6f0",
                    border: `1px solid ${pendingMoodObj?.border || "#bfdeca"}`,
                    color: pendingMoodObj?.color || "#167754",
                    fontSize: 12, fontWeight: 700,
                  }}>
                    <span>{pendingMoodObj?.emoji || "🌿"}</span>
                    <span>{pendingMoodForIntensity}</span>
                    {pendingMoodObj?.sub && (
                      <span style={{ opacity: 0.72, fontWeight: 600 }}>· {pendingMoodObj.sub}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingMoodForIntensity("")}
                    aria-label="Close intensity popup"
                    style={{
                      width: 30, height: 30, borderRadius: 999,
                      border: "1px solid #dce6dc", background: "#f7faf7", color: "#3d5247",
                      fontSize: 15, fontWeight: 600, cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    ✕
                  </button>
                </div>

                <h3
                  id="journal-intensity-popup-title"
                  style={{
                    margin: "0 0 4px", fontFamily: "'DM Sans', sans-serif",
                    fontSize: 18, fontWeight: 700, letterSpacing: "-0.025em", color: "#071b12",
                  }}
                >
                  How heavy is {pendingMoodForIntensity}?
                </h3>
                <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "#586b61" }}>
                  Choose the intensity that matches how it feels right now.
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {INTENSITY_OPTIONS.map((opt) => {
                    const active = pendingMoodForIntensity === selectedMood && selectedIntensity === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => handleSelectIntensity(opt.label)}
                        style={{
                          display: "flex", alignItems: "center", justifyContent: "space-between",
                          width: "100%", padding: "12px 14px", borderRadius: 14,
                          border: active ? "1.5px solid #167754" : "1px solid #dce6dc",
                          background: active ? "#eef6f0" : "#f9fbf8",
                          color: "#1d3129", cursor: "pointer", textAlign: "left",
                          transition: "all 0.16s ease",
                        }}
                      >
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: active ? "#167754" : "#1d3129" }}>
                          {opt.label}
                        </span>
                        <span style={{ fontSize: 12, color: "#5f7367", fontWeight: 500 }}>
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>,
            document.body
          )}
          {aiConsentOpen && createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ai-privacy-consent-title"
              onClick={() => setAiConsentOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 10000,
                background: "rgba(13, 30, 22, 0.54)",
                backdropFilter: "blur(6px)",
                WebkitBackdropFilter: "blur(6px)",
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
                  maxWidth: 420,
                  background: "#ffffff",
                  border: "1px solid #dce6dc",
                  borderRadius: 20,
                  padding: "22px 22px 20px",
                  boxShadow: "0 20px 56px rgba(7, 27, 18, 0.22)",
                  fontFamily: "'DM Sans', sans-serif",
                  color: "#1d3129",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "#167754",
                      background: "#edf6f0",
                      border: "1px solid #cfe6d8",
                      borderRadius: 999,
                      padding: "3px 10px",
                    }}
                  >
                    AI Privacy Notice
                  </span>
                  <button
                    type="button"
                    aria-label="Close privacy notice"
                    onClick={() => setAiConsentOpen(false)}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 999,
                      border: "1px solid #dce6dc",
                      background: "#f7faf7",
                      color: "#3d5247",
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                  >
                    ✕
                  </button>
                </div>

                <h3
                  id="ai-privacy-consent-title"
                  style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#0d2419" }}
                >
                  Before Your First AI Reflection
                </h3>

                <p style={{ margin: "0 0 10px", fontSize: 13.5, lineHeight: 1.6, color: "#42594e" }}>
                  Your saved journals are encrypted before they are stored.
                </p>
                <p style={{ margin: "0 0 10px", fontSize: 13.5, lineHeight: 1.6, color: "#42594e" }}>
                  When you tap <strong>Reflect</strong>, this entry is processed by our AI partners
                  solely to offer Qur’ān &amp; Sunnah guidance. Both your entry and reflection are
                  then encrypted before saving.
                </p>
                <p style={{ margin: "0 0 16px", fontSize: 12.5, lineHeight: 1.55, color: "#5e7569" }}>
                  Prefer never to send text to AI? Use <strong>Save only</strong> anytime.{" "}
                  <Link
                    to="/privacy"
                    onClick={() => setAiConsentOpen(false)}
                    style={{ color: "#167754", fontWeight: 600, textDecoration: "none" }}
                  >
                    Read Privacy &amp; AI Policy →
                  </Link>
                </p>

                {consentError && (
                  <div
                    role="alert"
                    style={{
                      marginBottom: 12,
                      padding: "8px 10px",
                      borderRadius: 10,
                      background: "#fdf2f0",
                      border: "1px solid #efc5be",
                      color: "#b43225",
                      fontSize: 12,
                      lineHeight: 1.45,
                      fontWeight: 600,
                    }}
                  >
                    {consentError}
                  </div>
                )}

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    className="qalb-btn-secondary"
                    onClick={() => {
                      setConsentError("");
                      setAiConsentOpen(false);
                    }}
                    style={{ flex: 1 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="qalb-btn-primary"
                    disabled={savingConsent}
                    onClick={async () => {
                      setConsentError("");
                      setSavingConsent(true);
                      try {
                        await setAiConsent(true);
                        try {
                          localStorage.setItem(aiConsentKey, "accepted");
                        } catch { /* ignore */ }
                        setAiConsentOpen(false);
                        handleReflection(true);
                      } catch (err) {
                        setConsentError(err?.message || "Could not record AI consent. Please try again.");
                      } finally {
                        setSavingConsent(false);
                      }
                    }}
                    style={{ flex: 1.6 }}
                  >
                    {savingConsent ? "Saving…" : "I understand — Reflect"}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
          <div style={{ marginTop: 18 }}>
            <SanctuaryLock user={user} />
          </div>
        </div>

        {/* ── BOTTOM NAV ── */}
        <BottomNav />
      </div>
    </>
  );
}

const JOURNAL_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=DM+Sans:wght@400;500;600;700&display=swap');
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; padding: 0; background: #f5f7f0; color: #1d3129; font-family: 'DM Sans', -apple-system, sans-serif; -webkit-font-smoothing: antialiased; }
  .qalb-root { min-height: 100vh; position: relative; background: #f5f7f0; overflow-x: hidden; padding-bottom: 100px; }
  .qalb-bg-pattern { position: fixed; inset: 0; pointer-events: none; z-index: 0; opacity: 0.04; background-image: radial-gradient(circle at 20% 20%, #167754 1px, transparent 1px), radial-gradient(circle at 80% 80%, #a48a49 1px, transparent 1px); background-size: 36px 36px; will-change: transform; }
  .qalb-glow { position: fixed; top: -15%; left: 50%; transform: translateX(-50%); width: 650px; height: 420px; background: radial-gradient(ellipse, rgba(22,119,84,0.08) 0%, transparent 70%); pointer-events: none; z-index: 0; will-change: transform; }
  .qalb-app { position: relative; z-index: 1; max-width: 480px; margin: 0 auto; }
  .qalb-textarea { width: 100%; min-height: 180px; padding: 14px 16px; border-radius: 14px; background: #fafcf9; border: 1.5px solid #dce5dc; color: #1d3129; font-family: 'DM Sans', sans-serif; font-size: 14.5px; line-height: 1.7; resize: vertical; outline: none; transition: border-color 0.25s ease, box-shadow 0.25s ease; }
  .qalb-textarea::placeholder { color: #8c9e93; }
  .qalb-textarea:focus { border-color: #167754; background: #ffffff; box-shadow: 0 0 0 3px rgba(22,119,84,0.1); }
  .qalb-btn-primary { display: flex; align-items: center; justify-content: center; gap: 7px; padding: 13px 20px; border-radius: 14px; border: none; background: linear-gradient(135deg, #167754 0%, #125c41 100%); color: #ffffff; font-family: 'DM Sans', sans-serif; font-size: 14px; font-weight: 700; letter-spacing: 0.03em; cursor: pointer; box-shadow: 0 4px 16px rgba(22,119,84,0.28); transition: all 0.25s ease; }
  .qalb-btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 6px 24px rgba(22,119,84,0.38); }
  .qalb-btn-primary:disabled { opacity: 0.65; cursor: not-allowed; }
  .qalb-btn-secondary { display: flex; align-items: center; justify-content: center; padding: 13px 16px; border-radius: 14px; border: 1.5px solid #d5e0d5; background: #ffffff; color: #3d5247; font-family: 'DM Sans', sans-serif; font-size: 13.5px; font-weight: 600; cursor: pointer; transition: all 0.2s ease; }
  .qalb-btn-secondary:hover:not(:disabled) { background: #f2f6f2; border-color: #167754; color: #167754; }
  .qalb-btn-secondary:disabled { opacity: 0.45; cursor: not-allowed; }
  .qalb-prompt-label { font-size: 11px; font-weight: 600; color: #6b7d72; margin-bottom: 7px; letter-spacing: 0.01em; }
  .qalb-prompt-strip { display: flex; gap: 7px; overflow-x: auto; padding: 2px 2px 8px; margin: 0 -2px; scrollbar-width: thin; scrollbar-color: #cfe0d3 transparent; scroll-snap-type: x proximity; }
  .qalb-prompt-chip { flex: 0 0 auto; max-width: 260px; display: inline-flex; align-items: flex-start; gap: 6px; padding: 7px 12px; border-radius: 14px; background: #f4f8f3; border: 1px solid #d5e4d6; color: #1e4b36; font-family: 'DM Sans', sans-serif; font-size: 11.5px; line-height: 1.4; text-align: left; cursor: pointer; scroll-snap-align: start; transition: background 0.15s, border-color 0.15s, transform 0.15s; }
  .qalb-prompt-chip:hover { background: #eaf4ec; border-color: #167754; transform: translateY(-1px); }
  .qalb-prompt-plus { font-weight: 800; color: #167754; }
  .qalb-draft-badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: #eef6f0; color: #167754; font-weight: 600; }
  .qalb-clear-draft { background: none; border: none; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 600; color: #718276; cursor: pointer; padding: 0; }
  .qalb-clear-draft:hover { color: #167754; }
  .qalb-mic-live { animation: micPulse 1.4s ease-in-out infinite; }
  @keyframes micPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(224,123,107,0.35); } 50% { box-shadow: 0 0 0 6px rgba(224,123,107,0); } }
  .qalb-btn-primary:focus-visible, .qalb-btn-secondary:focus-visible, .qalb-prompt-chip:focus-visible, .qalb-clear-draft:focus-visible, .qalb-textarea:focus-visible { outline: 2px solid #167754; outline-offset: 2px; }
  .qalb-spinner { width: 15px; height: 15px; border: 2px solid rgba(255,255,255,0.35); border-top-color: #ffffff; border-radius: 50%; animation: spin 0.7s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .qalb-toast { position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 100; display: flex; align-items: center; gap: 8px; padding: 10px 18px; border-radius: 999px; font-size: 13px; font-weight: 600; box-shadow: 0 8px 32px rgba(0,0,0,0.12); white-space: nowrap; }
  .qalb-toast-emerald { background: #1d3129; border: 1px solid #167754; color: #ffffff; }
  .qalb-toast-amber { background: #fdf8ec; border: 1px solid #c9aa5b; color: #7a5b14; }
  .qalb-nav { position: fixed; bottom: 0; left: 0; right: 0; z-index: 50; display: flex; justify-content: space-around; align-items: center; height: 68px; background: rgba(255, 255, 255, 0.98); border-top: 1px solid #e2e9df; padding: 0 8px max(8px, env(safe-area-inset-bottom)); max-width: 480px; margin: 0 auto; }
  .qalb-nav-item { display: flex; flex-direction: column; align-items: center; gap: 4px; text-decoration: none; font-size: 10.5px; font-weight: 600; color: #6b7d72; letter-spacing: 0.03em; padding: 6px 12px; border-radius: 12px; transition: color 0.2s; }
  .qalb-nav-item.active { color: #167754; }
`;
