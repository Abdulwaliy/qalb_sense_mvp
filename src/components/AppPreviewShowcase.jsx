import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { BrandLogo } from "./BrandLogo.jsx";

const TABS = [
  { id: "home",    label: "Home",     icon: "⌂" },
  { id: "journal", label: "Journal",  icon: "▤" },
  { id: "reflect", label: "Reflect",  icon: "✦" },
  { id: "history", label: "History+", icon: "◔" },
];

const APP_CAPABILITIES = [
  {
    id: "home",
    num: "01",
    tag: "Home · Check-In",
    title: "Sense the state of your heart",
    desc: "Move step-by-step from 5 overall states to 20 nuanced feelings, pick the intensity, and read the matched Ayah of the moment.",
  },
  {
    id: "journal",
    num: "02",
    tag: "Muhāsabah Studio",
    title: "Write or speak with guided prompts",
    desc: "Use mood-tailored prompts or tap Speak for voice-to-text, save privately on your account, or press Reflect for Qur’anic guidance.",
  },
  {
    id: "reflect",
    num: "03",
    tag: "Reflections",
    title: "Structured Qur’an & Authentic Sunnah Guidance",
    desc: "Explore an overview of your reflections, gain meaningful insights grounded in the Qur’an and authentic Sunnah, track the Sunnah practices you are working to cultivate, and save meaningful reflections as keepsakes.",
  },
  {
    id: "history",
    num: "04",
    tag: "History · Digest · Q&A",
    title: "Track your journey & ask Sunnah Q&A",
    desc: "Browse your Moods & Journals archive, open your 7-Day Heart & Learning Mirror, and ask questions anchored in verified Hadith.",
  },
];

