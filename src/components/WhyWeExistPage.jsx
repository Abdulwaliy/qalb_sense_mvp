import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PublicFooter, PublicHeader } from "./PublicLayout.jsx";
import "./WhyWeExistPage.css";

const PRINCIPLES = [
  {
    title: "Education Comes First",
    body: "You cannot tend to a heart you do not understand. Structured Tazkiyat an-Nafs — learning how the heart softens, heals, and returns to Allah — sits at the center of everything we build.",
    closer: "Clarity before comfort.",
  },
  {
    title: "Rooted in Revelation",
    body: "No generic self-help dressed in Islamic words. Every essay, reflection, and answer returns to the Qur’ān, classical Tafsir, and authentic Sunnah — never issuing fatwas.",
    closer: "Authentic. Not borrowed.",
  },
  {
    title: "Protected as an Amanah",
    body: "What a believer writes in Muhasabah is sacred. Your journals are encrypted on your own device before storage, optional AI is always your choice, and there are strictly zero ads or trackers.",
    closer: "Trust is not a feature. It is the foundation.",
  },
  {
    title: "Steadiness Over Spikes",
    body: "Moments of inspiration come and go; ordinary days shape the heart. We are not building for fleeting highs or guilt-driven streaks — we are building for quiet, sustainable Istiqamah.",
    closer: "Real change compounds. It does not spike.",
  },
];

const HEART_NEEDS = [
  { text: "Understanding what weighs on the heart", tone: "dark" },
  { text: "Turning guilt into sincere tawbah", tone: "emerald" },
  { text: "Instant Islamic clarity when worry strikes", tone: "dark" },
  { text: "Learning Tazkiyah without overwhelm", tone: "emerald" },
  { text: "Building quiet, lasting Istiqamah", tone: "dark" },
];

