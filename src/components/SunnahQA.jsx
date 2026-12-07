import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { askSunnahQA, fetchSunnahSuggestions, submitSunnahQAFeedback } from "../services/aiService.js";
import {
  clearUserAskHistory,
  deleteAskHistoryItem,
  getUserAskHistory,
  saveAskHistoryItem,
} from "../services/askHistoryService.js";
import { getUserMoods } from "../services/moodService.js";
import { getUserJournals } from "../services/journalService.js";
import { logout } from "../services/authService.js";
import { isVaultLockedError } from "../utils/crypto.js";
import { getLandingUrl } from "../utils/domain.js";
import { MOOD_META_MAP } from "../constants/moods.js";
import TabAyahBanner from "./TabAyahBanner.jsx";
import AyahActions from "./AyahActions.jsx";
import BottomNav from "./BottomNav.jsx";
import SanctuaryLock from "./SanctuaryLock.jsx";
import { AppTopBar } from "./BrandLogo.jsx";

const QUESTION_BANK = [
  { topic: "Anxiety", moods: ["Anxious", "Overwhelmed", "Doubtful", "Al-Qalaq"], q: "How does Islam view anxiety and overthinking about the future?" },
  { topic: "Tawakkul", moods: ["Anxious", "Overwhelmed", "Doubtful", "Al-Qalaq"], q: "How do I practice Tawakkul when I can't control the outcome?" },
  { topic: "Guilt", moods: ["Guilty", "Ashamed"], q: "What if I feel too guilty or ashamed to pray or make Du‘ā’?" },
  { topic: "Tawbah", moods: ["Guilty", "Ashamed"], q: "Does Allah forgive me if I keep slipping into the same mistake?" },
  { topic: "Grief", moods: ["Grieving", "Sad", "Heartbroken", "Hopeless", "Al-Qabḍ"], q: "How did the Prophet ﷺ teach us to deal with grief and tears?" },
  { topic: "Anger", moods: ["Frustrated", "Angry"], q: "How do I control anger in the heat of the moment?" },
  { topic: "Burnout", moods: ["Exhausted", "Tired", "Numb", "Restless"], q: "Why does my heart feel burnt out or numb in worship?" },
  { topic: "Loneliness", moods: ["Lonely"], q: "How can I find peace when I feel lonely and unheard?" },
  { topic: "Patience", moods: ["Overwhelmed", "Sad", "Exhausted", "Al-Qabḍ"], q: "What makes Ṣabr Jamil (beautiful patience) different from suppressing pain?" },
  { topic: "Envy", moods: ["Frustrated", "Doubtful", "Restless"], q: "How can I purify my heart when I notice envy or comparison creeping in?" },
  { topic: "Sincerity", moods: ["Doubtful", "Ashamed"], q: "How do I renew Ikhlāṣ (sincerity) when my worship feels performative?" },
  { topic: "Serenity", moods: ["Grateful", "Happy", "Serene", "Calm", "Inspired", "Content", "Hopeful", "Sakīnah", "Al-Basṭ"], q: "How do I guard serenity (Sakīnah) and gratitude when life feels calm?" },
];

const TAZKIYAH_TOPICS = [
  "All",
  "Tawakkul",
  "Tawbah",
  "Patience",
  "Anxiety",
  "Guilt",
  "Grief",
  "Anger",
  "Envy",
  "Burnout",
  "Sincerity",
  "Serenity",
];

const IconHeart = ({ active }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 13.4S2.2 9.8 2.2 5.6A3.3 3.3 0 0 1 8 3.4a3.3 3.3 0 0 1 5.8 2.2C13.8 9.8 8 13.4 8 13.4Z"
      fill={active ? "rgba(22,119,84,0.14)" : "none"}
      stroke={active ? "#167754" : "#5f7367"}
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
  </svg>
);