export default function AppPreviewShowcase() {
  const [activeTab, setActiveTab] = useState("home");
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  const activeIdx = Math.max(0, APP_CAPABILITIES.findIndex((c) => c.id === activeTab));
  const activeCap = APP_CAPABILITIES[activeIdx];

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 820) setMobilePreviewOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMobilePreviewOpen(false);
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSelectStep = (tabId) => {
    setActiveTab(tabId);
    if (typeof window !== "undefined" && window.innerWidth <= 820) {
      setMobilePreviewOpen(true);
    }
  };

  const handleStep = (dir) => {
    const nextIdx = (activeIdx + dir + APP_CAPABILITIES.length) % APP_CAPABILITIES.length;
    setActiveTab(APP_CAPABILITIES[nextIdx].id);
  };

  const phoneSnapshotContent = (
    <div className="landing-phone-bezel">
      {/* Real App Top Utility Bar (Dashboard / JournalStudio / ReflectionHistory) */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
          borderBottom: "1px solid #e2e9df",
          background: "#f5f7f0",
          fontSize: 10.5,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ fontWeight: 700, color: "#058554" }} aria-hidden="true">←</span>
          <BrandLogo size={15} wordSize={12.5} innerFill="#f5f7f0" />
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: "#718276" }}>ahmad</span>
          <span style={{ background: "#ffffff", border: "1px solid #d5e0d5", borderRadius: 999, padding: "2px 8px", fontSize: 9.5, fontWeight: 600, color: "#586b61", textTransform: "uppercase" }}>
            Sign out
          </span>
        </div>
      </div>

      {/* App Screen Snapshot Body */}
      <div style={{ padding: "14px 14px 16px", minHeight: 416 }}>
        {/* ── 01. HOME (Dashboard.jsx) ── */}
        {activeTab === "home" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ textAlign: "center", paddingBottom: 2 }}>
                      <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "#167754" }}>
                        Bismillah
                      </div>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 19, fontWeight: 800, letterSpacing: "-0.03em", color: "#071b12", lineHeight: 1.15 }}>
                        Assalamu Alaykum
                      </div>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 500, color: "#4d685a", marginTop: 2 }}>
                        How is your qalb today?
                      </div>
                    </div>

                    {/* State of your heart (3-step flow from Dashboard.jsx) */}
                    <div style={{ padding: 12, borderRadius: 18, background: "#ffffff", border: "1px solid #e2e9df", boxShadow: "0 2px 10px rgba(29,49,41,0.03)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#1d3129" }}>♥ State of your heart</span>
                        <div style={{ display: "flex", gap: 4 }}>
                          <span style={{ width: 6, height: 6, borderRadius: 999, background: "#167754" }} />
                          <span style={{ width: 6, height: 6, borderRadius: 999, background: "#167754" }} />
                          <span style={{ width: 14, height: 6, borderRadius: 999, background: "#167754" }} />
                        </div>
                      </div>

                      <div style={{ fontSize: 10, fontWeight: 600, color: "#3d5446", marginBottom: 6 }}>
                        <span style={{ color: "#167754", fontWeight: 800, background: "#eef6f0", padding: "1px 6px", borderRadius: 999, marginRight: 5 }}>01</span>
                        Sense your overall state
                      </div>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 8 }}>
                        <span style={{ padding: "4px 7px", borderRadius: 9, background: "#fafcf9", border: "1px solid #dce5da", fontSize: 10, color: "#3d5446" }}>🌿 Uplifted</span>
                        <span style={{ padding: "4px 7px", borderRadius: 9, background: "#fafcf9", border: "1px solid #dce5da", fontSize: 10, color: "#3d5446" }}>🕊️ Grounded</span>
                        <span style={{ padding: "4px 7px", borderRadius: 9, background: "#eef6f0", border: "1.5px solid #167754", fontSize: 10, fontWeight: 700, color: "#167754" }}>🌧️ Heavy · Al-Qabḍ</span>
                        <span style={{ padding: "4px 7px", borderRadius: 9, background: "#fafcf9", border: "1px solid #dce5da", fontSize: 10, color: "#3d5446" }}>🕯️ Depleted</span>
                      </div>

                      <div style={{ padding: "8px 10px", borderRadius: 12, background: "#f8fbf7", border: "1px solid #d9e6d8", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5 }}>
                        <span style={{ color: "#6d5b7b", fontWeight: 700 }}>🍂 Discouraged (Ya’s)</span>
                        <div style={{ display: "flex", gap: 4 }}>
                          <span style={{ padding: "2px 7px", borderRadius: 999, background: "#ffffff", border: "1px solid #cce0ce", color: "#3a5445", fontSize: 9.5 }}>Gentle</span>
                          <span style={{ padding: "2px 7px", borderRadius: 999, background: "#167754", color: "#ffffff", fontSize: 9.5, fontWeight: 700 }}>Moderate</span>
                          <span style={{ padding: "2px 7px", borderRadius: 999, background: "#ffffff", border: "1px solid #cce0ce", color: "#3a5445", fontSize: 9.5 }}>Heavy</span>
                        </div>
                      </div>
                    </div>

                    {/* Ayah of the moment (Dashboard.jsx + AyahActions.jsx) */}
                    <div style={{ padding: 12, borderRadius: 18, background: "#ffffff", border: "1px solid #e2e9df" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: "#167754", background: "#eef6f0", padding: "2px 8px", borderRadius: 999 }}>
                          At-Tawbah &amp; Ar-Raḥmah
                        </span>
                        <span style={{ fontSize: 9.5, fontWeight: 700, color: "#167754", textTransform: "uppercase" }}>✓ Verified</span>
                      </div>
                      <div dir="rtl" lang="ar" style={{ fontFamily: "'Amiri', serif", fontSize: 17, fontWeight: 700, textAlign: "right", color: "#112117", marginBottom: 3 }}>
                        لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ
                      </div>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11.5, fontStyle: "italic", fontWeight: 500, color: "#2f4437", marginBottom: 7 }}>
                        “Do not despair of the mercy of Allah.” — Az-Zumar 39:53
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <span style={{ padding: "3px 9px", borderRadius: 999, border: "1px solid #cde0ce", fontSize: 10, fontWeight: 600, color: "#167754" }}>▶ Listen</span>
                        <span style={{ padding: "3px 9px", borderRadius: 999, border: "1px solid #dce4d8", fontSize: 10, fontWeight: 600, color: "#4b6154" }}>Read Tafsir</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── 02. JOURNAL (JournalStudio.jsx) ── */}
                {activeTab === "journal" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ textAlign: "center", paddingBottom: 2 }}>
                      <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "#167754" }}>
                        Muhāsabah Studio
                      </div>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 19, fontWeight: 800, letterSpacing: "-0.03em", color: "#071b12" }}>
                        Write &amp; Reflect
                      </div>
                      <div style={{ fontSize: 11, color: "#586b61" }}>
                        Pour your heart out privately, then receive Qur’ānic &amp; Sunnah guidance.
                      </div>
                    </div>

                    {/* Current Mood Context Bar */}
                    <div style={{ padding: "8px 10px", borderRadius: 14, background: "#ffffff", border: "1px solid #e2e9df", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 8.5, fontWeight: 700, textTransform: "uppercase", color: "#718276", whiteSpace: "nowrap" }}>Heart State:</span>
                        <span style={{ padding: "2px 7px", borderRadius: 999, background: "#eef6f0", border: "1px solid #bfdeca", color: "#167754", fontSize: 9.5, fontWeight: 600, whiteSpace: "nowrap" }}>
                          🍂 Discouraged · Moderate
                        </span>
                      </div>
                      <span style={{ border: "1px solid #d5e0d5", borderRadius: 999, padding: "2px 7px", fontSize: 8.5, fontWeight: 600, color: "#167754", whiteSpace: "nowrap", flexShrink: 0 }}>
                        Change mood
                      </span>
                    </div>

                    {/* Muhasabah Journal Card */}
                    <div style={{ padding: 12, borderRadius: 16, background: "#ffffff", border: "1px solid #e2e9df" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 6 }}>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#1d3129" }}>Muhāsabah Journal</div>
                          <div style={{ fontSize: 10, color: "#586b61" }}>Guided reflection for feeling discouraged</div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
                          <span style={{ padding: "3px 7px", borderRadius: 999, background: "#f2f7f3", border: "1px solid #cfe0d3", color: "#167754", fontSize: 9.5, fontWeight: 600, whiteSpace: "nowrap" }}>🎙 Speak</span>
                          <span style={{ fontSize: 9, fontWeight: 700, color: "#167754", whiteSpace: "nowrap" }}>HISTORY →</span>
                        </div>
                      </div>

                      <div style={{ fontSize: 9.5, color: "#718276", fontWeight: 600, marginBottom: 4 }}>
                        Gentle prompts for when you feel discouraged (tap to insert):
                      </div>
                      <div style={{ background: "#f4f8f3", border: "1px solid #d5e4d6", borderRadius: 12, padding: "5px 9px", fontSize: 10, color: "#1e4b36", marginBottom: 8 }}>
                        + Where do you feel like giving up, and what small effort can you still offer with Bismillah?
                      </div>

                      <div style={{ fontSize: 11.5, color: "#1d3129", lineHeight: 1.55, background: "#fafcf9", padding: "9px 11px", borderRadius: 12, border: "1.5px solid #dce5dc", marginBottom: 10 }}>
                        “I’ve been lagging behind in my prayers and feel discouraged before Allah, like I’m never doing enough…”
                      </div>

                      <div style={{ display: "flex", gap: 8 }}>
                        <span style={{ flex: 1, textAlign: "center", padding: "8px 6px", borderRadius: 12, border: "1.5px solid #dce5dc", background: "#ffffff", color: "#4d6356", fontSize: 11, fontWeight: 600 }}>
                          Save only
                        </span>
                        <span style={{ flex: 2, textAlign: "center", padding: "8px 6px", borderRadius: 12, background: "linear-gradient(135deg, #167754 0%, #125c41 100%)", color: "#ffffff", fontSize: 11.5, fontWeight: 700 }}>
                          ✦ Reflect
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── 03. REFLECT (ReflectionHistory.jsx + StructuredReflection.jsx) ── */}
                {activeTab === "reflect" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                    {/* Reflection Overview Card (exact ReflectionHistory.jsx lines 465-529) */}
                    <div style={{ padding: "11px 12px", borderRadius: 16, background: "#ffffff", border: "1px solid #e2e9df" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#167754" }}>
                          Reflection Overview
                        </span>
                        <span style={{ fontSize: 9.5, fontWeight: 700, color: "#167754", padding: "2px 8px", borderRadius: 999, background: "#eef6f0" }}>
                          + New reflection
                        </span>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, textAlign: "center" }}>
                        <div style={{ padding: "6px 4px", borderRadius: 10, background: "#f8fbf7", border: "1px solid #e3ebe1" }}>
                          <div style={{ fontFamily: "'DM Sans', sans-serif", fontVariantNumeric: "tabular-nums", fontSize: 15, fontWeight: 800, color: "#071b12" }}>9</div>
                          <div style={{ fontSize: 9.5, color: "#586b61", fontWeight: 600 }}>Reflections</div>
                        </div>
                        <div style={{ padding: "6px 4px", borderRadius: 10, background: "#eef6f0", border: "1px solid #cde0ce" }}>
                          <div style={{ fontFamily: "'DM Sans', sans-serif", fontVariantNumeric: "tabular-nums", fontSize: 15, fontWeight: 800, color: "#058554" }}>7</div>
                          <div style={{ fontSize: 9.5, color: "#058554", fontWeight: 600 }}>Practiced</div>
                        </div>
                        <div style={{ padding: "6px 4px", borderRadius: 10, background: "#fdf8ec", border: "1px solid #f0dfb5" }}>
                          <div style={{ fontFamily: "'DM Sans', sans-serif", fontVariantNumeric: "tabular-nums", fontSize: 15, fontWeight: 800, color: "#8c6d23" }}>4</div>
                          <div style={{ fontSize: 9.5, color: "#8c6d23", fontWeight: 600 }}>★ Saved</div>
                        </div>
                      </div>
                    </div>

                    {/* Exact ReflectionCard + StructuredReflection */}
                    <div style={{ padding: "11px 12px", borderRadius: 16, background: "#ffffff", border: "1px solid #e2e9df" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 10, color: "#586b61" }}>Tue, 1 Dec 2026 · 09:45 PM</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <span style={{ fontSize: 9.5, fontWeight: 600, padding: "2px 7px", borderRadius: 999, background: "#f5f2f7", border: "1px solid #dcd3e3", color: "#6d5b7b" }}>
                            Discouraged
                          </span>
                          <span style={{ fontSize: 13, color: "#b8871b", lineHeight: 1 }}>★</span>
                        </div>
                      </div>

                      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#167754", marginBottom: 5 }}>
                        ✦✦✦ Reflection
                      </div>

                      {/* 01 · Before Allah (State of the Qalb) */}
                      <div style={{ padding: "8px 10px", borderRadius: 10, background: "#fcfdfa", border: "1px solid #e6ede4", marginBottom: 6 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
                          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11.5, fontWeight: 700, color: "#071b12" }}>
                            <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 5px", borderRadius: 999, background: "#e8f3ea", color: "#167754", marginRight: 5 }}>01</span>
                            Before Allah (State of the Qalb)
                          </span>
                          <span style={{ fontSize: 8.5, fontWeight: 600, color: "#6c8073", textTransform: "uppercase" }}>Al-Qalb</span>
                        </div>
                        <div style={{ fontSize: 11, color: "#283c30", lineHeight: 1.45 }}>
                          Grieving over rushed prayers is a sign your heart is still alive and seeking Allah.
                        </div>
                      </div>

                      {/* 04 · Authentic Sunnah Action + Verified via SunnahSource */}
                      <div style={{ padding: "8px 10px", borderRadius: 10, background: "#fcfdfa", border: "1px solid #e6ede4", marginBottom: 6 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11.5, fontWeight: 700, color: "#071b12" }}>
                            <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 5px", borderRadius: 999, background: "#e8f3ea", color: "#167754", marginRight: 5 }}>04</span>
                            Authentic Sunnah Action
                          </span>
                          <span style={{ fontSize: 8.5, fontWeight: 600, color: "#6c8073", textTransform: "uppercase" }}>Verified Sunnah</span>
                        </div>
                        <div style={{ padding: "4px 7px", borderRadius: 7, background: "#f4f8f2", border: "1px solid #d5e4d4", fontSize: 9.5, fontWeight: 700, color: "#0d5f3f" }}>
                          ✓ Verified via SunnahSource · Sahih Muslim
                        </div>
                      </div>

                      {/* 05 · Qur'anic Anchor & Name of Allah */}
                      <div style={{ padding: "8px 10px", borderRadius: 10, background: "#f0f7ef", border: "1px solid #bfdeca", borderLeft: "3px solid #167754", marginBottom: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
                          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11.5, fontWeight: 700, color: "#071b12" }}>
                            <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 5px", borderRadius: 999, background: "#167754", color: "#ffffff", marginRight: 5 }}>05</span>
                            Qur’anic Anchor &amp; Name of Allah
                          </span>
                          <span style={{ fontSize: 8.5, fontWeight: 600, color: "#0d5f3f", textTransform: "uppercase" }}>Āyah &amp; Du‘ā’</span>
                        </div>
                        <div style={{ fontFamily: "'DM Sans', sans-serif", fontStyle: "italic", fontWeight: 500, fontSize: 11, color: "#123825" }}>
                          “Do not despair of the mercy of Allah…” · ✓ Verified · Surah 39:53
                        </div>
                      </div>

                      {/* Footer toggles matching ReflectionHistory.jsx lines 227-290 */}
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                        <span style={{ padding: "3px 9px", borderRadius: 999, border: "1px solid #167754", background: "#eef6f0", color: "#167754", fontSize: 10, fontWeight: 700 }}>
                          ✓ Sunnah step practiced
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          <span style={{ padding: "2px 6px", borderRadius: 999, border: "1px solid #167754", background: "#eef6f0", fontSize: 10 }}>👍</span>
                          <span style={{ padding: "2px 6px", borderRadius: 999, border: "1px solid #dce5da", background: "#ffffff", fontSize: 10, opacity: 0.55 }}>👎</span>
                          <span style={{ fontSize: 10, fontWeight: 600, color: "#167754", marginLeft: 2 }}>From journal ↗</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── 04. HISTORY, DIGEST & SUNNAH Q&A (HistoryPage.jsx + WeeklyDigest.jsx + SunnahQA.jsx) ── */}
                {activeTab === "history" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                    {/* HistoryPage.jsx Mood & Journal History card */}
                    <div style={{ padding: 11, borderRadius: 15, background: "#ffffff", border: "1px solid #e2e9df" }}>
                      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#167754", marginBottom: 2 }}>
                        Your heart’s archive
                      </div>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14.5, fontWeight: 800, letterSpacing: "-0.025em", color: "#071b12", marginBottom: 7 }}>
                        Mood &amp; Journal History
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, padding: 3, borderRadius: 10, background: "#e8efe7", border: "1px solid #d7e2d6", textAlign: "center", fontSize: 10.5, fontWeight: 700 }}>
                        <div style={{ padding: "5px 6px", borderRadius: 8, background: "#ffffff", color: "#167754" }}>Moods (14)</div>
                        <div style={{ padding: "5px 6px", color: "#586b61" }}>Journals (9)</div>
                      </div>
                    </div>

                    {/* WeeklyDigest.jsx 7-Day Heart & Learning Mirror */}
                    <div style={{ padding: 11, borderRadius: 15, background: "#ffffff", border: "1px solid #e2e9df" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                        <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#167754" }}>
                          Weekly Sanctuary Review
                        </span>
                        <span style={{ fontSize: 9.5, fontWeight: 700, color: "#167754", background: "#eef6f0", padding: "2px 7px", borderRadius: 999 }}>
                          🔒 Encrypted
                        </span>
                      </div>
                      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13.5, fontWeight: 800, letterSpacing: "-0.02em", color: "#071b12", marginBottom: 6 }}>
                        Your 7-Day Heart &amp; Learning Mirror
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, fontWeight: 700, color: "#1d3129", marginBottom: 4 }}>
                        <span>Weekly Istiqāmah Rhythm</span>
                        <span style={{ color: "#167754" }}>6 gentle touchpoints</span>
                      </div>
                      <div style={{ height: 5, borderRadius: 99, background: "#e9efe7", overflow: "hidden" }}>
                        <div style={{ width: "68%", height: "100%", borderRadius: 99, background: "#167754" }} />
                      </div>
                    </div>

                    {/* SunnahQA.jsx exact composer & source drawer preview */}
                    <div style={{ padding: 11, borderRadius: 15, background: "#ffffff", border: "1px solid #e2e9df" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                        <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#167754" }}>
                          Ask a question · Sunnah Q&amp;A
                        </span>
                        <span style={{ fontSize: 9.5, fontWeight: 600, padding: "2px 7px", borderRadius: 999, background: "#eef6f0", border: "1px solid #bfdeca", color: "#167754" }}>
                          🍂 Tailored to Discouraged
                        </span>
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: "#1d3129", marginBottom: 6, padding: "6px 9px", borderRadius: 9, background: "#f5f8f4", border: "1px solid #e2eae0" }}>
                        “How do I rebuild consistency when my heart feels sluggish in salah?”
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, color: "#0d5f3f", padding: "3px 8px", borderRadius: 999, background: "#eef6f0", border: "1px solid #cde0ce" }}>
                        ✓ Sahih al-Bukhari ▾
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Real App Bottom Nav */}
              <div
                role="tablist"
                aria-label="App snapshot screens"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  borderTop: "1px solid #dce5da",
                  background: "rgba(245, 247, 240, 0.98)",
                  padding: "7px 4px",
                }}
              >
                {TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2,
                        border: "none",
                        background: active ? "#e6f4ea" : "transparent",
                        borderRadius: 10,
                        color: active ? "#167754" : "#65776c",
                        fontSize: 9.2,
                        fontWeight: active ? 700 : 500,
                        cursor: "pointer",
                        textTransform: "uppercase",
                        padding: "4px 4px",
                      }}
                    >
                      <span style={{ fontSize: 14 }}>{tab.icon}</span>
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
    </div>
  );

  return (
    <section id="preview" className="landing-preview-section">
      <div className="landing-showcase-shell">
        <div className="landing-showcase-glow" aria-hidden="true" />

        {/* Section Header */}
        <div className="landing-showcase-header">
          <span className="landing-section-kicker" style={{ color: "#8de3b1" }}>
            Inside the App
          </span>
          <h2>
            Four quiet steps from <em>heavy to anchored.</em>
          </h2>
          <p>
            A faithful look at the actual QalbSense screens—from your daily heart check-in to reflections, history, and Sunnah Q&amp;A.
          </p>
        </div>

        {/* 2-Column Interactive Stage */}
        <div className="landing-showcase-grid">
          {/* Left: Interactive Step Cards + Quick Controls */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {APP_CAPABILITIES.map((cap) => {
              const isHighlighted = activeTab === cap.id;
              return (
                <button
                  key={cap.id}
                  type="button"
                  aria-pressed={isHighlighted}
                  onClick={() => handleSelectStep(cap.id)}
                  className={`landing-cap-card${isHighlighted ? " active" : ""}`}
                >
                  <div className="landing-cap-top">
                    <span className="landing-cap-pill">
                      {cap.num} · {cap.tag}
                    </span>
                    <span className="landing-cap-arrow" aria-hidden="true">
                      <span className="desktop-arrow-label">{isHighlighted ? "Viewing →" : "View →"}</span>
                      <span className="mobile-arrow-label">Preview screen ↗</span>
                    </span>
                  </div>
                  <div className="landing-cap-title">{cap.title}</div>
                  <p className="landing-cap-desc">{cap.desc}</p>
                </button>
              );
            })}

            <div className="landing-showcase-actions">
              <div className="landing-showcase-stepper" aria-label="Screen navigation controls">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="Previous app screen"
                >
                  ←
                </button>
                <span>{activeCap.num} / 04</span>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="Next app screen"
                >
                  →
                </button>
              </div>
              <Link className="landing-showcase-cta" to="/waitlist">
                Get Early Access <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          {/* Right: Sleek Bezel Phone Frame Showing Exact App Screens (inline on desktop; pop-out on mobile) */}
          <div className="landing-phone-stage">
            {phoneSnapshotContent}
          </div>
        </div>
      </div>

      {/* Mobile Step Snapshot Pop-Out */}
      {mobilePreviewOpen && createPortal(
        <div
          className="landing-phone-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`App snapshot: ${activeCap.title}`}
          onClick={() => setMobilePreviewOpen(false)}
        >
          <div className="landing-phone-modal-shell" onClick={(e) => e.stopPropagation()}>
            <div className="landing-phone-modal-bar">
              <span className="landing-phone-modal-badge">
                {activeCap.num} · {activeCap.tag}
              </span>
              <div className="landing-phone-modal-controls">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="Previous app screen"
                  className="landing-phone-modal-step"
                >
                  ←
                </button>
                <span className="landing-phone-modal-count">{activeCap.num} / 04</span>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="Next app screen"
                  className="landing-phone-modal-step"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePreviewOpen(false)}
                  aria-label="Close app snapshot"
                  className="landing-phone-modal-close"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="landing-phone-modal-body">
              {phoneSnapshotContent}
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
