import { useState } from "react";
import { Link } from "react-router-dom";
import AppPreviewShowcase from "./AppPreviewShowcase.jsx";
import "./LandingPage.css";

function BrandMark() {
  return (
    <span className="landing-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" fill="none">
        <path d="M18 4.5 21.3 13l8.2-3.1-3.1 8.2 8.5 3.3-8.5 3.3 3.1 8.2-8.2-3.1L18 36l-3.3-8.2-8.2 3.1 3.1-8.2L1 19.4l8.5-3.3-3.1-8.2 8.2 3.1L18 4.5Z" />
        <circle cx="18" cy="19.4" r="5.1" />
      </svg>
    </span>
  );
}

const PSYCHOLOGY_TERMS = [
  // 1. Hero (#home) open zones (above Check-In shoulder & quiet pocket right of trust line / left of Ayah card)
  { ar: "القلب", en: "Al-Qalb", sub: "The Spiritual Heart", top: "1.48%", left: "50%", deg: "-2deg", type: "emerald" },
  { ar: "السكينة", en: "As-Sakīnah", sub: "Divine Tranquility", top: "11.75%", left: "38.5%", deg: "2.5deg", type: "gold" },
  // 2. Why Sincere Hearts Feel Exhausted (#why) heading corners
  { ar: "الفطرة", en: "Al-Fiṭrah", sub: "Primordial Pure State", top: "36.8%", left: "2%", deg: "-2deg", type: "gold" },
  { ar: "المراقبة", en: "Al-Murāqabah", sub: "Constant Divine Presence", top: "37.6%", right: "2%", deg: "2deg" },
  // 3. Our Approach (#approach) heading corners
  { ar: "التزكية", en: "At-Tazkiyah", sub: "Soul Purification", top: "51.5%", left: "2%", deg: "-2deg", type: "emerald" },
  { ar: "المحاسبة", en: "Al-Muḥāsabah", sub: "Mindful Self-Reckoning", top: "52.4%", right: "2%", deg: "2deg" },
  // 4. Privacy & Amanah (#privacy) heading corners
  { ar: "الإخلاص", en: "Al-Ikhlāṣ", sub: "Purity of Intention", top: "71.6%", left: "2%", deg: "-2deg", type: "gold" },
  { ar: "التوكل", en: "At-Tawakkul", sub: "Sacred Reliance on Allah", top: "72.4%", right: "2%", deg: "2deg", type: "emerald" },
];

const APPROACH_CONTRAST = [
  {
    mainstream: "Often centres on self-optimization, productivity, and personal achievement.",
    qalbsense: "Encourages sincere Muḥāsabah (self-accountability), humility, and reflection.",
  },
  {
    mainstream: "Rarely makes room for revelation and one’s relationship with Allah.",
    qalbsense: "Helps you navigate anxiety, guilt, and spiritual struggles while remaining mindful of Allah’s mercy.",
  },
  {
    mainstream: "Relies on generic affirmations and broad self-help principles.",
    qalbsense: "Draws religious guidance from the Qur’an, recognised Tafsir, and authenticated Hadith.",
  },
  {
    mainstream: "May prioritise engagement and monetisation over meaningful, private reflection.",
    qalbsense: "Designed with privacy and confidentiality at its core, treating your reflections as an Amānah (trust).",
  },
];

const HEART_CARDS = [
  {
    struggleTag: "Struggling with Worship",
    struggleTitle: "“I pray, but I long for deeper connection.”",
    struggleText:
      "Fajr feels difficult, your mind wanders in salah, and you miss the sweetness of closeness to Allah.",
    cureTag: "Heart Check-In",
    cureTitle: "Meet Allah where you are.",
    cureText:
      "Name what weighs on your heart, then explore a relevant Qur’anic Ayah and Tafsir before prayer.",
  },
  {
    struggleTag: "Spiritual Guilt",
    struggleTitle: "“I always feel I’m falling short.”",
    struggleText:
      "Regret and self-blame can turn sincere repentance into anxiety, making it difficult to move forward with hope.",
    cureTag: "Gentle Muḥāsabah",
    cureTitle: "Reflect honestly, without shame.",
    cureText:
      "Express your thoughts through voice or text and cultivate small, meaningful Sunnah practices.",
  },
  {
    struggleTag: "Unheard Emotions",
    struggleTitle: "“I want my faith and feelings understood together.”",
    struggleText:
      "You want space to express your struggles without separating your emotional wellbeing from your relationship with Allah.",
    cureTag: "Qur’an & Authentic Sunnah",
    cureTitle: "Emotional reflection rooted in revelation.",
    cureText:
      "Explore your emotions and spiritual concerns through guidance grounded in the Qur’an, Tafsir, and authentic Sunnah.",
  },
];