const IconBook = ({ active, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M2.2 3.6A1.5 1.5 0 0 1 3.7 2.1H7.4v11.1H3.7a1.5 1.5 0 0 1-1.5-1.5V3.6ZM13.8 3.6a1.5 1.5 0 0 0-1.5-1.5H8.6v11.1h3.7a1.5 1.5 0 0 0 1.5-1.5V3.6Z"
      fill={active ? "rgba(22,119,84,0.13)" : "none"}
      stroke={active ? "#167754" : "#5f7367"}
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  </svg>
);

const IconSparkle = ({ color = "#ffffff", size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4 8 1.5Z"
      fill={color === "#ffffff" ? "rgba(255,255,255,0.22)" : "rgba(22,119,84,0.12)"}
      stroke={color}
      strokeWidth="1.25"
      strokeLinejoin="round"
    />
  </svg>
);

const IconRefresh = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M13.3 8a5.3 5.3 0 1 1-1.4-3.6M13.5 2.4v2.8h-2.8"
      stroke="#167754"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconArrowRight = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M3.5 8h9M9 4.5 12.5 8 9 11.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconClock = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <circle cx="8" cy="8" r="5.8" stroke="#6b7d72" strokeWidth="1.3" />
    <path d="M8 4.8v3.4l2.2 1.3" stroke="#6b7d72" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconCheck = ({ color = "#167754" }) => (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.2 8.4 6.5 11.7 13 4.8" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconThumbUp = ({ color = "currentColor" }) => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M5.5 7.2V13H3.2a1 1 0 0 1-1-1V8.2a1 1 0 0 1 1-1h2.3Zm0 0 2-4.2a1.3 1.3 0 0 1 2.4.6V6h2.6a1.3 1.3 0 0 1 1.3 1.5l-.7 4.4a1.4 1.4 0 0 1-1.4 1.1H5.5"
      stroke={color}
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconThumbDown = ({ color = "currentColor" }) => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M5.5 8.8V3H3.2a1 1 0 0 0-1 1v3.8a1 1 0 0 0 1 1h2.3Zm0 0 2 4.2a1.3 1.3 0 0 0 2.4-.6V10h2.6a1.3 1.3 0 0 0 1.3-1.5l-.7-4.4A1.4 1.4 0 0 0 11.7 3H5.5"
      stroke={color}
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconCopy = () => (
  <svg width="12.5" height="12.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" stroke="currentColor" strokeWidth="1.3" />
    <path d="M10.5 5.5V3.8a1.4 1.4 0 0 0-1.4-1.4H3.8a1.4 1.4 0 0 0-1.4 1.4v5.3a1.4 1.4 0 0 0 1.4 1.4h1.7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

const IconPen = () => (
  <svg width="12.5" height="12.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M11.3 2.5a1.5 1.5 0 0 1 2.1 2.1L6 12l-3.2.8.8-3.2 7.7-7.1Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

const JOURNAL_THEME_RULES = [
  { theme: "work, deadlines & provision", words: ["work", "job", "career", "deadline", "money", "rent", "debt", "exam", "study"], q: "How do I release worry over work, deadlines, or provision through the Sunnah?" },
  { theme: "family & relationships", words: ["family", "mother", "father", "spouse", "wife", "husband", "friend", "argument", "hurt"], q: "How does the Prophet ﷺ guide me to stay gentle during family tension?" },
  { theme: "sleep & restlessness", words: ["sleep", "night", "insomnia", "awake", "restless", "tired"], q: "What Prophetic adhkār and mindset calm a restless mind at night?" },
  { theme: "prayer & consistency", words: ["pray", "salah", "fajr", "missed", "habit", "consistent", "worship", "quran"], q: "How do I rebuild consistency in Ṣalāh without burning out?" },
];

/** Renders simple **bold** inline segments cleanly without raw asterisks. */
function FormattedAnswer({ text }) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={idx} style={{ color: "#123825", fontWeight: 700 }}>
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

export default function SunnahQA({ user }) {
  const suggestionsCacheKey = `qalbsense_sunnah_ai_suggestions_${user?.uid || "guest"}`;

  const [question, setQuestion] = useState("");
  const [vaultReloadKey, setVaultReloadKey] = useState(0);
  const [saveNotice, setSaveNotice] = useState("");
  const [shuffleOffset, setShuffleOffset] = useState(0);
  const [useHeartContext, setUseHeartContext] = useState(true);
  const [tazkiyahTopic, setTazkiyahTopic] = useState("All");

  const [latestMood, setLatestMood] = useState("");
  const [recentMoodsList, setRecentMoodsList] = useState([]);
  const [detectedThemes, setDetectedThemes] = useState([]);
  const [contextFingerprint, setContextFingerprint] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [outOfScopeMsg, setOutOfScopeMsg] = useState("");
  const [result, setResult] = useState(null);
  const [openSourceIdx, setOpenSourceIdx] = useState(null);
  const [openAyahDrawer, setOpenAyahDrawer] = useState(false);
  const [qaFeedbackMap, setQaFeedbackMap] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [recentQAs, setRecentQAs] = useState([]);

  // Load encrypted, account-persistent Ask QalbSense history from Firestore
  useEffect(() => {
    if (!user?.uid) {
      setRecentQAs([]);
      return;
    }
    // Remove any legacy browser-only localStorage copies
    try {
      localStorage.removeItem(`qalbsense_sunnah_qa_recent_${user.uid}`);
      localStorage.removeItem(`qalbsense_sunnah_qa_history_${user.uid}`);
    } catch { /* ignore */ }

    let cancelled = false;
    getUserAskHistory(user.uid, { maxItems: 20 })
      .then((items) => {
        if (!cancelled) setRecentQAs(items);
      })
      .catch(() => {
        if (!cancelled) setRecentQAs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid, vaultReloadKey]);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(`qalbsense_latest_mood_${user?.uid || "guest"}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.mood) setLatestMood(parsed.mood);
      }
    } catch { /* ignore */ }

    if (!user?.uid) {
      setContextFingerprint("guest:0:0");
      return;
    }
    let cancelled = false;
    Promise.all([getUserMoods(user.uid), getUserJournals(user.uid)])
      .then(([moods, journals]) => {
        if (cancelled) return;
        const sortedMoods = [...(moods || [])].sort(
          (a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)
        );
        if (sortedMoods[0]?.mood) setLatestMood(sortedMoods[0].mood);
        setRecentMoodsList(sortedMoods.slice(0, 5).map((m) => ({ mood: m.mood, note: m.note || "" })));

        const sortedJournals = [...(journals || [])].sort(
          (a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)
        );
        const recentText = sortedJournals
          .slice(0, 5)
          .map((j) => j.content || "")
          .join(" ")
          .toLowerCase();

        const matched = JOURNAL_THEME_RULES.filter((rule) =>
          rule.words.some((w) => recentText.includes(w))
        );
        setDetectedThemes(matched);

        const fp = `${sortedMoods[0]?.id || "none"}:${sortedMoods[0]?.mood || ""}:${sortedMoods[0]?.note || ""}:${sortedJournals[0]?.id || "none"}`;
        setContextFingerprint(fp);
      })
      .catch(() => {
        if (!cancelled) setContextFingerprint("fallback:0:0");
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  // AI-generated questions (personalized when heart context is enabled, general Islamic psychology otherwise)
  useEffect(() => {
    if (!contextFingerprint) return;

    const modeKey = useHeartContext ? "ctx" : "gen";
    const fullFingerprint = `${contextFingerprint}:${modeKey}`;

    if (shuffleOffset === 0) {
      try {
        const cachedRaw = localStorage.getItem(suggestionsCacheKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached?.fingerprint === fullFingerprint && Array.isArray(cached?.suggestions) && cached.suggestions.length > 0) {
            setAiSuggestions(cached.suggestions);
            return;
          }
        }
      } catch { /* ignore */ }
    }

    let cancelled = false;
    setLoadingSuggestions(true);
    fetchSunnahSuggestions({
      recentMoods: useHeartContext ? recentMoodsList : [],
      journalThemes: useHeartContext ? detectedThemes.map((t) => t.theme).join(", ") : "",
      refreshSeed: shuffleOffset,
    })
      .then((list) => {
        if (cancelled || !list) return;
        setAiSuggestions(list);
        try {
          localStorage.setItem(
            suggestionsCacheKey,
            JSON.stringify({ fingerprint: fullFingerprint, suggestions: list })
          );
        } catch { /* ignore */ }
      })
      .finally(() => {
        if (!cancelled) setLoadingSuggestions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [useHeartContext, contextFingerprint, shuffleOffset, recentMoodsList, detectedThemes, suggestionsCacheKey]);

  const fallbackSuggestions = useMemo(() => {
    const list = [];
    if (useHeartContext && latestMood) {
      QUESTION_BANK.filter((item) => item.moods.includes(latestMood)).forEach((m) =>
        list.push({ topic: latestMood, q: m.q })
      );
    }
    if (useHeartContext) {
      detectedThemes.forEach((t) => list.push({ topic: "Journal", q: t.q }));
    }
    QUESTION_BANK.forEach((item) => {
      if (!list.some((x) => x.q === item.q)) list.push({ topic: item.topic, q: item.q });
    });
    const start = (shuffleOffset * 3) % list.length;
    return [0, 1, 2].map((i) => list[(start + i) % list.length]);
  }, [useHeartContext, latestMood, detectedThemes, shuffleOffset]);

  const visibleSuggestions = useMemo(() => {
    if (!useHeartContext && tazkiyahTopic !== "All") {
      return QUESTION_BANK.filter((item) => item.topic === tazkiyahTopic);
    }
    return aiSuggestions.length > 0 ? aiSuggestions.slice(0, 3) : fallbackSuggestions;
  }, [useHeartContext, tazkiyahTopic, aiSuggestions, fallbackSuggestions]);

  const switchGuidanceMode = (nextUseHeart) => {
    if (nextUseHeart === useHeartContext) return;
    setAiSuggestions([]);
    setShuffleOffset(0);
    setTazkiyahTopic("All");
    setUseHeartContext(nextUseHeart);
  };

  const handleCopy = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch { /* ignore */ }
  };

  const handleQaFeedback = (rating) => {
    if (!result?.question) return;
    setQaFeedbackMap((prev) => ({ ...prev, [result.question]: rating }));
    submitSunnahQAFeedback({
      question: result.question,
      rating,
      ayahKey: result.verifiedAyah?.verseKey || "",
      sourceRefs: (result.sources || []).map((s) => s.source),
    });
  };

  const handleAsk = async (qOverride) => {
    const q = String(qOverride ?? question).trim();
    if (!q || q.length < 3) {
      setError("Please enter a question about your heart, emotions, or the Sunnah.");
      return;
    }
    if (qOverride) setQuestion(qOverride);

    setLoading(true);
    setError("");
    setOutOfScopeMsg("");
    setResult(null);
    setOpenSourceIdx(null);
    setOpenAyahDrawer(false);

    try {
      const context = useHeartContext
        ? {
            moodContext: latestMood || "",
            journalThemes: detectedThemes.map((t) => t.theme).join(", "),
          }
        : {};
      const data = await askSunnahQA(q, context);
      if (data?.outOfScope) {
        setOutOfScopeMsg(data.message);
      } else {
        setSaveNotice("");
        const topics = Array.from(new Set((data?.sources || []).map((s) => s.theme).filter(Boolean))).slice(0, 3);
        let entry = { question: q, ...data, topics, askedAt: Date.now() };
        if (user?.uid) {
          try {
            const saved = await saveAskHistoryItem(user.uid, entry);
            if (saved) entry = saved;
          } catch (saveErr) {
            if (isVaultLockedError(saveErr)) {
              setSaveNotice(
                "Answer shown — unlock your Sanctuary Vault above to save conversations encrypted to your account."
              );
            } else {
              console.warn("Could not save Ask QalbSense history:", saveErr);
            }
          }
        }
        setResult(entry);
        setRecentQAs((prev) => [entry, ...prev.filter((item) => item.id !== entry.id && item.question !== q)].slice(0, 20));
      }
    } catch (err) {
      setError(err.message || "Could not answer right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const moodMeta = latestMood ? MOOD_META_MAP[latestMood] : null;

  return (
    <>
      <style>{QA_STYLES}</style>

      <div className="qalb-root">
        <div className="qalb-bg-pattern" />
        <div className="qalb-glow" />

        <div className="qalb-app">
          {/* ── TOP UTILITY BAR ── */}
          <AppTopBar landingUrl={getLandingUrl()} user={user} logout={logout} />

          {/* ── HEADER ── */}
          <header style={{ padding: "24px 20px 16px", textAlign: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div style={{ flex: 1, height: 1, background: "linear-gradient(90deg, transparent, rgba(22,119,84,0.28), transparent)" }} />
              <svg width="24" height="24" viewBox="0 0 28 28">
                <path d="M14 3C8.5 3 4 7.5 4 13s4.5 10 10 10c-3 0-5-2.5-5-5.5 0-4.5 3-7.5 5-8.5C11.5 8 9 9 7 11 8.5 5.5 11 3 14 3z" fill="#167754" opacity="0.9"/>
                <circle cx="19" cy="6" r="1.5" fill="#a48a49" opacity="0.8"/>
              </svg>
              <div style={{ flex: 1, height: 1, background: "linear-gradient(90deg, transparent, rgba(22,119,84,0.28), transparent)" }} />
            </div>
            <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.24em", textTransform: "uppercase", color: "#167754", margin: "0 0 4px" }}>
              Prophetic Guidance
            </p>
            <h1 style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 28, fontWeight: 800, letterSpacing: "-0.035em", color: "#071b12", margin: "0 0 6px" }}>
              Ask QalbSense
            </h1>
            <p style={{ fontSize: 13, color: "#586b61", margin: "0 0 12px", lineHeight: 1.5 }}>
              Short, grounded answers from the Qur’ān & authentic Sunnah.
            </p>
            <TabAyahBanner
              arabic="فَاسْأَلُوا أَهْلَ الذِّكْرِ إِن كُنتُمْ لَا تَعْلَمُونَ"
              translation="Ask the people of knowledge if you do not know."
              reference="Surah An-Nahl 16:43"
            />
          </header>

          {saveNotice && (
            <div
              role="status"
              style={{
                margin: "0 20px 12px",
                padding: "10px 14px",
                borderRadius: 12,
                background: "#fdf8ec",
                border: "1px solid #eed9a8",
                color: "#7a5b14",
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              🔒 {saveNotice}
            </div>
          )}

          {/* ── QUESTION COMPOSER ── */}
          <section className="qalb-card">
            <div className="qalb-card-top-rule" />

            <div role="tablist" aria-label="Guidance mode" className="qalb-mode-tray">
              <button
                type="button"
                role="tab"
                aria-selected={useHeartContext}
                onClick={() => switchGuidanceMode(true)}
                className={`qalb-mode-btn${useHeartContext ? " active" : ""}`}
              >
                <span className="qalb-mode-top">
                  <span className="qalb-mode-icon">
                    <IconHeart active={useHeartContext} />
                  </span>
                  <span className="qalb-mode-check" aria-hidden="true">
                    {useHeartContext && <IconCheck />}
                  </span>
                </span>
                <span className="qalb-mode-title">From Reflections</span>
                <span className="qalb-mode-sub">
                  {latestMood
                    ? `${latestMood}${detectedThemes[0] ? " · Journal" : " mood"}`
                    : "Moods & journal"}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={!useHeartContext}
                onClick={() => switchGuidanceMode(false)}
                className={`qalb-mode-btn${!useHeartContext ? " active" : ""}`}
              >
                <span className="qalb-mode-top">
                  <span className="qalb-mode-icon">
                    <IconBook active={!useHeartContext} />
                  </span>
                  <span className="qalb-mode-check" aria-hidden="true">
                    {!useHeartContext && <IconCheck />}
                  </span>
                </span>
                <span className="qalb-mode-title">General Tazkiyah Questions</span>
                <span className="qalb-mode-sub">
                  Purification of the heart
                </span>
              </button>
            </div>

            <div className="qalb-divider" />

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 7 }}>
              <label htmlFor="sunnah-qa-input" style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#4d6356" }}>
                Your question
              </label>
              {question && (
                <button
                  type="button"
                  onClick={() => { setQuestion(""); setError(""); setOutOfScopeMsg(""); }}
                  className="qalb-clear-link"
                >
                  Clear
                </button>
              )}
            </div>

            <textarea
              id="sunnah-qa-input"
              className="qalb-textarea"
              rows={3}
              placeholder={
                useHeartContext && latestMood
                  ? `Ask what’s on your heart while feeling ${latestMood.toLowerCase()}…`
                  : useHeartContext
                    ? "Ask about what you’re carrying in your heart today…"
                    : "Ask about patience, sincerity, envy, tawakkul, or purifying the heart…"
              }
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleAsk();
              }}
            />

            <div className="qalb-composer-footer">
              {useHeartContext && !latestMood && detectedThemes.length === 0 ? (
                <Link to="/journal" className="qalb-empty-ctx-link">
                  <span>No reflections yet — log one</span>
                  <IconArrowRight />
                </Link>
              ) : (
                <span className="qalb-shortcut-hint">
                  {useHeartContext && latestMood ? (
                    <>
                      <span className="qalb-inline-dot" aria-hidden="true" />
                      <span>Tailored to {latestMood}</span>
                    </>
                  ) : (
                    <span>Qur’ān & Sunnah · Ctrl/⌘ + Enter</span>
                  )}
                </span>
              )}

              <button
                type="button"
                className="qalb-btn-primary"
                onClick={() => handleAsk()}
                disabled={loading}
              >
                <IconSparkle color="#ffffff" size={14} />
                <span>{loading ? "Searching…" : "Ask"}</span>
              </button>
            </div>

            {error && (
              <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 12, background: "#fdf2f0", border: "1px solid #f5c6cb", color: "#a93226", fontSize: 12.5 }}>
                {error}
              </div>
            )}
            {outOfScopeMsg && (
              <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 12, background: "#fdf8ec", border: "1px solid #f0dfb5", color: "#7a5b14", fontSize: 12.5, lineHeight: 1.55 }}>
                {outOfScopeMsg}
              </div>
            )}
          </section>

          {/* ── LOADING SKELETON ── */}
          {loading && (
            <section className="qalb-card" aria-live="polite">
              <div className="qalb-card-top-rule" />
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <div className="qalb-spinner" />
                <span style={{ fontSize: 12, fontWeight: 700, color: "#167754" }}>
                  Finding Qur’ān & Sunnah guidance…
                </span>
              </div>
              <div className="qalb-skel-line" style={{ width: "92%" }} />
              <div className="qalb-skel-line" style={{ width: "100%" }} />
              <div className="qalb-skel-line" style={{ width: "74%" }} />
            </section>
          )}

          {/* ── IDLE: CLEAN SUGGESTED QUESTIONS + RECENT ── */}
          {!result && !loading && (
            <>
              <section style={{ margin: "0 20px 18px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4, paddingLeft: 2 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                    {useHeartContext ? <IconHeart active /> : <IconBook active size={15} />}
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#44594d" }}>
                      {useHeartContext ? "From Your Reflections" : "General Tazkiyah Questions"}
                    </span>
                    {useHeartContext && latestMood && (
                      <span className="qalb-mood-chip">
                        {moodMeta?.emoji ? `${moodMeta.emoji} ` : ""}{latestMood}
                      </span>
                    )}
                  </div>
                  {(useHeartContext || tazkiyahTopic === "All") && (
                    <button
                      type="button"
                      onClick={() => setShuffleOffset((s) => s + 1)}
                      disabled={loadingSuggestions}
                      className="qalb-refresh-btn"
                    >
                      <IconRefresh />
                      <span>{loadingSuggestions ? "Refreshing…" : "New ideas"}</span>
                    </button>
                  )}
                </div>

                <p style={{ margin: "0 0 10px", paddingLeft: 2, fontSize: 11.5, color: "#687b70" }}>
                  Tap a question below to ask immediately, or write your own above.
                </p>

                {!useHeartContext && (
                  <div className="qalb-topic-strip" role="group" aria-label="Filter Tazkiyah topic">
                    {TAZKIYAH_TOPICS.map((topic) => {
                      const active = tazkiyahTopic === topic;
                      return (
                        <button
                          key={topic}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setTazkiyahTopic(topic)}
                          className={`qalb-topic-pill${active ? " active" : ""}`}
                        >
                          {topic}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                  {loadingSuggestions && aiSuggestions.length === 0 && (useHeartContext || tazkiyahTopic === "All") ? (
                    [0, 1, 2].map((idx) => (
                      <div key={idx} className="qalb-suggest-btn" style={{ cursor: "default", padding: "14px 15px", flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
                        <div className="qalb-skel-line" style={{ width: "26%", height: 9, marginBottom: 0 }} />
                        <div className="qalb-skel-line" style={{ width: `${86 - idx * 8}%`, marginBottom: 0 }} />
                      </div>
                    ))
                  ) : (
                    visibleSuggestions.map((item, i) => (
                      <button
                        key={`${item.q}-${i}`}
                        type="button"
                        className="qalb-suggest-btn"
                        onClick={() => handleAsk(item.q)}
                      >
                        <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
                          {item.topic && (
                            <span className="qalb-topic-tag">{item.topic}</span>
                          )}
                          <span>{item.q}</span>
                        </div>
                        <span className="qalb-suggest-arrow">
                          <IconArrowRight />
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </section>

              {recentQAs.length > 0 && (
                <section style={{ margin: "0 20px 18px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, paddingLeft: 2 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#718276" }}>
                      Saved Questions ({recentQAs.length})
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user?.uid) return;
                        try {
                          await clearUserAskHistory(user.uid);
                          setRecentQAs([]);
                        } catch {
                          setError("Could not clear saved history right now.");
                        }
                      }}
                      className="qalb-clear-link"
                    >
                      Clear all
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {recentQAs.map((item, i) => (
                      <div key={item.id || i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          disabled={item.isLocked}
                          onClick={() => { setQuestion(item.question); setResult(item); setOpenSourceIdx(null); setOpenAyahDrawer(false); }}
                          className="qalb-recent-btn"
                          style={{ flex: 1, minWidth: 0, opacity: item.isLocked ? 0.7 : 1 }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                            <IconClock />
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {item.question}
                            </span>
                          </span>
                          <span style={{ color: "#167754", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                            {item.isLocked ? "Locked" : "Open"}
                          </span>
                        </button>
                        {item.id && (
                          <button
                            type="button"
                            aria-label="Delete saved question"
                            title="Delete conversation"
                            onClick={async () => {
                              try {
                                await deleteAskHistoryItem(item.id);
                                setRecentQAs((prev) => prev.filter((x) => x.id !== item.id));
                              } catch {
                                setError("Could not delete that conversation.");
                              }
                            }}
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 10,
                              border: "1px solid #e2e9df",
                              background: "#ffffff",
                              color: "#718276",
                              fontSize: 12,
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ── ANSWER + FOLLOW-UPS + COMPACT EXPANDABLE SOURCES ── */}
          {result && !loading && (
            <div style={{ margin: "0 20px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
              <article className="qalb-card" style={{ margin: 0, animation: "cardIn 0.28s ease both" }}>
                <div className="qalb-card-top-rule" />
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 10.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#167754" }}>
                    <IconSparkle color="#167754" size={13} />
                    <span>Sunnah Guidance</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => { setResult(null); setQuestion(""); setOpenSourceIdx(null); setOpenAyahDrawer(false); }}
                    className="qalb-refresh-btn"
                  >
                    Ask another
                  </button>
                </div>

                <div className="qalb-question-quote">
                  “{result.question}”
                </div>

                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.8, color: "#182c23", whiteSpace: "pre-line" }}>
                  <FormattedAnswer text={result.answer} />
                </p>

                {/* Collapsible Verified Qur'an Ayah + SQLite Hadith Reference Chips */}
                {(result.verifiedAyah || result.sources?.length > 0) && (
                  <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #edf2eb" }}>
                    <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#718276", marginBottom: 8 }}>
                      Primary Sources (tap to expand)
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {result.verifiedAyah && (
                        <button
                          type="button"
                          aria-expanded={openAyahDrawer}
                          onClick={() => {
                            setOpenAyahDrawer((prev) => !prev);
                            setOpenSourceIdx(null);
                          }}
                          className={`qalb-ref-chip${openAyahDrawer ? " active" : ""}`}
                        >
                          <IconBook active={!openAyahDrawer} size={13} />
                          <span>Surah {result.verifiedAyah.source || result.verifiedAyah.verseKey}</span>
                          <span style={{ fontSize: 9.5 }}>{openAyahDrawer ? "▴" : "▾"}</span>
                        </button>
                      )}

                      {result.sources?.map((src, i) => {
                        const isOpen = openSourceIdx === i;
                        return (
                          <button
                            key={i}
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => {
                              setOpenSourceIdx(isOpen ? null : i);
                              setOpenAyahDrawer(false);
                            }}
                            className={`qalb-ref-chip${isOpen ? " active" : ""}`}
                          >
                            <IconCheck color={isOpen ? "#ffffff" : "#0d5f3f"} />
                            <span>{src.source}</span>
                            <span style={{ fontSize: 9.5 }}>{isOpen ? "▴" : "▾"}</span>
                          </button>
                        );
                      })}
                    </div>

                    {openAyahDrawer && result.verifiedAyah && (
                      <div className="qalb-source-drawer">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: "#167754", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                            {result.verifiedAyah.theme || `Surah ${result.verifiedAyah.source || result.verifiedAyah.verseKey}`}
                          </span>
                          <span style={{ fontSize: 10, fontWeight: 700, color: "#0d5f3f" }}>
                            {result.verifiedAyah.verified ? "✓ Quran API" : "Qur’an Anchor"}
                          </span>
                        </div>
                        {result.verifiedAyah.arabic && (
                          <p
                            dir="rtl"
                            lang="ar"
                            style={{
                              margin: "0 0 8px",
                              fontFamily: "'Amiri', 'Playfair Display', serif",
                              fontSize: 18,
                              lineHeight: 1.85,
                              color: "#112117",
                              textAlign: "right",
                            }}
                          >
                            {result.verifiedAyah.arabic}
                          </p>
                        )}
                        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: "#1d3129" }}>
                          “{result.verifiedAyah.translation}”
                        </p>
                        <AyahActions
                          verseKey={result.verifiedAyah.verseKey}
                          audioUrl={result.verifiedAyah.audioUrl}
                          compact
                        />
                      </div>
                    )}

                    {openSourceIdx !== null && result.sources?.[openSourceIdx] && (() => {
                      const src = result.sources[openSourceIdx];
                      const fullText = src.translation || src.summary || "";
                      return (
                        <div className="qalb-source-drawer">
                          {src.arabic && (
                            <p
                              dir="rtl"
                              lang="ar"
                              style={{
                                margin: "0 0 8px",
                                fontFamily: "'Amiri', 'Playfair Display', serif",
                                fontSize: 17,
                                lineHeight: 1.8,
                                color: "#112117",
                                textAlign: "right",
                              }}
                            >
                              {src.arabic}
                            </p>
                          )}
                          {src.narrator && (
                            <p style={{ margin: "0 0 4px", fontSize: 11.5, fontWeight: 600, color: "#4d6356" }}>
                              {src.narrator}
                            </p>
                          )}
                          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: "#1d3129" }}>
                            “{fullText}”
                          </p>
                          {src.inBookRef && (
                            <div style={{ marginTop: 6, fontSize: 10.5, color: "#718276" }}>
                              {src.inBookRef}{src.chapterEnglish ? ` · ${src.chapterEnglish}` : ""}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Helpfulness Feedback + Action Row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 14, paddingTop: 12, borderTop: "1px solid #edf2eb", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => handleQaFeedback("helpful")}
                      className="qalb-action-pill"
                      style={{
                        background: qaFeedbackMap[result.question] === "helpful" ? "#167754" : "#f4f8f3",
                        color: qaFeedbackMap[result.question] === "helpful" ? "#ffffff" : "#1e4b36",
                        borderColor: "#cfe0d3",
                      }}
                    >
                      <IconThumbUp />
                      <span>Helpful</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQaFeedback("missed")}
                      className="qalb-action-pill"
                      style={{
                        background: qaFeedbackMap[result.question] === "missed" ? "#8c6d23" : "#fdf8ec",
                        color: qaFeedbackMap[result.question] === "missed" ? "#ffffff" : "#7a5b14",
                        borderColor: "#eed9a8",
                      }}
                    >
                      <IconThumbDown />
                      <span>Missed the mark</span>
                    </button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => handleCopy(`${result.question}\n\n${result.answer}`, "answer")}
                      className="qalb-action-pill"
                    >
                      {copiedId === "answer" ? <IconCheck /> : <IconCopy />}
                      <span>{copiedId === "answer" ? "Copied" : "Copy answer"}</span>
                    </button>
                    <Link
                      to="/journal"
                      state={{ selectedMood: latestMood || "" }}
                      className="qalb-action-pill"
                      style={{ background: "#eef6f0", borderColor: "#c0decb", color: "#167754", textDecoration: "none" }}
                    >
                      <IconPen />
                      <span>Reflect in Journal</span>
                      <IconArrowRight />
                    </Link>
                  </div>
                </div>
              </article>

              {/* Follow-ups */}
              {result.followUps?.length > 0 && (
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#718276", marginBottom: 8, paddingLeft: 2 }}>
                    Go Deeper
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {result.followUps.map((fq, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAsk(fq)}
                        className="qalb-followup-btn"
                      >
                        <span>{fq}</span>
                        <span style={{ color: "#167754", flexShrink: 0, display: "inline-flex" }}>
                          <IconArrowRight />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div style={{ marginTop: 18 }}>
            <SanctuaryLock
              user={user}
              onUnlocked={() => setVaultReloadKey((k) => k + 1)}
              onLocked={() => setVaultReloadKey((k) => k + 1)}
            />
          </div>
        </div>

        {/* ── BOTTOM NAV ── */}
        <BottomNav />
      </div>
    </>
  );
}

const QA_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=DM+Sans:wght@400;500;600;700&display=swap');
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: #f5f7f0; color: #1d3129; font-family: 'DM Sans', sans-serif; -webkit-font-smoothing: antialiased; }
  .qalb-root { min-height: 100vh; position: relative; background: #f5f7f0; overflow-x: hidden; padding-bottom: 100px; }
  .qalb-bg-pattern { position: fixed; inset: 0; pointer-events: none; z-index: 0; opacity: 0.04; background-image: radial-gradient(circle at 20% 20%, #167754 1px, transparent 1px), radial-gradient(circle at 80% 80%, #a48a49 1px, transparent 1px); background-size: 36px 36px; }
  .qalb-glow { position: fixed; top: -15%; left: 50%; transform: translateX(-50%); width: 650px; height: 420px; background: radial-gradient(ellipse, rgba(22,119,84,0.08) 0%, transparent 70%); pointer-events: none; z-index: 0; }
  .qalb-app { position: relative; z-index: 1; max-width: 480px; margin: 0 auto; }
  .qalb-card { position: relative; overflow: hidden; margin: 0 20px 18px; padding: 18px 18px 16px; border-radius: 20px; background: #ffffff; border: 1px solid #e2e9df; box-shadow: 0 4px 20px rgba(29, 49, 41, 0.04); }
  .qalb-card-top-rule { position: absolute; top: 0; left: 10%; right: 10%; height: 1px; background: linear-gradient(90deg, transparent, rgba(22,119,84,0.35), transparent); }
  .qalb-textarea { width: 100%; padding: 12px 14px; border-radius: 14px; background: #fafcf9; border: 1.5px solid #dce5dc; color: #1d3129; font-family: 'DM Sans', sans-serif; font-size: 14px; line-height: 1.6; resize: vertical; outline: none; transition: border-color 0.2s, box-shadow 0.2s; }
  .qalb-textarea:focus { border-color: #167754; background: #ffffff; box-shadow: 0 0 0 3px rgba(22,119,84,0.09); }
  .qalb-btn-primary { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 18px; border-radius: 13px; border: none; background: linear-gradient(135deg, #167754, #125c41); color: #ffffff; font-family: 'DM Sans', sans-serif; font-size: 13.5px; font-weight: 700; cursor: pointer; box-shadow: 0 4px 14px rgba(22,119,84,0.24); flex-shrink: 0; transition: transform 0.14s ease, box-shadow 0.16s ease; }
  .qalb-btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(22,119,84,0.3); }
  .qalb-btn-primary:active:not(:disabled) { transform: translateY(0); }
  .qalb-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
  .qalb-btn-primary:focus-visible, .qalb-mode-btn:focus-visible, .qalb-topic-pill:focus-visible, .qalb-suggest-btn:focus-visible, .qalb-refresh-btn:focus-visible, .qalb-ref-chip:focus-visible, .qalb-action-pill:focus-visible { outline: 2px solid #167754; outline-offset: 2px; }

  .qalb-mode-tray { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 5px; border-radius: 16px; background: #eff4ed; border: 1px solid #dbe4d9; }
  .qalb-mode-btn { display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 4px; width: 100%; text-align: left; padding: 10px 11px; border-radius: 12px; border: 1.5px solid transparent; background: transparent; color: #4d6155; font-family: 'DM Sans', sans-serif; cursor: pointer; transition: all 0.18s ease; }
  .qalb-mode-btn:hover:not(.active) { background: rgba(255,255,255,0.68); color: #1d3129; }
  .qalb-mode-btn.active { background: #ffffff; border-color: #167754; color: #0b2c1e; box-shadow: 0 3px 12px rgba(22,119,84,0.11); }
  .qalb-mode-top { width: 100%; display: flex; align-items: center; justify-content: space-between; margin-bottom: 2px; }
  .qalb-mode-icon { width: 26px; height: 26px; border-radius: 8px; background: rgba(22,119,84,0.08); display: inline-flex; align-items: center; justify-content: center; }
  .qalb-mode-btn.active .qalb-mode-icon { background: #eaf5ee; }
  .qalb-mode-check { width: 18px; height: 18px; border-radius: 999px; background: transparent; display: inline-flex; align-items: center; justify-content: center; }
  .qalb-mode-btn.active .qalb-mode-check { background: #eaf5ee; }
  .qalb-mode-title { font-size: 12.25px; font-weight: 700; line-height: 1.28; letter-spacing: -0.01em; }
  .qalb-mode-sub { font-size: 10.5px; font-weight: 500; color: #677b6f; line-height: 1.3; }
  .qalb-mode-btn.active .qalb-mode-sub { color: #167754; font-weight: 600; }

  .qalb-divider { height: 1px; background: #edf2eb; margin: 14px 0 12px; }
  .qalb-clear-link { background: none; border: none; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 600; color: #718276; cursor: pointer; padding: 0; }
  .qalb-clear-link:hover { color: #167754; }
  .qalb-composer-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; gap: 10px; }
  .qalb-shortcut-hint { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 500; color: #6c7f73; min-width: 0; }
  .qalb-inline-dot { width: 6px; height: 6px; border-radius: 999px; background: #167754; flex-shrink: 0; }
  .qalb-empty-ctx-link { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600; color: #167754; text-decoration: none; }
  .qalb-empty-ctx-link:hover { text-decoration: underline; }

  .qalb-mood-chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: #eef6f0; border: 1px solid #cde0ce; font-size: 10.5px; font-weight: 700; color: #167754; }
  .qalb-refresh-btn { display: inline-flex; align-items: center; gap: 5px; padding: 5px 11px; border-radius: 999px; border: 1px solid #d5e4d4; background: #f4f8f3; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 700; color: #167754; cursor: pointer; flex-shrink: 0; transition: background 0.15s, border-color 0.15s; }
  .qalb-refresh-btn:hover:not(:disabled) { background: #e6f2e8; border-color: #167754; }
  .qalb-refresh-btn:disabled { opacity: 0.65; cursor: default; }

  .qalb-topic-strip { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 10px; margin-bottom: 2px; scrollbar-width: none; }
  .qalb-topic-strip::-webkit-scrollbar { display: none; }
  .qalb-topic-pill { padding: 5px 11px; border-radius: 999px; border: 1px solid #dce5da; background: #ffffff; color: #4d6155; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 600; cursor: pointer; white-space: nowrap; flex-shrink: 0; transition: all 0.15s ease; }
  .qalb-topic-pill:hover:not(.active) { border-color: #167754; color: #167754; background: #f6faf6; }
  .qalb-topic-pill.active { background: #167754; border-color: #167754; color: #ffffff; box-shadow: 0 2px 8px rgba(22,119,84,0.18); }

  .qalb-suggest-btn { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; text-align: left; padding: 13px 14px; border-radius: 16px; background: #ffffff; border: 1px solid #e2e9df; color: #182c23; font-family: 'DM Sans', sans-serif; font-size: 13.5px; font-weight: 500; line-height: 1.48; cursor: pointer; box-shadow: 0 2px 8px rgba(29,49,41,0.03); transition: border-color 0.18s, transform 0.15s, box-shadow 0.18s; }
  .qalb-suggest-btn:hover { border-color: #167754; transform: translateY(-1px); box-shadow: 0 4px 14px rgba(22,119,84,0.08); }
  .qalb-topic-tag { display: inline-block; align-self: flex-start; padding: 2px 8px; border-radius: 999px; background: #f1f7f2; border: 1px solid #d8e7da; color: #167754; font-size: 10px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
  .qalb-suggest-arrow { width: 28px; height: 28px; border-radius: 999px; background: #f2f7f1; color: #167754; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; transition: background 0.16s, transform 0.16s, color 0.16s; }
  .qalb-suggest-btn:hover .qalb-suggest-arrow { background: #167754; color: #ffffff; transform: translateX(2px); }

  .qalb-question-quote { margin-bottom: 13px; padding: 10px 13px; border-radius: 12px; background: #f6faf5; border: 1px solid #e2eae0; border-left: 3px solid #167754; font-size: 13px; font-weight: 600; color: #243c2f; line-height: 1.45; }

  .qalb-followup-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; text-align: left; padding: 10px 14px; border-radius: 12px; background: #ffffff; border: 1px solid #d5e4d4; color: #1e4b36; font-family: 'DM Sans', sans-serif; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: background 0.15s, border-color 0.15s; }
  .qalb-followup-btn:hover { background: #eef6f0; border-color: #167754; }

  .qalb-recent-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; text-align: left; padding: 10px 12px; border-radius: 12px; background: #f8fbf7; border: 1px solid #e2e9df; color: #4d6356; font-family: 'DM Sans', sans-serif; font-size: 12px; font-weight: 500; cursor: pointer; transition: border-color 0.15s, background 0.15s; }
  .qalb-recent-btn:hover { border-color: #167754; background: #ffffff; }

  .qalb-ref-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 999px; border: 1px solid #cde0ce; background: #f4f8f3; color: #0d5f3f; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 700; cursor: pointer; transition: all 0.15s; }
  .qalb-ref-chip.active { background: #167754; border-color: #167754; color: #ffffff; }
  .qalb-source-drawer { margin-top: 10px; padding: 12px 14px; border-radius: 14px; background: #f8fbf7; border: 1px solid #d5e4d4; animation: cardIn 0.2s ease both; }

  .qalb-action-pill { display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; border-radius: 999px; border: 1px solid #dce5da; background: #ffffff; color: #4d6356; font-family: 'DM Sans', sans-serif; font-size: 11.5px; font-weight: 600; cursor: pointer; transition: border-color 0.15s, background 0.15s; }
  .qalb-action-pill:hover { border-color: #167754; }

  .qalb-spinner { width: 15px; height: 15px; border: 2px solid rgba(22,119,84,0.2); border-top-color: #167754; border-radius: 50%; animation: spin 0.7s linear infinite; flex-shrink: 0; }
  .qalb-skel-line { height: 11px; border-radius: 999px; background: linear-gradient(90deg, #edf2eb 25%, #e1ebe0 50%, #edf2eb 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; margin-bottom: 9px; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
  @keyframes cardIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
`;