export default function WhyWeExistPage() {
  const [activeHalf, setActiveHalf] = useState("core"); // "core" | "companion" (used on mobile toggle)

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="wwe-page">
      <PublicHeader spacer={false} />

      {/* ── 1. HERO & OPENING MANIFESTO ── */}
      <section className="wwe-hero">
        <div className="wwe-hero-inner">
          <div className="wwe-eyebrow">
            <span className="wwe-eyebrow-ar" lang="ar" dir="rtl">
              التَّزْكِيَة
            </span>
            <span>·</span>
            <span>Qalbin Saleem</span>
          </div>

          <h1>
            Why We <em>Exist</em>
          </h1>
          <h2 className="wwe-hero-sub">
            Structured Tazkiyah for Everyday Hearts — Not Passing Inspiration.
          </h2>

          <div className="wwe-manifesto">
            <p className="wwe-staccato">Quotes. Reels. Reminders. Threads.</p>
            <p>
              There has never been more Islamic content online — yet sincere hearts still feel
              anxious, distracted, and distant. Because inspiration without structure fades by
              morning.
            </p>
            <p>
              <strong>QalbSense</strong> is predominantly a space to{" "}
              <strong>learn Tazkiyat an-Nafs</strong> properly. Our companion app exists to carry
              that learning into the exact moment your heart feels heavy.
            </p>
          </div>

          <div className="wwe-hero-actions">
            <Link to="/blog" className="wwe-btn-primary">
              Start Learning Tazkiyah →
            </Link>
            <a href="#pillars" className="wwe-btn-secondary">
              How QalbSense Works ↓
            </a>
          </div>
        </div>
      </section>

      {/* ── 2. TWO HALVES: CORE EDUCATION + COMPANION APP ── */}
      <section className="wwe-halves" id="pillars">
        <div className="wwe-halves-inner">
          <div className="wwe-badge-wrap">
            <div className="wwe-sticker">
              Two Halves
              <span className="wwe-sticker-star" aria-hidden="true">
                *
              </span>
            </div>
            <p className="wwe-badge-sub">
              Structured <strong>education</strong> at the core. A quiet{" "}
              <strong>companion</strong> for the moment:
            </p>
          </div>

          {/* Mobile-only segmented toggle */}
          <div className="wwe-halves-toggle" role="tablist" aria-label="Switch between Core Education and Companion App">
            <button
              type="button"
              role="tab"
              aria-selected={activeHalf === "core"}
              className={`wwe-toggle-btn${activeHalf === "core" ? " is-active core" : ""}`}
              onClick={() => setActiveHalf("core")}
            >
              <span className="wwe-toggle-num">01</span>
              <span>The Core</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeHalf === "companion"}
              className={`wwe-toggle-btn${activeHalf === "companion" ? " is-active companion" : ""}`}
              onClick={() => setActiveHalf("companion")}
            >
              <span className="wwe-toggle-num">02</span>
              <span>The Companion</span>
            </button>
          </div>

          <div className={`wwe-halves-grid active-${activeHalf}`}>
            {/* Core: Education */}
            <article className={`wwe-half-card core${activeHalf === "core" ? " is-mobile-visible" : ""}`}>
              <div>
                <span className="wwe-half-tag">01 · The Core</span>
                <h3>Structured Tazkiyah Education</h3>
                <p className="wwe-half-desc">
                  The map. Unhurried essays and classical heart studies that teach you how the
                  heart softens, heals, and stays anchored to Allah.
                </p>
                <ul className="wwe-half-points">
                  <li>
                    <span className="wwe-half-dot" aria-hidden="true">
                      ✦
                    </span>
                    <span>Practical lessons on purifying the heart &amp; living by the Sunnah</span>
                  </li>
                  <li>
                    <span className="wwe-half-dot" aria-hidden="true">
                      ✦
                    </span>
                    <span>Rooted in the Qur’ān, classical Tafsir, and authentic Sunnah</span>
                  </li>
                  <li>
                    <span className="wwe-half-dot" aria-hidden="true">
                      ✦
                    </span>
                    <span>Open to read calmly at your own pace — before you even sign in</span>
                  </li>
                </ul>
              </div>
              <div className="wwe-half-footer">
                <Link to="/blog" className="wwe-half-link">
                  Explore Tazkiyah Blog →
                </Link>
                <button
                  type="button"
                  className="wwe-half-switch-hint"
                  onClick={() => setActiveHalf("companion")}
                >
                  Next: The Companion →
                </button>
              </div>
            </article>

            {/* Companion: In-the-Moment App */}
            <article className={`wwe-half-card companion${activeHalf === "companion" ? " is-mobile-visible" : ""}`}>
              <div>
                <span className="wwe-half-tag">02 · The Companion</span>
                <h3>In-the-Moment Sanctuary App</h3>
                <p className="wwe-half-desc">
                  For the road. When worry strikes at 2 a.m. or salah feels heavy, turn what you
                  feel into immediate, revelation-grounded Islamic steps.
                </p>
                <ul className="wwe-half-points">
                  <li>
                    <span className="wwe-half-dot" aria-hidden="true">
                      ✦
                    </span>
                    <span>Private on-device encrypted Muhasabah &amp; daily heart check-ins</span>
                  </li>
                  <li>
                    <span className="wwe-half-dot" aria-hidden="true">
                      ✦
                    </span>
                    <span>Optional Qur’ān &amp; Sunnah reflections and instant Q&amp;A</span>
                  </li>
                  <li>
                    <span className="wwe-half-dot" aria-hidden="true">
                      ✦
                    </span>
                    <span>Weekly Reflection to notice gentle patterns over the past seven days</span>
                  </li>
                </ul>
              </div>
              <div className="wwe-half-footer">
                <Link to="/waitlist" className="wwe-half-link">
                  Join the Companion Waitlist →
                </Link>
                <button
                  type="button"
                  className="wwe-half-switch-hint"
                  onClick={() => setActiveHalf("core")}
                >
                  ← Back to The Core
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ── 3. WHAT WE STAND BY (2x2 GRID) ── */}
      <section className="wwe-principles">
        <div className="wwe-principles-inner">
          <h2 className="wwe-section-title">What We Stand By</h2>
          <div className="wwe-principles-grid">
            {PRINCIPLES.map((item) => (
              <article className="wwe-principle-item" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                <p className="wwe-principle-closer">{item.closer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── 4. WHY IT MATTERS + THE STANDARD ── */}
      <section className="wwe-closing">
        <div className="wwe-mission-card">
          <div className="wwe-mission-head">
            <h2>Built for What Sincere Hearts Actually Need</h2>
          </div>
          <div className="wwe-mission-body">
            <div className="wwe-pill-cluster">
              {HEART_NEEDS.map((pill) => (
                <span className={`wwe-pill ${pill.tone}`} key={pill.text}>
                  {pill.text}
                </span>
              ))}
            </div>
            <p className="wwe-mission-summary">
              Not fleeting motivation. Not noisy feeds. <span>Structured, living Tazkiyah.</span>
            </p>
          </div>
        </div>

        <div className="wwe-closing-inner">
          <h2>
            <span>The</span> Standard
          </h2>
          <p>
            The Ummah does not need another noisy app competing for attention. It needs quiet,
            disciplined spaces where the heart is taught properly — and cared for honestly.
          </p>
          <p className="wwe-closing-cta-line">
            It begins with one quiet step — and{" "}
            <Link to="/blog" className="wwe-inline-cta">
              you.
            </Link>
          </p>

          <div className="wwe-closing-actions">
            <Link to="/blog" className="wwe-btn-primary">
              Start Learning Tazkiyah →
            </Link>
            <Link to="/waitlist" className="wwe-btn-secondary">
              Join the Waitlist
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter overlap />
    </div>
  );
}
