import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { askSunnahQA, fetchSunnahSuggestions } from "../services/aiService.js";
import { getUserMoods } from "../services/moodService.js";
import { getUserJournals } from "../services/journalService.js";
import { logout } from "../services/authService.js";
import { getLandingUrl } from "../utils/domain.js";
import { MOOD_META_MAP } from "../constants/moods.js";
import TabAyahBanner from "./TabAyahBanner.jsx";
import BottomNav from "./BottomNav.jsx";

const QUESTION_BANK = [
  { topic: "Anxiety", moods: ["Anxious", "Overwhelmed", "Doubtful", "Al-Qalaq"], q: "How does Islam view anxiety and overthinking about the future?" },
  { topic: "Tawakkul", moods: ["Anxious", "Overwhelmed", "Doubtful", "Al-Qalaq"], q: "How do I practice Tawakkul when I can't control the outcome?" },
  { topic: "Guilt", moods: ["Guilty", "Ashamed"], q: "What if I feel too guilty or ashamed to pray or make Du‘ā’?" },
  { topic: "Tawbah", moods: ["Guilty", "Ashamed"], q: "Does Allah forgive me if I keep slipping into the same mistake?" },
  { topic: "Grief", moods: ["Grieving", "Sad", "Heartbroken", "Hopeless", "Al-Qabḍ"], q: "How did the Prophet ﷺ teach us to deal with grief and tears?" },
  { topic: "Anger", moods: ["Frustrated", "Angry"], q: "How do I control anger in the heat of the moment?" },
  { topic: "Burnout", moods: ["Exhausted", "Tired", "Numb", "Restless"], q: "Why does my heart feel burnt out or numb in worship?" },
  { topic: "Loneliness", moods: ["Lonely"], q: "How can I find peace when I feel lonely and unheard?" },
  { topic: "Serenity", moods: ["Grateful", "Happy", "Serene", "Calm", "Inspired", "Content", "Hopeful", "Sakīnah", "Al-Basṭ"], q: "How do I guard serenity (Sakīnah) and gratitude when life feels calm?" },
];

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
  const recentKey = `qalbsense_sunnah_qa_recent_${user?.uid || "guest"}`;
  const suggestionsCacheKey = `qalbsense_sunnah_ai_suggestions_${user?.uid || "guest"}`;

  const [question, setQuestion] = useState("");
  const [shuffleOffset, setShuffleOffset] = useState(0);
  const [useHeartContext, setUseHeartContext] = useState(true);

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
  const [copiedId, setCopiedId] = useState(null);
  const [recentQAs, setRecentQAs] = useState(() => {
    try {
      const saved = localStorage.getItem(recentKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const cached = localStorage.getItem(`qalbsense_latest_mood_${user?.uid || "guest"}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.mood) setLatestMood(parsed.mood);
      }
    } catch { /* ignore */ }

    if (!user?.uid) return;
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
      .catch(() => { /* ignore */ });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(recentKey, JSON.stringify(recentQAs.slice(0, 4)));
    } catch { /* ignore */ }
  }, [recentQAs, recentKey]);

  // Smart-cached background AI suggestions
  useEffect(() => {
    if (!useHeartContext || !contextFingerprint) return;

    if (shuffleOffset === 0) {
      try {
        const cachedRaw = localStorage.getItem(suggestionsCacheKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached?.fingerprint === contextFingerprint && Array.isArray(cached?.suggestions) && cached.suggestions.length > 0) {
            setAiSuggestions(cached.suggestions);
            return;
          }
        }
      } catch { /* ignore */ }
    }

    let cancelled = false;
    setLoadingSuggestions(true);
    fetchSunnahSuggestions({
      recentMoods: recentMoodsList,
      journalThemes: detectedThemes.map((t) => t.theme).join(", "),
      refreshSeed: shuffleOffset,
    })
      .then((list) => {
        if (cancelled || !list) return;
        setAiSuggestions(list);
        try {
          localStorage.setItem(
            suggestionsCacheKey,
            JSON.stringify({ fingerprint: contextFingerprint, suggestions: list })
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

  const visibleSuggestions =
    useHeartContext && aiSuggestions.length > 0 ? aiSuggestions.slice(0, 3) : fallbackSuggestions;

  const handleCopy = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch { /* ignore */ }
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
        const entry = { question: q, ...data, askedAt: Date.now() };
        setResult(entry);
        setRecentQAs((prev) => [entry, ...prev.filter((item) => item.question !== q)].slice(0, 4));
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 20px 0" }}>
            <a href={getLandingUrl()} style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#167754", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
              ← QalbSense Home
            </a>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {user?.email && <span style={{ fontSize: 11, color: "#718276" }}>{user.email.split("@")[0]}</span>}
              <button
                onClick={logout}
                style={{
                  background: "#ffffff", border: "1px solid #d5e0d5", borderRadius: 999,
                  padding: "5px 12px", fontSize: 10.5, fontWeight: 600, letterSpacing: "0.06em",
                  textTransform: "uppercase", color: "#586b61", cursor: "pointer",
                }}
              >
                Sign out
              </button>
            </div>
          </div>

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
            <h1 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 28, fontWeight: 600, color: "#1d3129", margin: "0 0 6px" }}>
              Ask the Sunnah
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

          {/* ── QUESTION COMPOSER ── */}
          <section className="qalb-card">
            <div className="qalb-card-top-rule" />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <label htmlFor="sunnah-qa-input" style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#167754" }}>
                Ask a question
              </label>
              {question && (
                <button
                  type="button"
                  onClick={() => { setQuestion(""); setError(""); setOutOfScopeMsg(""); }}
                  style={{ background: "none", border: "none", fontSize: 11, fontWeight: 600, color: "#718276", cursor: "pointer", padding: 0 }}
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
                latestMood && useHeartContext
                  ? `Ask what’s on your heart while feeling ${latestMood.toLowerCase()}…`
                  : "Ask about worry, grief, guilt, anger, or finding peace…"
              }
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleAsk();
              }}
            />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 10, flexWrap: "wrap" }}>
              {latestMood ? (
                <button
                  type="button"
                  onClick={() => setUseHeartContext((v) => !v)}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 5,
                    padding: "4px 10px", borderRadius: 999,
                    border: `1px solid ${useHeartContext ? "#bfdeca" : "#dce5da"}`,
                    background: useHeartContext ? "#eef6f0" : "#f8faf7",
                    color: useHeartContext ? "#167754" : "#718276",
                    fontSize: 11, fontWeight: 600, cursor: "pointer",
                  }}
                >
                  <span>{moodMeta?.emoji || "💚"}</span>
                  <span>{useHeartContext ? `Tailored to ${latestMood}` : "General mode"}</span>
                </button>
              ) : (
                <span style={{ fontSize: 11, color: "#718276" }}>
                  Qur’ān & authentic Sunnah
                </span>
              )}

              <button
                type="button"
                className="qalb-btn-primary"
                onClick={() => handleAsk()}
                disabled={loading}
              >
                {loading ? "Searching…" : "✦ Ask"}
              </button>
            </div>

            {error && (
              <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 12, background: "#fdf2f0", border: "1px solid #f5c6cb", color: "#a93226", fontSize: 12.5 }}>
                {error}
              </div>
            )}
            {outOfScopeMsg && (
              <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 12, background: "#fdf8ec", border: "1px solid #f0dfb5", color: "#7a5b14", fontSize: 12.5, lineHeight: 1.55 }}>
                🌙 {outOfScopeMsg}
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
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, paddingLeft: 2 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#718276" }}>
                    {latestMood && useHeartContext
                      ? `For your heart (${latestMood})`
                      : "Questions to ask"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShuffleOffset((s) => s + 1)}
                    disabled={loadingSuggestions}
                    style={{ background: "none", border: "none", fontSize: 11, fontWeight: 700, color: "#167754", cursor: loadingSuggestions ? "default" : "pointer", padding: 0, opacity: loadingSuggestions ? 0.65 : 1 }}
                  >
                    {loadingSuggestions ? "Refreshing…" : "↻ More"}
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {visibleSuggestions.map((item, i) => (
                    <button
                      key={`${item.q}-${i}`}
                      type="button"
                      className="qalb-suggest-btn"
                      onClick={() => handleAsk(item.q)}
                    >
                      <span>{item.q}</span>
                      <span style={{ color: "#167754", fontWeight: 700, flexShrink: 0 }}>→</span>
                    </button>
                  ))}
                </div>
              </section>

              {recentQAs.length > 0 && (
                <section style={{ margin: "0 20px 18px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, paddingLeft: 2 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#718276" }}>
                      Recent
                    </span>
                    <button
                      type="button"
                      onClick={() => setRecentQAs([])}
                      style={{ background: "none", border: "none", fontSize: 10.5, color: "#718276", cursor: "pointer", padding: 0 }}
                    >
                      Clear
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {recentQAs.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => { setQuestion(item.question); setResult(item); setOpenSourceIdx(null); }}
                        className="qalb-recent-btn"
                      >
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          🕒 {item.question}
                        </span>
                        <span style={{ color: "#167754", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>View</span>
                      </button>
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
                  <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#167754" }}>
                    ✦ Answer
                  </span>
                  <button
                    type="button"
                    onClick={() => { setResult(null); setQuestion(""); setOpenSourceIdx(null); }}
                    style={{ background: "none", border: "none", fontSize: 11.5, fontWeight: 700, color: "#167754", cursor: "pointer" }}
                  >
                    Ask another
                  </button>
                </div>

                <div style={{ marginBottom: 12, padding: "8px 12px", borderRadius: 12, background: "#f5f8f4", border: "1px solid #e2eae0", fontSize: 12.5, fontWeight: 600, color: "#2d4537" }}>
                  “{result.question}”
                </div>

                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.78, color: "#1d3129", whiteSpace: "pre-line" }}>
                  <FormattedAnswer text={result.answer} />
                </p>

                {/* Collapsible Verified Hadith Reference Chips */}
                {result.sources?.length > 0 && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid #edf2eb" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {result.sources.map((src, i) => {
                        const isOpen = openSourceIdx === i;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setOpenSourceIdx(isOpen ? null : i)}
                            className={`qalb-ref-chip${isOpen ? " active" : ""}`}
                          >
                            <span>✓ {src.source}</span>
                            <span style={{ fontSize: 9.5 }}>{isOpen ? "▴" : "▾"}</span>
                          </button>
                        );
                      })}
                    </div>

                    {openSourceIdx !== null && result.sources[openSourceIdx] && (() => {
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

                {/* Action Row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 14, paddingTop: 12, borderTop: "1px solid #edf2eb", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => handleCopy(`${result.question}\n\n${result.answer}`, "answer")}
                    className="qalb-action-pill"
                  >
                    {copiedId === "answer" ? "✓ Copied" : "Copy answer"}
                  </button>
                  <Link
                    to="/journal"
                    state={{ selectedMood: latestMood || "" }}
                    className="qalb-action-pill"
                    style={{ background: "#eef6f0", borderColor: "#c0decb", color: "#167754", textDecoration: "none" }}
                  >
                    ✎ Reflect in Journal →
                  </Link>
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
                        <span style={{ color: "#167754", fontWeight: 700, flexShrink: 0 }}>→</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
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
  .qalb-textarea { width: 100%; padding: 12px 14px; border-radius: 14px; background: #fafcf9; border: 1.5px solid #dce5dc; color: #1d3129; font-family: 'DM Sans', sans-serif; font-size: 14px; line-height: 1.6; resize: vertical; outline: none; transition: border-color 0.2s; }
  .qalb-textarea:focus { border-color: #167754; background: #ffffff; }
  .qalb-btn-primary { padding: 9px 18px; border-radius: 12px; border: none; background: linear-gradient(135deg, #167754, #125c41); color: #ffffff; font-family: 'DM Sans', sans-serif; font-size: 13px; font-weight: 700; cursor: pointer; box-shadow: 0 4px 14px rgba(22,119,84,0.25); flex-shrink: 0; }
  .qalb-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

  .qalb-suggest-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; text-align: left; padding: 12px 14px; border-radius: 14px; background: #ffffff; border: 1px solid #e2e9df; color: #1d3129; font-family: 'DM Sans', sans-serif; font-size: 13px; font-weight: 500; line-height: 1.45; cursor: pointer; transition: border-color 0.18s, transform 0.15s; }
  .qalb-suggest-btn:hover { border-color: #167754; transform: translateY(-1px); }

  .qalb-followup-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; text-align: left; padding: 10px 14px; border-radius: 12px; background: #ffffff; border: 1px solid #d5e4d4; color: #1e4b36; font-family: 'DM Sans', sans-serif; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: background 0.15s, border-color 0.15s; }
  .qalb-followup-btn:hover { background: #eef6f0; border-color: #167754; }

  .qalb-recent-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; text-align: left; padding: 9px 12px; border-radius: 12px; background: #f8fbf7; border: 1px solid #e2e9df; color: #4d6356; font-family: 'DM Sans', sans-serif; font-size: 12px; font-weight: 500; cursor: pointer; }
  .qalb-recent-btn:hover { border-color: #167754; }

  .qalb-ref-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 999px; border: 1px solid #cde0ce; background: #f4f8f3; color: #0d5f3f; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 700; cursor: pointer; transition: all 0.15s; }
  .qalb-ref-chip.active { background: #167754; border-color: #167754; color: #ffffff; }
  .qalb-source-drawer { margin-top: 10px; padding: 12px 14px; border-radius: 14px; background: #f8fbf7; border: 1px solid #d5e4d4; animation: cardIn 0.2s ease both; }

  .qalb-action-pill { padding: 6px 12px; border-radius: 999px; border: 1px solid #dce5da; background: #ffffff; color: #4d6356; font-family: 'DM Sans', sans-serif; font-size: 11.5px; font-weight: 600; cursor: pointer; }

  .qalb-spinner { width: 15px; height: 15px; border: 2px solid rgba(22,119,84,0.2); border-top-color: #167754; border-radius: 50%; animation: spin 0.7s linear infinite; flex-shrink: 0; }
  .qalb-skel-line { height: 11px; border-radius: 999px; background: linear-gradient(90deg, #edf2eb 25%, #e1ebe0 50%, #edf2eb 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; margin-bottom: 9px; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
  @keyframes cardIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
`;