function LandingPage() {
  const [whyMode, setWhyMode] = useState("struggle");
  const [mobileCardIdx, setMobileCardIdx] = useState(0);
  const [donateNotice, setDonateNotice] = useState(false);
  const donateUrl = String(import.meta.env.VITE_DONATE_URL || "").trim();
  const isCure = whyMode === "cure";

  const stepFlashcard = (dir) => {
    setMobileCardIdx((prev) => (prev + dir + HEART_CARDS.length) % HEART_CARDS.length);
  };

  const handleFlashcardFlip = () => {
    if (typeof window !== "undefined" && window.innerWidth <= 820) {
      setWhyMode((prev) => (prev === "struggle" ? "cure" : "struggle"));
    }
  };

  return (
    <main className="landing-page">
      {/* ── SUBTLE BACKGROUND ISLAMIC PSYCHOLOGY TERMS ── */}
      <div className="landing-bg-terms" aria-hidden="true">
        {PSYCHOLOGY_TERMS.map((term, i) => (
          <div
            key={i}
            className={`landing-term-item ${term.type || ""}`}
            style={{
              top: term.top,
              left: term.left || "auto",
              right: term.right || "auto",
              transform: `rotate(${term.deg || "0deg"})`,
            }}
          >
            <span className="ar">{term.ar}</span>
            <span className="en">{term.en}</span>
            <span className="sub">{term.sub}</span>
          </div>
        ))}
      </div>

      {/* ── HEADER ── */}
      <header className="landing-header">
        <Link className="landing-brand" to="/" aria-label="QalbSense home">
          <BrandMark />
          <span>qalb<span className="landing-brand-accent">sense</span></span>
        </Link>
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#home">Home</a>
          <a href="#approach">Our Approach</a>
          <Link to="/blog">Tazkiyah Blog</Link>
          <a href="#privacy">Privacy</a>
        </nav>
        <Link className="landing-nav-cta" to="/waitlist">
          Join the Waitlist <span aria-hidden="true">→</span>
        </Link>
      </header>

      {/* ── 1. HERO ── */}
      <section className="landing-hero" id="home">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow">
            <span /> Islamic Heart &amp; Emotional Wellness
          </div>
          <h1>
            When your heart feels heavy,<br />
            <em>and you wish you were closer to Allah.</em>
          </h1>
          <div className="landing-hero-description">
            <p>
              You care deeply about your dīn, but some days, salah feels rushed, worship feels
              difficult, and you find yourself wishing you could do more. You want to reconnect
              with Allah, but sometimes you don’t know where to begin.
            </p>
            <p>
              <strong>QalbSense</strong> offers a quiet, private space to pause, put your feelings
              into words, and reflect on what weighs on your heart. Journal through text or voice,
              explore your emotions, and find gentle guidance rooted in the Qur’an and authentic Sunnah.
            </p>
          </div>
          <div className="landing-hero-actions">
            <Link className="landing-button landing-button-primary" to="/waitlist">
              Join the Waitlist <span aria-hidden="true">→</span>
            </Link>
            <a className="landing-text-link" href="#preview">See Inside the App ↓</a>
          </div>
          <p className="landing-privacy-note">
            Encrypted private storage · Optional AI reflection · Your choice
          </p>
        </div>

        {/* ── HERO APP SNAPSHOT ── */}
        <div className="landing-hero-art" aria-label="Snapshot of the QalbSense daily check-in">
          <div className="landing-art-halo" />
          <div className="landing-art-spark landing-art-spark-one">✳</div>
          <div className="landing-art-spark landing-art-spark-two">✦</div>

          <div className="landing-reminder-card">
            <span className="landing-reminder-icon">✧</span>
            <span>
              <strong>Prophetic Reminder</strong>
              <small>“In the body there is a piece of flesh: if sound, the whole body is sound... It is the Qalb.”</small>
            </span>
          </div>

          <div className="landing-checkin-card">
            <div className="landing-checkin-top">
              <span className="landing-mini-mark"><BrandMark /></span>
              <span>STATE OF YOUR HEART</span>
              <span className="landing-checkin-dots" aria-hidden="true">···</span>
            </div>
            <div className="landing-checkin-greeting">
              <span>Assalamu Alaykum</span>
              <h2>How is your qalb<br />today?</h2>
            </div>
            <div className="landing-mood-row" aria-hidden="true">
              <span><i>🌿</i><small>Uplifted</small></span>
              <span><i>🕊️</i><small>Grounded</small></span>
              <span className="landing-mood-selected"><i>🌧️</i><small>Heavy</small></span>
              <span><i>🕯️</i><small>Depleted</small></span>
            </div>
            <div className="landing-checkin-divider" />
            <div className="landing-note-preview">
              <span className="landing-note-icon">🎙️</span>
              <span>
                <strong>Muhāsabah Studio · Speak or Write</strong>
                <small>Guided prompts &amp; seal with Du‘ā’…</small>
              </span>
              <span className="landing-note-arrow">↗</span>
            </div>
            <div className="landing-checkin-footer">
              <span>✓ Verified Qur’ān · ▶ Listen · Read Tafsir</span>
              <span className="landing-footer-spark">✦</span>
            </div>
          </div>

          <div className="landing-verse-card">
            <span className="landing-verse-ornament" aria-hidden="true">۞</span>
            <span>
              “Surely in the remembrance of Allah do hearts find comfort.”
            </span>
            <small>Surah Ar-Ra’d 13:28</small>
          </div>
        </div>
      </section>

      {/* ── 2. INSIDE THE APP (SNAPSHOT + SUMMARY) ── */}
      <AppPreviewShowcase />

      {/* ── 3. WHY SINCERE HEARTS FEEL EXHAUSTED (INTERACTIVE PROBLEM / SOLUTION TOGGLE) ── */}
      <section className="landing-features landing-need" id="why">
        <div className="landing-section-heading" style={{ marginBottom: 26 }}>
          <span className="landing-section-kicker">Why Sincere Hearts Feel Exhausted</span>
          <h2>
            Wanting closeness to Allah—<br />
            <em>while your heart feels weighed down.</em>
          </h2>
          <p style={{ marginBottom: 22 }}>
            Switch below to see how QalbSense meets each heavy feeling with practical, faith-rooted relief.
          </p>

          {/* Interactive Struggle / Solution Toggle */}
          <div className="landing-why-toggle" role="tablist" aria-label="Toggle between heart struggles and QalbSense relief">
            <button
              type="button"
              role="tab"
              aria-selected={!isCure}
              className={!isCure ? "active" : ""}
              onClick={() => setWhyMode("struggle")}
            >
              🌧️ What Weighs Heavy
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isCure}
              className={isCure ? "active" : ""}
              onClick={() => setWhyMode("cure")}
            >
              🌿 How QalbSense Helps
            </button>
          </div>
        </div>

        <div className="landing-problem-grid">
          {HEART_CARDS.map((card, i) => (
            <article
              key={i}
              onClick={handleFlashcardFlip}
              className={`landing-problem-card${isCure ? " solution" : ""}${i === mobileCardIdx ? " mobile-active" : ""}`}
            >
              <div className="landing-problem-top">
                <span className="landing-problem-tag">
                  {isCure ? card.cureTag : card.struggleTag}
                </span>
                <span className="landing-flashcard-flip-hint" aria-hidden="true">
                  Tap to flip ↻
                </span>
              </div>
              <h3>{isCure ? card.cureTitle : card.struggleTitle}</h3>
              <p>{isCure ? card.cureText : card.struggleText}</p>
            </article>
          ))}
        </div>

        {/* Mobile Flashcard Navigation */}
        <div className="landing-flashcard-nav" aria-label="Flashcard navigation">
          <button
            type="button"
            className="landing-flashcard-step"
            onClick={() => stepFlashcard(-1)}
            aria-label="Previous card"
          >
            ←
          </button>
          <div className="landing-flashcard-dots" role="tablist" aria-label="Choose card">
            {HEART_CARDS.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === mobileCardIdx}
                aria-label={`Card ${i + 1} of ${HEART_CARDS.length}`}
                className={i === mobileCardIdx ? "active" : ""}
                onClick={() => setMobileCardIdx(i)}
              />
            ))}
          </div>
          <span className="landing-flashcard-count">
            {mobileCardIdx + 1} / {HEART_CARDS.length}
          </span>
          <button
            type="button"
            className="landing-flashcard-flip-btn"
            onClick={() => setWhyMode((prev) => (prev === "struggle" ? "cure" : "struggle"))}
          >
            {isCure ? "See Struggle" : "See Relief"} ↻
          </button>
          <button
            type="button"
            className="landing-flashcard-step"
            onClick={() => stepFlashcard(1)}
            aria-label="Next card"
          >
            →
          </button>
        </div>

        <p className="landing-why-footnote">
          {isCure ? (
            <strong>
              Rooted in the counsel of ʿUmar ibn al-Khaṭṭāb (<span lang="ar" dir="rtl">رضي الله عنه</span>): take account of yourself before you are taken to account. Muḥāsabah is an invitation to honest self-reflection, accountability, and a return to Allah, not a cycle of shame and despair.
            </strong>
          ) : (
            "Tap “How QalbSense Helps” above to see how each struggle turns into steady worship and relief."
          )}
        </p>
      </section>

      {/* ── 4. OUR APPROACH (ISLAMIC INTELLECTUAL HERITAGE & MAINSTREAM VS QALBSENSE) ── */}
      <section className="landing-foundation" id="approach">
        <div className="landing-foundation-inner">
          <div className="landing-foundation-copy">
            <span className="landing-section-kicker">Our Approach · Islamic Intellectual Heritage</span>
            <h2>Rooted in centuries of Islamic wisdom <em>on the human soul.</em></h2>
            <p>
              Long before psychology emerged as a modern academic discipline, Muslim scholars explored the complexities of the human soul, the intellect, emotions, and spiritual well-being. Scholars such as Imam al-Ghazali, Ibn Taymiyyah, Ibn al-Qayyim, and Abu Zayd al-Balkhi offered profound insights into the human condition, examining the relationship between the <em>‘Aql</em> (intellect), <em>Nafs</em> (self or soul), and <em>Qalb</em> (heart).
            </p>
            <p style={{ marginTop: 14 }}>
              QalbSense draws inspiration from this rich intellectual and spiritual heritage, bringing its enduring insights into a quiet, reflective daily companion grounded in the Qur’an and authentic Sunnah.
            </p>
          </div>

          <div className="landing-compare-shell">
            <div className="landing-compare-row landing-compare-head-row">
              <div className="landing-compare-cell head mainstream">
                <span className="landing-compare-badge muted">Mainstream Wellness</span>
                <h3>Well-being without a spiritual foundation</h3>
              </div>

              <div className="landing-compare-cell head qalbsense">
                <div className="landing-compare-accent" aria-hidden="true" />
                <span className="landing-compare-badge emerald">The QalbSense Approach</span>
                <h3>Reflection rooted in faith and the purification of the heart</h3>
              </div>
            </div>

            {APPROACH_CONTRAST.map((row, idx) => (
              <div className="landing-compare-row" key={idx}>
                <div className="landing-compare-cell mainstream">
                  <span className="landing-compare-icon muted" aria-hidden="true">—</span>
                  <span>{row.mainstream}</span>
                </div>
                <div className="landing-compare-cell qalbsense">
                  <span className="landing-compare-icon emerald" aria-hidden="true">✓</span>
                  <span>{row.qalbsense}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="landing-lineage-cta-wrap">
            <Link className="landing-lineage-cta" to="/blog">
              Explore Tazkiyah Journal (Blog) <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── 5. PRIVACY & AMANAH ── */}
      <section className="landing-trust" id="privacy">
        <div className="landing-section-heading">
          <span className="landing-section-kicker">An Amānah (Sacred Trust)</span>
          <h2>Your Reflections <em>Are an Amānah.</em></h2>
          <p className="landing-trust-lead">
            Sharing your spiritual struggles, personal doubts, and emotional burdens requires trust. What you entrust to QalbSense deserves to be treated with care, dignity, and honesty. We regard your reflections as an <em>Amānah</em> (trust)—encrypting your saved archive on your device and explaining clearly how optional AI guidance works.
          </p>
        </div>
        <div className="landing-trust-grid">
          <article>
            <span>01</span>
            <h3>Private Storage, Optional AI</h3>
            <p>
              Your saved moods, journals, and reflections are encrypted before they’re stored. AI features like Reflect and Ask QalbSense are always optional — when you use them, only that entry is processed to generate your guidance.
            </p>
          </article>
          <article>
            <span>02</span>
            <h3>Guidance Grounded in Revelation</h3>
            <p>
              No fabricated Qur’anic verses, invented prophetic supplications, or unsupported religious claims. Guidance draws upon the Qur’an, recognised Tafsir, and authenticated Sunnah.
            </p>
          </article>
          <article>
            <span>03</span>
            <h3>Your Journey, Your Keepsakes</h3>
            <p>
              Preserve meaningful reflections, track the Sunnah practices you are cultivating, and revisit your saved supplications and personal reflections whenever you wish.
            </p>
          </article>
          <article>
            <span>04</span>
            <h3>No Behavioural Advertising</h3>
            <p>
              No behavioural ad tracking, no selling your personal reflections, and no manipulative engagement practices designed to exploit your attention or emotional vulnerability.
            </p>
          </article>
        </div>
        <p className="landing-trust-note" style={{ textDecoration: "none" }}>
          A quiet space for reflection and reconnection, not another social feed.{" "}
          <Link to="/privacy" style={{ color: "#167754", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}>
            Read our Privacy &amp; AI Transparency Policy →
          </Link>
        </p>
      </section>

      {/* ── 6. FINAL CALL TO ACTION ── */}
      <section className="landing-final-cta">
        <span className="landing-section-kicker">Begin with Bismillah</span>
        <h2>
          Return to a calmer, sounder heart<br />
          <em>(Qalbin Salīm)—one honest step at a time.</em>
        </h2>
        <Link className="landing-button landing-button-light" to="/waitlist">
          Join the Waitlist <span aria-hidden="true">→</span>
        </Link>
        <p>Early founding cohort access. Rooted in Qur’an &amp; Sunnah. By the will of Allah, bi’idhnillāh.</p>
        <span className="landing-cta-ornament" aria-hidden="true">✳</span>
      </section>

      {/* ── FOOTER ── */}
      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-top">
            <nav className="landing-footer-col" aria-label="Explore sections">
              <span className="landing-footer-heading">Explore</span>
              <a href="#preview">Inside the App</a>
              <a href="#why">Why QalbSense</a>
              <a href="#approach">Our Approach</a>
              <a href="#privacy">Amānah &amp; Privacy</a>
            </nav>

            <nav className="landing-footer-col" aria-label="Platform links">
              <span className="landing-footer-heading">Platform</span>
              <Link to="/blog">Tazkiyah Blog</Link>
              <Link to="/privacy">Privacy &amp; AI Policy</Link>
              {donateUrl ? (
                <a href={donateUrl} target="_blank" rel="noopener noreferrer">
                  Support QalbSense
                </a>
              ) : (
                <button
                  type="button"
                  className="landing-footer-top-btn"
                  onClick={() => setDonateNotice((v) => !v)}
                >
                  Support QalbSense
                </button>
              )}
              {donateNotice && !donateUrl && (
                <span style={{ fontSize: 11.5, color: "#167754", lineHeight: 1.45, marginTop: 2 }}>
                  Support link opening soon — JazākAllāhu khayran.
                </span>
              )}
              <Link to="/waitlist">Join the Waitlist</Link>
              <Link to="/login">Sign In</Link>
              <button
                type="button"
                className="landing-footer-top-btn"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              >
                Back to top <span aria-hidden="true">↑</span>
              </button>
            </nav>

            <div className="landing-footer-brand">
              <Link className="landing-brand" to="/" aria-label="QalbSense home">
                <BrandMark />
                <span>qalb<span className="landing-brand-accent">sense</span></span>
              </Link>
              <p className="landing-footer-motto">
                Sense your heart. Learn Tazkiyah. Return to Allah.
              </p>
              <p className="landing-footer-desc">
                Islamic emotional &amp; heart wellness rooted in revelation. A product by Fitrah.
              </p>
            </div>
          </div>

          <div className="landing-footer-bottom">
            <span>© 2026 Fitrah. All rights reserved.</span>
            <span className="landing-footer-amanah">Built with care as an Amanah · Bi’idhnillāh</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

export default LandingPage;
