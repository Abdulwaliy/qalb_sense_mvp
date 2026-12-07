import { useEffect, useState, useMemo } from "react";
import { getUserMoods } from "../services/moodService.js";
import { getUserJournals } from "../services/journalService.js";
import { Link, useLocation } from "react-router-dom";
import { logout } from "../services/authService.js";
import { getLandingUrl } from "../utils/domain.js";
import { MOOD_META_MAP, CORE_MOOD_STATES } from "../constants/moods.js";
import ReflectionModal from "./ReflectionModal.jsx";
import TabAyahBanner from "./TabAyahBanner.jsx";
import BottomNav from "./BottomNav.jsx";
import SanctuaryLock from "./SanctuaryLock.jsx";
import { AppTopBar } from "./BrandLogo.jsx";

/* ─────────────────────────────────────────
   CONFIG & HELPERS
───────────────────────────────────────── */
const MOOD_META = MOOD_META_MAP;
const ALL_MOODS = Object.keys(MOOD_META);

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const fmt = (secs) => {
  if (!secs) return { date: "No date", time: "" };
  const d = new Date(secs * 1000);
  return {
    date: `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
    time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
};

const monthKey = (secs) => {
  if (!secs) return "Unknown";
  const d = new Date(secs * 1000);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const dayKey = (secs) => {
  if (!secs) return "unknown";
  const d = new Date(secs * 1000);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

const formatDayHeading = (secs) => {
  if (!secs) return "Undated";
  const d = new Date(secs * 1000);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const entryStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((todayStart - entryStart) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

const withinTimeframe = (secs, timeframe) => {
  if (timeframe === "all") return true;
  if (!secs) return false;
  const days = timeframe === "7d" ? 7 : 30;
  const cutoff = Date.now() / 1000 - days * 86400;
  return secs >= cutoff;
};

/** Groups already-sorted entries into [{ month, count, days: [{ key, heading, items }] }]. */
const groupByMonthAndDay = (list) => {
  const months = [];
  const monthMap = new Map();
  for (const item of list) {
    const secs = item.timestamp?.seconds;
    const mKey = monthKey(secs);
    const dKey = dayKey(secs);
    if (!monthMap.has(mKey)) {
      const mObj = { month: mKey, count: 0, days: [], dayMap: new Map() };
      monthMap.set(mKey, mObj);
      months.push(mObj);
    }
    const mObj = monthMap.get(mKey);
    if (!mObj.dayMap.has(dKey)) {
      const dObj = { key: dKey, heading: formatDayHeading(secs), items: [] };
      mObj.dayMap.set(dKey, dObj);
      mObj.days.push(dObj);
    }
    mObj.dayMap.get(dKey).items.push(item);
    mObj.count += 1;
  }
  return months;
};

/* ─────────────────────────────────────────
   ICONS
───────────────────────────────────────── */
const IconStar = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
    <polygon points="6.5,1 8,4.5 12,4.5 9,7 10.2,11 6.5,8.5 2.8,11 4,7 1,4.5 5,4.5"
      stroke="#a48a49" strokeWidth="1" strokeLinejoin="round" fill="rgba(164,138,73,0.18)" />
  </svg>
);
const IconClock = () => (
  <svg width="12" height="12" viewBox="0 0 11 11" fill="none">
    <circle cx="5.5" cy="5.5" r="4.5" stroke="#718276" strokeWidth="0.9" />
    <path d="M5.5 3v2.5l1.5 1" stroke="#718276" strokeWidth="0.9" strokeLinecap="round" />
  </svg>
);
const IconSearch = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
    <circle cx="7" cy="7" r="5" stroke="#718276" strokeWidth="1.4" />
    <path d="M11 11l3.2 3.2" stroke="#718276" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const IconEmpty = () => (
  <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
    <rect x="12" y="8" width="32" height="40" rx="4" stroke="#167754" strokeWidth="1.2" opacity="0.35" />
    <path d="M20 20h16M20 26h12M20 32h8" stroke="#167754" strokeWidth="1.2" strokeLinecap="round" opacity="0.3" />
    <circle cx="42" cy="42" r="10" fill="#f5f7f0" stroke="#167754" strokeWidth="1" opacity="0.4" />
    <path d="M42 38v4M42 44v1" stroke="#167754" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
  </svg>
);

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

/* ─────────────────────────────────────────
   MOOD DONUT CHART (SVG)
───────────────────────────────────────── */
function MoodDonut({ moods }) {
  const counts = ALL_MOODS.reduce((acc, m) => {
    acc[m] = moods.filter((e) => e.mood === m).length;
    return acc;
  }, {});
  const total = moods.length || 1;
  const R = 54, stroke = 13, cx = 70, cy = 70;
  const circ = 2 * Math.PI * R;

  const slices = ALL_MOODS
    .filter((m) => counts[m] > 0)
    .reduce((acc, m) => {
      const dash = (counts[m] / total) * circ;
      const prev = acc[acc.length - 1];
      const offset = prev ? prev.offset + prev.dash + 1.5 : 0;
      acc.push({ m, dash, gap: circ - dash, offset, color: MOOD_META[m].color });
      return acc;
    }, []);

  const dominant = ALL_MOODS.reduce((a, b) => (counts[a] >= counts[b] ? a : b));
  const meta = MOOD_META[dominant];

  return (
    <div className="qalb-donut-wrap">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#edf1ea" strokeWidth={stroke} />
        {slices.map((s) => (
          <circle
            key={s.m} cx={cx} cy={cy} r={R} fill="none"
            stroke={s.color} strokeWidth={stroke}
            strokeDasharray={`${s.dash} ${s.gap}`}
            strokeDashoffset={-s.offset}
            strokeLinecap="butt"
            style={{ transform: "rotate(-90deg)", transformOrigin: `${cx}px ${cy}px` }}
          />
        ))}
        <text x={cx} y={cy - 8} textAnchor="middle" fontSize="22" dominantBaseline="middle">{meta.emoji}</text>
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10" fill="#718276" fontFamily="'DM Sans', sans-serif" fontWeight="500" letterSpacing="0.04em">{meta.label}</text>
      </svg>

      <div className="qalb-donut-legend">
        {ALL_MOODS.filter((m) => counts[m] > 0).map((m) => (
          <div key={m} className="qalb-legend-row">
            <span className="qalb-legend-dot" style={{ background: MOOD_META[m].color }} />
            <span className="qalb-legend-name">{m}</span>
            <span className="qalb-legend-count">{counts[m]}</span>
            <div className="qalb-legend-bar-track">
              <div className="qalb-legend-bar-fill" style={{ width: `${(counts[m] / total) * 100}%`, background: MOOD_META[m].color }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   MOOD CARD
───────────────────────────────────────── */
const INTENSITY_STYLES = {
  Gentle:   { bg: "#eef6f0", color: "#167754", border: "#c0decb" },
  Moderate: { bg: "#fdf8ec", color: "#8c6d23", border: "#f0dfb5" },
  Heavy:    { bg: "#fdf2f0", color: "#a93226", border: "#f5c6cb" },
};

function MoodCard({ entry, index, compactDate = false }) {
  const meta = MOOD_META[entry.mood] || { emoji: "🙂", color: "#167754", bg: "#eef6f0", border: "#c0decb", label: entry.mood };
  const { date, time } = fmt(entry.timestamp?.seconds);
  const intensityStyle = INTENSITY_STYLES[entry.note];

  return (
    <div className="qalb-mood-card" style={{ animationDelay: `${Math.min(index, 8) * 0.035}s` }}>
      <div className="qalb-mood-accent" style={{ background: meta.color }} />
      <div className="qalb-mood-bubble" style={{ background: meta.bg, border: `1px solid ${meta.border}` }}>
        <span className="qalb-mood-emoji">{meta.emoji}</span>
      </div>
      <div className="qalb-mood-body">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
            <span className="qalb-mood-name" style={{ color: meta.color }}>{meta.label}</span>
            {intensityStyle && (
              <span style={{
                padding: "2px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700,
                background: intensityStyle.bg, color: intensityStyle.color, border: `1px solid ${intensityStyle.border}`,
              }}>
                {entry.note}
              </span>
            )}
            {meta.core && (
              <span style={{ fontSize: 10.5, color: "#718276", fontStyle: "italic" }}>
                · {meta.core}
              </span>
            )}
          </div>
          {compactDate && time && (
            <span className="qalb-mood-time-badge">{time}</span>
          )}
        </div>
        {!compactDate && (
          <div className="qalb-mood-time-row">
            <IconClock />
            <span className="qalb-mood-date">{date}</span>
            {time && <span className="qalb-mood-time-badge">{time}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   JOURNAL CARD
───────────────────────────────────────── */
function JournalCard({ journal, index, onOpenReflection, compactDate = false }) {
  const [expanded, setExpanded] = useState(false);
  const isDua = journal.content?.startsWith("🤲 Closing Du‘ā’:");
  const displayContent = isDua
    ? journal.content.replace(/^🤲 Closing Du‘ā’:\s*/, "")
    : journal.content;
  const isLong = displayContent?.length > 180;
  const preview = isLong && !expanded ? displayContent.slice(0, 180) + "…" : displayContent;
  const { date, time } = fmt(journal.timestamp?.seconds);

  return (
    <article
      className="qalb-journal-card"
      style={{
        animationDelay: `${Math.min(index, 8) * 0.035}s`,
        ...(isDua ? { background: "#f7fbf6", borderColor: "#cde2ce" } : {}),
      }}
    >
      <div className="qalb-card-top-rule" />
      <div className="qalb-card-meta">
        <div className="qalb-card-date-row">
          <IconClock />
          <span className="qalb-card-date">{compactDate ? (time || "Saved") : date}</span>
          {!compactDate && <span className="qalb-card-time">{time}</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {isDua ? (
            <span style={{
              padding: "3px 9px", borderRadius: 999, background: "#eef6f0",
              border: "1px solid #bfdeca", color: "#167754", fontSize: 10.5, fontWeight: 700,
            }}>
              🤲 Du‘ā’
            </span>
          ) : (
            <span style={{
              padding: "3px 9px", borderRadius: 999, background: "#f4f7f3",
              border: "1px solid #dce5da", color: "#4d6356", fontSize: 10.5, fontWeight: 600,
            }}>
              ✎ Journal
            </span>
          )}
          {journal.mood && <span className="qalb-card-mood-badge">{journal.mood}</span>}
        </div>
      </div>

      <p
        className="qalb-card-content"
        style={isDua ? { fontFamily: "'DM Sans', sans-serif", fontStyle: "italic", fontWeight: 500, color: "#123825" } : undefined}
      >
        {preview}
      </p>
      {isLong && (
        <button className="qalb-card-expand" onClick={() => setExpanded((e) => !e)}>
          {expanded ? "Show less" : "Read more"}
        </button>
      )}

      {journal.reflection && (
        <div className="qalb-card-reflection">
          <button
            type="button"
            onClick={() => onOpenReflection(journal)}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6, border: "none",
              background: "transparent", padding: 0, cursor: "pointer",
              color: "#167754", fontSize: 11.5, fontWeight: 700, letterSpacing: "0.04em",
            }}
          >
            <IconStar />
            <span>View reflection ↗</span>
          </button>
        </div>
      )}
    </article>
  );
}

/* ─────────────────────────────────────────
   SEARCH INPUT WITH CLEAR BUTTON
───────────────────────────────────────── */
function SearchBar({ value, onChange, placeholder }) {
  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
      <span style={{ position: "absolute", left: 13, display: "flex", pointerEvents: "none" }}>
        <IconSearch />
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="qalb-search-input"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="qalb-search-clear"
        >
          ✕
        </button>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────
   MAIN UNIFIED HISTORY PAGE
───────────────────────────────────────── */
export default function HistoryPage({ user, initialTab = "moods" }) {
  const location = useLocation();
  const rawTab = location.state?.initialTab || initialTab;
  const resolvedInitialTab = rawTab === "journals" ? "journals" : "moods";

  const [activeTab, setActiveTab] = useState(resolvedInitialTab);
  const [timeframe, setTimeframe] = useState("all"); // "all" | "7d" | "30d"
  const [moods, setMoods] = useState([]);
  const [journals, setJournals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // Mood filters
  const [moodFilter, setMoodFilter] = useState("All");
  const [coreFilter, setCoreFilter] = useState("All");

  // Journal filters
  const [journalFilter, setJournalFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeJournalModal, setActiveJournalModal] = useState(null);
  const [overviewOpen, setOverviewOpen] = useState(true);

  useEffect(() => {
    if (location.state?.initialTab) {
      setActiveTab(location.state.initialTab);
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, location.state]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    (async () => {
      try {
        const [moodData, journalData] = await Promise.all([
          getUserMoods(user.uid),
          getUserJournals(user.uid),
        ]);
        setMoods(moodData.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)));
        setJournals(journalData.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, reloadKey]);

  /* Timeframe-scoped collections */
  const scopedMoods = useMemo(
    () => moods.filter((m) => withinTimeframe(m.timestamp?.seconds, timeframe)),
    [moods, timeframe]
  );
  const scopedJournals = useMemo(
    () => journals.filter((j) => withinTimeframe(j.timestamp?.seconds, timeframe)),
    [journals, timeframe]
  );

  const q = searchQuery.trim().toLowerCase();

  /* Active days in the last 7 days */
  const activeDays7d = useMemo(() => {
    const days = new Set();
    moods.forEach((m) => {
      if (withinTimeframe(m.timestamp?.seconds, "7d")) days.add(dayKey(m.timestamp?.seconds));
    });
    journals.forEach((j) => {
      if (withinTimeframe(j.timestamp?.seconds, "7d")) days.add(dayKey(j.timestamp?.seconds));
    });
    return days.size;
  }, [moods, journals]);

  /* Mood derived data */
  const visibleMoods = scopedMoods.filter((m) => {
    if (coreFilter !== "All" && MOOD_META[m.mood]?.core !== coreFilter) return false;
    if (moodFilter !== "All" && m.mood !== moodFilter) return false;
    if (q) {
      const hay = `${m.mood || ""} ${MOOD_META[m.mood]?.label || ""} ${m.note || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const coreCounts = CORE_MOOD_STATES.map((core) => ({
    ...core,
    count: scopedMoods.filter((e) => MOOD_META[e.mood]?.core === core.id).length,
  })).filter((c) => c.count > 0);
  const topCore = [...coreCounts].sort((a, b) => b.count - a.count)[0] || null;
  const heavyCount = scopedMoods.filter((e) => e.note === "Heavy").length;
  const presentMoods = ALL_MOODS.filter((m) => scopedMoods.some((e) => e.mood === m));
  const groupedMoods = useMemo(() => groupByMonthAndDay(visibleMoods), [visibleMoods]);

  /* Journal derived data */
  const totalDuas = scopedJournals.filter((j) => j.content?.startsWith("🤲 Closing Du‘ā’:")).length;
  const totalReflected = scopedJournals.filter((j) => j.reflection).length;
  const visibleJournals = scopedJournals.filter((j) => {
    if (journalFilter === "with-reflection" && !j.reflection) return false;
    if (journalFilter === "duas" && !j.content?.startsWith("🤲 Closing Du‘ā’:")) return false;
    if (q) {
      const hay = `${j.content || ""} ${j.reflection || ""} ${j.mood || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const groupedJournals = useMemo(() => groupByMonthAndDay(visibleJournals), [visibleJournals]);

  const totalCount = moods.length + journals.length;
  const hasMoodFilters = moodFilter !== "All" || coreFilter !== "All";
  const hasAnyFilters = timeframe !== "all" || Boolean(q) || hasMoodFilters || journalFilter !== "all";

  const resetFilters = () => {
    setTimeframe("all");
    setSearchQuery("");
    setMoodFilter("All");
    setCoreFilter("All");
    setJournalFilter("all");
  };

  return (
    <>
      <style>{HISTORY_STYLES}</style>

      <div className="qalb-root">
        <div className="qalb-bg-pattern" />
        <div className="qalb-glow" />

        <div className="qalb-app">
          {/* ── TOP UTILITY BAR ── */}
          <AppTopBar landingUrl={getLandingUrl()} user={user} logout={logout} />

          {/* ── HEADER ── */}
          <header className="qalb-h-header">
            <div className="qalb-rule-row">
              <div className="qalb-rule" />
              <svg width="24" height="24" viewBox="0 0 28 28">
                <path d="M14 3C8.5 3 4 7.5 4 13s4.5 10 10 10c-3 0-5-2.5-5-5.5 0-4.5 3-7.5 5-8.5C11.5 8 9 9 7 11 8.5 5.5 11 3 14 3z" fill="#167754" opacity="0.9"/>
                <circle cx="19" cy="6" r="1.5" fill="#a48a49" opacity="0.8"/>
              </svg>
              <div className="qalb-rule" />
            </div>
            <p className="qalb-h-eyebrow">Your heart’s archive</p>
            <h1 className="qalb-h-title">Mood & Journal History</h1>
            <p className="qalb-h-subtitle">
              {loading
                ? "Loading your journey…"
                : `${moods.length} mood${moods.length !== 1 ? "s" : ""} · ${journals.length} journal${journals.length !== 1 ? "s" : ""}`}
            </p>
            {!loading && totalCount > 0 && (
              <TabAyahBanner
                arabic={activeTab === "journals" ? "وَلْتَنظُرْ نَفْسٌ مَّا قَدَّمَتْ لِغَدٍ" : "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ"}
                translation={activeTab === "journals"
                  ? "Let every soul look to what it has sent forth for tomorrow."
                  : "Verily, in the remembrance of Allah do hearts find rest."}
                reference={activeTab === "journals" ? "Surah Al-Hashr 59:18" : "Surah Ar-Ra'd 13:28"}
              />
            )}

            {!loading && totalCount > 0 && (
              <div className="qalb-stat-strip" aria-label="History summary">
                <div className="qalb-stat">
                  <span className="qalb-stat-num">{moods.length}</span>
                  <span className="qalb-stat-label">Moods</span>
                </div>
                <div className="qalb-stat">
                  <span className="qalb-stat-num">{journals.length}</span>
                  <span className="qalb-stat-label">Journals</span>
                </div>
                <div className="qalb-stat qalb-stat-accent">
                  <span className="qalb-stat-num">{activeDays7d}<span className="qalb-stat-unit">/7</span></span>
                  <span className="qalb-stat-label">Active days</span>
                </div>
              </div>
            )}
          </header>

          {/* ── STICKY SEGMENTED CONTROL + TIMEFRAME ── */}
          <div className="qalb-sticky-bar">
            <div className="qalb-segmented" role="tablist" aria-label="History view">
              {[
                { id: "moods", label: `Moods (${scopedMoods.length})` },
                { id: "journals", label: `Journals (${scopedJournals.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={activeTab === t.id}
                  className={`qalb-seg-btn${activeTab === t.id ? " active" : ""}`}
                  onClick={() => { setActiveTab(t.id); setSearchQuery(""); }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {!loading && totalCount > 0 && (
              <div className="qalb-timeframe-row">
                <div style={{ display: "flex", gap: 6 }}>
                  {[
                    { id: "all", label: "All time" },
                    { id: "7d", label: "Last 7 days" },
                    { id: "30d", label: "Last 30 days" },
                  ].map((tf) => (
                    <button
                      key={tf.id}
                      type="button"
                      className={`qalb-tf-pill${timeframe === tf.id ? " active" : ""}`}
                      onClick={() => setTimeframe(tf.id)}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
                {hasAnyFilters && (
                  <button type="button" onClick={resetFilters} className="qalb-reset-link">
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ── LOADING ── */}
          {loading && (
            <div className="qalb-loading">
              {[0, 0.2, 0.4].map((d, i) => (
                <div key={i} className="qalb-loading-dot" style={{ animationDelay: `${d}s` }} />
              ))}
            </div>
          )}

          {/* ═══════════════════════════════════════
              TAB: MOODS
          ═══════════════════════════════════════ */}
          {!loading && activeTab === "moods" && (
            <>
              {scopedMoods.length > 0 && (
                <div className="qalb-chart-card">
                  <div className="qalb-card-top-rule" />
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                    <p className="qalb-chart-title" style={{ marginBottom: 0 }}>Heart Overview</p>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button
                        type="button"
                        className="qalb-pill-link"
                        aria-expanded={overviewOpen}
                        onClick={() => setOverviewOpen((o) => !o)}
                        style={{ border: "none", cursor: "pointer", background: "#f2f5f0", color: "#4d6356" }}
                      >
                        {overviewOpen ? "Hide" : "Show"}
                      </button>
                      <Link to="/" className="qalb-pill-link">+ Log state</Link>
                    </div>
                  </div>
                  {overviewOpen && (<>
                  {topCore && (
                    <div style={{ marginBottom: 16, padding: "10px 12px", borderRadius: 12, background: "#f8fbf7", border: "1px solid #e0e9dd", fontSize: 12.5, lineHeight: 1.5, color: "#2d4537" }}>
                      Most frequent state: <strong style={{ color: topCore.color }}>{topCore.emoji} {topCore.label} ({topCore.sub})</strong>
                      {heavyCount > 0 && <span style={{ color: "#687b6f" }}> · {heavyCount} heavy moment{heavyCount !== 1 ? "s" : ""}</span>}
                    </div>
                  )}
                  <MoodDonut moods={scopedMoods} />

                  {coreCounts.length > 0 && (
                    <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid #edf1ea" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#718276" }}>
                          Filter by Core State
                        </span>
                        {hasMoodFilters && (
                          <button
                            type="button"
                            onClick={() => { setCoreFilter("All"); setMoodFilter("All"); }}
                            className="qalb-reset-link"
                          >
                            Show all ({scopedMoods.length})
                          </button>
                        )}
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {coreCounts.map((core) => {
                          const active = coreFilter === core.id;
                          return (
                            <button
                              key={core.id}
                              type="button"
                              onClick={() => { setCoreFilter(active ? "All" : core.id); setMoodFilter("All"); }}
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 11px",
                                borderRadius: 999, background: active ? core.color : core.bg,
                                border: `1px solid ${active ? core.color : core.border}`,
                                color: active ? "#ffffff" : core.color, fontSize: 11, fontWeight: 600, cursor: "pointer",
                              }}
                            >
                              <span>{core.emoji}</span>
                              <span>{core.label}</span>
                              <span style={{ opacity: 0.85 }}>({core.count})</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  </>)}
                </div>
              )}

              {scopedMoods.length > 0 && (
                <div style={{ padding: "0 20px 12px" }}>
                  <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search moods…" />
                  {q && (
                    <p style={{ margin: "8px 4px 0", fontSize: 11, fontWeight: 600, color: "#718276" }}>
                      {visibleMoods.length} of {scopedMoods.length} moods
                    </p>
                  )}
                </div>
              )}

              {scopedMoods.length > 0 && (
                <div className="qalb-chip-row">
                  <button
                    className={`qalb-chip${moodFilter === "All" && coreFilter === "All" ? " active" : ""}`}
                    onClick={() => { setMoodFilter("All"); setCoreFilter("All"); }}
                  >
                    All
                  </button>
                  {presentMoods.map((m) => (
                    <button
                      key={m}
                      className={`qalb-chip${moodFilter === m ? " active" : ""}`}
                      style={moodFilter === m ? { borderColor: MOOD_META[m].border, color: MOOD_META[m].color, background: MOOD_META[m].bg } : {}}
                      onClick={() => { setMoodFilter(moodFilter === m ? "All" : m); setCoreFilter("All"); }}
                    >
                      {MOOD_META[m].emoji} {m}
                    </button>
                  ))}
                </div>
              )}

              {visibleMoods.length === 0 ? (
                <div className="qalb-empty">
                  <IconEmpty />
                  <p className="qalb-empty-title">
                    {moods.length > 0 ? "No moods match this filter" : "No moods recorded yet"}
                  </p>
                  <p className="qalb-empty-sub">
                    {moods.length > 0
                      ? "Try clearing your mood filter or expanding the timeframe."
                      : "Log how your heart feels on the Home page."}
                  </p>
                  {moods.length > 0 ? (
                    <button type="button" onClick={resetFilters} className="qalb-empty-btn" style={{ border: "none", cursor: "pointer" }}>
                      Show all moods
                    </button>
                  ) : (
                    <Link to="/" className="qalb-empty-btn">Log your first mood</Link>
                  )}
                </div>
              ) : (
                <div className="qalb-timeline">
                  {groupedMoods.map((mGroup) => (
                    <div key={mGroup.month} className="qalb-month-group">
                      <div className="qalb-month-label">
                        <span>{mGroup.month}</span>
                        <span className="qalb-month-line" />
                        <span className="qalb-month-count">{mGroup.count}</span>
                      </div>
                      {mGroup.days.map((day) => (
                        <div key={day.key} className="qalb-day-block">
                          <div className="qalb-day-header">
                            <span className="qalb-day-dot" />
                            <span className="qalb-day-title">{day.heading}</span>
                            <span className="qalb-day-count">{day.items.length} mood{day.items.length !== 1 ? "s" : ""}</span>
                          </div>
                          <div className="qalb-day-rail">
                            {day.items.map((m, i) => (
                              <MoodCard key={m.id || i} entry={m} index={i} compactDate />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ═══════════════════════════════════════
              TAB: JOURNALS
          ═══════════════════════════════════════ */}
          {!loading && activeTab === "journals" && (
            <>
              {scopedJournals.length > 0 && (
                <div style={{
                  position: "relative", overflow: "hidden", margin: "4px 20px 14px", padding: "18px 18px 16px",
                  borderRadius: 20, background: "#ffffff", border: "1px solid #e2e9df",
                  boxShadow: "0 4px 20px rgba(29, 49, 41, 0.04)",
                }}>
                  <div className="qalb-card-top-rule" />
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: "#167754" }}>
                      Journal Overview
                    </span>
                    <Link to="/journal" style={{ fontSize: 11, fontWeight: 700, color: "#167754", textDecoration: "none", padding: "4px 10px", borderRadius: 999, background: "#eef6f0" }}>
                      + Write entry
                    </Link>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                    <div style={{ padding: "10px 8px", borderRadius: 12, background: "#f8fbf7", border: "1px solid #e3ebe1", textAlign: "center" }}>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontVariantNumeric: "tabular-nums", fontSize: 20, fontWeight: 800, color: "#071b12", letterSpacing: "-0.02em" }}>{scopedJournals.length}</div>
                      <div style={{ fontSize: 10.5, color: "#586b61", fontWeight: 600 }}>Entries</div>
                    </div>
                    <div style={{ padding: "10px 8px", borderRadius: 12, background: "#eef6f0", border: "1px solid #cde0ce", textAlign: "center" }}>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontVariantNumeric: "tabular-nums", fontSize: 20, fontWeight: 800, color: "#058554", letterSpacing: "-0.02em" }}>{totalReflected}</div>
                      <div style={{ fontSize: 10.5, color: "#058554", fontWeight: 600 }}>Reflected</div>
                    </div>
                    <div style={{ padding: "10px 8px", borderRadius: 12, background: "#fdf8ec", border: "1px solid #f0dfb5", textAlign: "center" }}>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontVariantNumeric: "tabular-nums", fontSize: 20, fontWeight: 800, color: "#8c6d23", letterSpacing: "-0.02em" }}>{totalDuas}</div>
                      <div style={{ fontSize: 10.5, color: "#8c6d23", fontWeight: 600 }}>Du‘ā’s</div>
                    </div>
                  </div>
                </div>
              )}

              {scopedJournals.length > 0 && (
                <div style={{ padding: "0 20px 10px" }}>
                  <div style={{ marginBottom: 10 }}>
                    <SearchBar
                      value={searchQuery}
                      onChange={setSearchQuery}
                      placeholder="Search your journal entries or Du‘ā’s…"
                    />
                  </div>
                  <div className="qalb-filter-row" style={{ padding: 0, alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button className={`qalb-filter-btn${journalFilter === "all" ? " active" : ""}`} onClick={() => setJournalFilter("all")}>
                        All
                      </button>
                      <button className={`qalb-filter-btn${journalFilter === "with-reflection" ? " active" : ""}`} onClick={() => setJournalFilter("with-reflection")}>
                        ✦ Reflected
                      </button>
                      <button className={`qalb-filter-btn${journalFilter === "duas" ? " active" : ""}`} onClick={() => setJournalFilter("duas")}>
                        🤲 Du‘ā’s
                      </button>
                    </div>
                    {(q || journalFilter !== "all") && (
                      <span style={{ fontSize: 11, color: "#718276", fontWeight: 600 }}>
                        {visibleJournals.length}/{scopedJournals.length}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {visibleJournals.length === 0 ? (
                <div className="qalb-empty">
                  <IconEmpty />
                  <p className="qalb-empty-title">
                    {journals.length > 0
                      ? "No matching journal entries"
                      : journalFilter === "with-reflection"
                        ? "No reflected entries yet"
                        : "No journal entries yet"}
                  </p>
                  <p className="qalb-empty-sub">
                    {journals.length > 0
                      ? "Try clearing your search or switching filters."
                      : "Your heart has much to say — begin writing today."}
                  </p>
                  {journals.length > 0 ? (
                    <button type="button" onClick={resetFilters} className="qalb-empty-btn" style={{ border: "none", cursor: "pointer" }}>
                      Reset filters
                    </button>
                  ) : (
                    <Link to="/journal" className="qalb-empty-btn">Write your first entry</Link>
                  )}
                </div>
              ) : (
                <div className="qalb-timeline">
                  {groupedJournals.map((mGroup) => (
                    <div key={mGroup.month} className="qalb-month-group">
                      <div className="qalb-month-label">
                        <span>{mGroup.month}</span>
                        <span className="qalb-month-line" />
                        <span className="qalb-month-count">{mGroup.count}</span>
                      </div>
                      {mGroup.days.map((day) => (
                        <div key={day.key} className="qalb-day-block">
                          <div className="qalb-day-header">
                            <span className="qalb-day-dot" />
                            <span className="qalb-day-title">{day.heading}</span>
                            <span className="qalb-day-count">{day.items.length} entr{day.items.length !== 1 ? "ies" : "y"}</span>
                          </div>
                          <div className="qalb-day-rail">
                            {day.items.map((j, i) => (
                              <JournalCard key={j.id || i} journal={j} index={i} onOpenReflection={setActiveJournalModal} compactDate />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          <div style={{ marginTop: 18 }}>
            <SanctuaryLock
              user={user}
              onUnlocked={() => setReloadKey((k) => k + 1)}
              onLocked={() => setReloadKey((k) => k + 1)}
            />
          </div>
        </div>

        {/* ── POP-OUT REFLECTION MODAL ── */}
        <ReflectionModal
          isOpen={Boolean(activeJournalModal)}
          onClose={() => setActiveJournalModal(null)}
          mood={activeJournalModal?.mood}
          date={activeJournalModal ? fmt(activeJournalModal.timestamp?.seconds).date : ""}
          time={activeJournalModal ? fmt(activeJournalModal.timestamp?.seconds).time : ""}
          text={activeJournalModal?.reflection}
          journalContent={activeJournalModal?.content || ""}
        />

        {/* ── BOTTOM NAV ── */}
        <BottomNav />
      </div>
    </>
  );
}

const HISTORY_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=DM+Sans:wght@400;500;600;700&display=swap');
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: #f5f7f0; color: #1d3129; font-family: 'DM Sans', sans-serif; -webkit-font-smoothing: antialiased; }
  .qalb-root { min-height: 100vh; position: relative; background: #f5f7f0; overflow-x: hidden; padding-bottom: 100px; }
  .qalb-bg-pattern { position: fixed; inset: 0; pointer-events: none; z-index: 0; opacity: 0.04; background-image: radial-gradient(circle at 20% 20%, #167754 1px, transparent 1px), radial-gradient(circle at 80% 80%, #a48a49 1px, transparent 1px); background-size: 36px 36px; }
  .qalb-glow { position: fixed; top: -15%; left: 50%; transform: translateX(-50%); width: 650px; height: 420px; background: radial-gradient(ellipse, rgba(22,119,84,0.08) 0%, transparent 70%); pointer-events: none; z-index: 0; }
  .qalb-app { position: relative; z-index: 1; max-width: 480px; margin: 0 auto; }

  .qalb-h-header { padding: 24px 20px 14px; text-align: center; }
  .qalb-rule-row { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
  .qalb-rule { flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(22,119,84,0.28), transparent); }
  .qalb-h-eyebrow { font-size: 10px; font-weight: 700; letter-spacing: 0.24em; text-transform: uppercase; color: #167754; margin: 0 0 4px; }
  .qalb-h-title { font-family: 'DM Sans', sans-serif; font-size: 28px; font-weight: 800; letter-spacing: -0.035em; color: #071b12; margin: 0 0 6px; }
  .qalb-h-subtitle { font-size: 13px; color: #586b61; margin: 0; }

  .qalb-sticky-bar { position: sticky; top: 0; z-index: 20; padding: 10px 20px 12px; background: rgba(245, 247, 240, 0.98); border-bottom: 1px solid rgba(215, 226, 214, 0.55); margin-bottom: 12px; }
  .qalb-segmented { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px; padding: 4px; border-radius: 14px; background: #e8efe7; border: 1px solid #d7e2d6; }
  .qalb-seg-btn { padding: 9px 8px; border-radius: 11px; border: none; background: transparent; color: #586b61; font-family: 'DM Sans', sans-serif; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s ease; }
  .qalb-seg-btn.active { background: #ffffff; color: #167754; font-weight: 700; box-shadow: 0 2px 8px rgba(29,49,41,0.08); }

  .qalb-timeframe-row { display: flex; align-items: center; justify-content: space-between; margin-top: 9px; }
  .qalb-tf-pill { padding: 4px 11px; border-radius: 999px; border: 1px solid #dce5da; background: #ffffff; color: #586b61; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.18s ease; }
  .qalb-tf-pill.active { background: #167754; border-color: #167754; color: #ffffff; }
  .qalb-reset-link { background: none; border: none; padding: 0; font-family: 'DM Sans', sans-serif; font-size: 11px; font-weight: 700; color: #167754; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }

  .qalb-stat-btn { padding: 10px 8px; border-radius: 12px; border: 1px solid #e3ebe1; text-align: center; cursor: pointer; transition: transform 0.15s ease; }
  .qalb-stat-btn:hover { transform: translateY(-1px); }

  .qalb-search-input { width: 100%; padding: 10px 34px 10px 36px; border-radius: 999px; border: 1px solid #d8e2d5; background: #fafcf9; color: #1d3129; font-family: 'DM Sans', sans-serif; font-size: 13px; outline: none; transition: border-color 0.2s, background 0.2s; }
  .qalb-search-input:focus { border-color: #167754; background: #ffffff; }
  .qalb-search-clear { position: absolute; right: 10px; width: 22px; height: 22px; border-radius: 999px; border: none; background: #e3ebe1; color: #4d6356; font-size: 11px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; }

  .qalb-chart-card { position: relative; overflow: hidden; margin: 4px 20px 18px; padding: 20px; border-radius: 20px; background: #ffffff; border: 1px solid #e2e9df; box-shadow: 0 4px 20px rgba(29, 49, 41, 0.04); }
  .qalb-card-top-rule { position: absolute; top: 0; left: 10%; right: 10%; height: 1px; background: linear-gradient(90deg, transparent, rgba(22,119,84,0.35), transparent); }
  .qalb-chart-title { font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #167754; margin: 0 0 16px; }
  .qalb-donut-wrap { display: flex; align-items: center; gap: 18px; }
  .qalb-donut-legend { flex: 1; display: flex; flex-direction: column; gap: 8px; }
  .qalb-legend-row { display: flex; align-items: center; gap: 6px; font-size: 12px; }
  .qalb-legend-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .qalb-legend-name { color: #1d3129; width: 64px; font-weight: 600; font-size: 12px; }
  .qalb-legend-count { color: #586b61; width: 18px; text-align: right; font-size: 11.5px; font-weight: 600; }
  .qalb-legend-bar-track { flex: 1; height: 5px; border-radius: 99px; background: #edf1ea; overflow: hidden; }
  .qalb-legend-bar-fill { height: 100%; border-radius: 99px; transition: width 0.6s ease; }

  .qalb-chip-row { display: flex; gap: 7px; padding: 0 20px 18px; overflow-x: auto; scrollbar-width: none; }
  .qalb-chip-row::-webkit-scrollbar { display: none; }
  .qalb-chip { flex-shrink: 0; padding: 6px 14px; border-radius: 999px; border: 1.5px solid #e2e9df; background: #ffffff; color: #586b61; font-family: 'DM Sans', sans-serif; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 0.2s ease; white-space: nowrap; }
  .qalb-chip.active { background: #eef6f0; border-color: #167754; color: #167754; }

  .qalb-filter-row { display: flex; gap: 8px; padding: 0 20px 14px; }
  .qalb-filter-btn { padding: 6px 14px; border-radius: 999px; border: 1.5px solid #e2e9df; background: #ffffff; color: #586b61; font-family: 'DM Sans', sans-serif; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s ease; }
  .qalb-filter-btn.active { background: #eef6f0; border-color: #167754; color: #167754; }

  .qalb-timeline { padding: 0 20px; display: flex; flex-direction: column; gap: 20px; }
  .qalb-month-group { display: flex; flex-direction: column; gap: 12px; }
  .qalb-month-label { display: flex; align-items: center; gap: 10px; font-size: 10.5px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #5e7266; padding-left: 4px; }
  .qalb-month-line { flex: 1; height: 1px; background: linear-gradient(90deg, #d7e2d6, transparent); }
  .qalb-month-count { padding: 2px 8px; border-radius: 999px; background: #eaf0e8; color: #4d6356; font-size: 10px; letter-spacing: 0.04em; }

  .qalb-stat-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 14px; }
  .qalb-stat { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 6px; border-radius: 14px; background: #ffffff; border: 1px solid #e2e9df; box-shadow: 0 2px 10px rgba(29,49,41,0.03); }
  .qalb-stat-accent { background: #eef6f0; border-color: #cde0ce; }
  .qalb-stat-num { font-variant-numeric: tabular-nums; font-size: 19px; font-weight: 800; letter-spacing: -0.02em; color: #071b12; }
  .qalb-stat-accent .qalb-stat-num { color: #167754; }
  .qalb-stat-unit { font-size: 11px; font-weight: 600; color: #718276; margin-left: 1px; }
  .qalb-stat-label { font-size: 10.5px; font-weight: 600; color: #586b61; }
  .qalb-pill-link { font-size: 11px; font-weight: 700; color: #167754; text-decoration: none; padding: 4px 10px; border-radius: 999px; background: #eef6f0; font-family: 'DM Sans', sans-serif; }
  .qalb-pill-link:hover { background: #e2f0e6; }
  .qalb-seg-btn:focus-visible, .qalb-tf-pill:focus-visible, .qalb-chip:focus-visible, .qalb-filter-btn:focus-visible, .qalb-pill-link:focus-visible, .qalb-search-input:focus-visible, .qalb-card-expand:focus-visible { outline: 2px solid #167754; outline-offset: 2px; }
  .qalb-mood-card:hover, .qalb-journal-card:hover { border-color: #cfe0d1; }

  .qalb-day-block { display: flex; flex-direction: column; gap: 8px; }
  .qalb-day-header { display: flex; align-items: center; gap: 8px; padding: 2px 2px; }
  .qalb-day-dot { width: 8px; height: 8px; border-radius: 50%; background: #167754; box-shadow: 0 0 0 3px rgba(22, 119, 84, 0.14); flex-shrink: 0; }
  .qalb-day-title { font-family: 'DM Sans', sans-serif; font-size: 14.5px; font-weight: 700; letter-spacing: -0.02em; color: #071b12; }
  .qalb-day-count { margin-left: auto; font-size: 10.5px; font-weight: 600; color: #718276; }
  .qalb-day-rail { display: flex; flex-direction: column; gap: 10px; padding-left: 14px; margin-left: 3.5px; border-left: 1.5px solid #dce6db; }
  .qalb-mood-trail { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 12px; border-radius: 14px; background: #ffffff; border: 1px solid #e2e9df; box-shadow: 0 2px 10px rgba(29, 49, 41, 0.03); }
  .qalb-trail-pill { display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px; border-radius: 999px; border: 1px solid transparent; font-size: 11.5px; line-height: 1.2; }
  .qalb-today-reflect-link { display: inline-flex; align-items: center; justify-content: space-between; padding: 9px 13px; border-radius: 12px; background: #f3f8f4; border: 1px dashed #b9d5c0; color: #167754; font-size: 12px; font-weight: 600; text-decoration: none; transition: background 0.18s; }
  .qalb-today-reflect-link:hover { background: #e8f3eb; }

  .qalb-mood-card { position: relative; overflow: hidden; display: flex; align-items: center; gap: 14px; padding: 13px 16px 13px 18px; border-radius: 16px; background: #ffffff; border: 1px solid #e2e9df; box-shadow: 0 2px 12px rgba(29, 49, 41, 0.03); animation: cardIn 0.3s ease both; }
  .qalb-mood-accent { position: absolute; left: 0; top: 15%; bottom: 15%; width: 3.5px; border-radius: 0 3px 3px 0; opacity: 0.85; }
  .qalb-mood-bubble { width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .qalb-mood-emoji { font-size: 19px; }
  .qalb-mood-body { flex: 1; display: flex; flex-direction: column; gap: 4px; }
  .qalb-mood-name { font-family: 'DM Sans', sans-serif; font-size: 15.5px; font-weight: 700; letter-spacing: -0.02em; }
  .qalb-mood-time-row { display: flex; align-items: center; gap: 6px; }
  .qalb-mood-date { font-size: 12px; color: #586b61; }
  .qalb-mood-time-badge { font-size: 11px; color: #718276; background: #f2f5f0; padding: 2px 8px; border-radius: 99px; font-weight: 500; flex-shrink: 0; }

  .qalb-journal-card { position: relative; overflow: hidden; padding: 16px 18px; border-radius: 18px; background: #ffffff; border: 1px solid #e2e9df; box-shadow: 0 3px 16px rgba(29, 49, 41, 0.03); animation: cardIn 0.3s ease both; }
  .qalb-card-meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px; flex-wrap: wrap; }
  .qalb-card-date-row { display: flex; align-items: center; gap: 6px; }
  .qalb-card-date { font-size: 12px; color: #586b61; font-weight: 500; }
  .qalb-card-time { font-size: 11px; color: #718276; }
  .qalb-card-mood-badge { padding: 3px 9px; border-radius: 99px; background: #eef6f0; border: 1px solid #cce3d2; color: #167754; font-size: 11px; font-weight: 600; }
  .qalb-card-content { font-size: 14.5px; line-height: 1.7; color: #1d3129; margin: 0; white-space: pre-wrap; }
  .qalb-card-expand { background: none; border: none; padding: 6px 0 0; font-size: 12px; font-weight: 600; color: #167754; cursor: pointer; font-family: 'DM Sans', sans-serif; }
  .qalb-card-reflection { margin-top: 12px; padding-top: 10px; border-top: 1px solid #edf1ea; }

  @keyframes cardIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
  .qalb-loading { display: flex; justify-content: center; gap: 8px; padding: 60px 0; }
  .qalb-loading-dot { width: 8px; height: 8px; border-radius: 50%; background: #167754; animation: pulse 1.2s ease-in-out infinite; }
  @keyframes pulse { 0%, 100% { opacity: 0.2; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.1); } }

  .qalb-empty { text-align: center; padding: 48px 28px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .qalb-empty-title { font-family: 'DM Sans', sans-serif; font-size: 20px; font-weight: 800; letter-spacing: -0.03em; color: #071b12; margin: 4px 0 0; }
  .qalb-empty-sub { font-size: 13.5px; color: #586b61; margin: 0 0 8px; max-width: 280px; line-height: 1.6; }
  .qalb-empty-btn { padding: 11px 22px; border-radius: 12px; background: linear-gradient(135deg, #167754, #125c41); color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 700; box-shadow: 0 4px 16px rgba(22,119,84,0.25); }

  .qalb-nav { position: fixed; bottom: 0; left: 0; right: 0; z-index: 50; display: flex; justify-content: space-around; align-items: center; height: 68px; background: rgba(255, 255, 255, 0.98); border-top: 1px solid #e2e9df; padding: 0 8px max(8px, env(safe-area-inset-bottom)); max-width: 480px; margin: 0 auto; }
  .qalb-nav-item { display: flex; flex-direction: column; align-items: center; gap: 4px; text-decoration: none; font-size: 10.5px; font-weight: 600; color: #6b7d72; letter-spacing: 0.03em; padding: 6px 12px; border-radius: 12px; transition: color 0.2s; }
  .qalb-nav-item.active { color: #167754; }
`;
