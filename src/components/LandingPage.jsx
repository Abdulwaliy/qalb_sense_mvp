import { useState } from "react";
import { Link } from "react-router-dom";
import AppPreviewShowcase from "./AppPreviewShowcase.jsx";
import { PublicFooter, PublicHeader } from "./PublicLayout.jsx";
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
    mainstream: "Mood tracking and emotional check-ins",
    qalbsense: "Noticing feelings as one part of broader Muḥāsabah and self-understanding",
  },
  {
    mainstream: "Generic self-help frameworks",
    qalbsense: "An Islamic framework informed by Qur’an, authentic Sunnah and recognised scholarship",
  },
  {
    mainstream: "Personal wellbeing as the primary end",
    qalbsense: "Reflection and learning oriented towards Tazkiyah, worship and good character",
  },
  {
    mainstream: "Prompts detached from a religious worldview",
    qalbsense: "Prompts that connect reflection with Islamic concepts and sources",
  },
  {
    mainstream: "AI as a coach or answer engine",
    qalbsense: "AI as an optional aid for reflection and discovery, with clear sourcing and limits",
  },
];

const HEART_CARDS = [
  {
    struggleTag: "Finding Consistency in Worship",
    struggleTitle: "“I pray, but I long for deeper connection.”",
    struggleText:
      "Fajr feels difficult, your mind wanders in salah, and you miss the sweetness of closeness to Allah.",
    cureTag: "Check-In",
    cureTitle: "Begin with Honest Reflection.",
    cureText:
      "Name what weighs on your heart, then explore a relevant Qur’anic Ayah and Tafsir before prayer.",
  },
  {
    struggleTag: "Regret and Self-Reflection",
    struggleTitle: "“I always feel I’m falling short.”",
    struggleText:
      "Regret and self-blame can turn sincere repentance into anxiety, making it difficult to move forward with hope.",
    cureTag: "Gentle Muḥāsabah",
    cureTitle: "Examine Yourself with Honesty and Hope.",
    cureText:
      "Express your thoughts through voice or text and cultivate small, meaningful Sunnah practices.",
  },
  {
    struggleTag: "Making Sense of Your Feelings",
    struggleTitle: "“I want my faith and feelings understood together.”",
    struggleText:
      "You want space to express your struggles without separating your emotional wellbeing from your relationship with Allah.",
    cureTag: "Qur’an & Authentic Sunnah",
    cureTitle: "Understanding Your Feelings Through an Islamic Lens.",
    cureText:
      "Explore your emotions and spiritual concerns through guidance grounded in the Qur’an, Tafsir, and authentic Sunnah.",
  },
];

function LandingPage() {
  const [whyMode, setWhyMode] = useState("struggle");
  const [mobileCardIdx, setMobileCardIdx] = useState(0);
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
      <PublicHeader />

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
              Life can leave little room to pause and reflect. You may be carrying something on your
              mind, trying to understand your feelings, examining your actions, or simply seeking
              to become more mindful of Allah.
            </p>
            <p>
              <strong>QalbSense</strong> offers a private space for journaling, guided reflection
              and Islamic learning, grounded in the Qur’an and authentic Sunnah. Make time for
              Muḥāsabah and learn more about the ongoing work of Tazkiyah.
            </p>
          </div>
          <div className="landing-hero-actions">
            <Link className="landing-button landing-button-primary" to="/waitlist">
              Join the Waitlist <span aria-hidden="true">→</span>
            </Link>
            <a className="landing-text-link" href="#preview">Explore QalbSense ↓</a>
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
              <span>HOW ARE YOU FEELING?</span>
              <span className="landing-checkin-dots" aria-hidden="true">···</span>
            </div>
            <div className="landing-checkin-greeting">
              <span>Assalāmu ‘alaykum</span>
              <h2>How are you feeling<br />today?</h2>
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
              <span>✓ Qur’anic Reference · ▶ Listen · Read Tafsir</span>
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

      {/* ── 3. MAKING TIME TO REFLECT IN THE MIDDLE OF LIFE ── */}
      <section className="landing-features landing-need" id="why">
        <div className="landing-section-heading" style={{ marginBottom: 26 }}>
          <span className="landing-section-kicker">Making Time to Reflect in the Middle of Life</span>
          <h2>
            Making time to reflect—<br />
            <em>in the middle of daily life.</em>
          </h2>
          <p style={{ marginBottom: 22 }}>
            Between daily responsibilities and the demands of life, we can neglect the time needed to examine our hearts, intentions and actions.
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
            <h2>Beyond Wellness. <em>Rooted in Revelation.</em></h2>
            <p>
              Islamic scholarship has a rich tradition of examining the human soul, the heart, the intellect, emotions and human conduct. Scholars such as Ibn Taymiyyah, Ibn al-Qayyim, Imam al-Ghazālī and Abu Zayd al-Balkhī explored these subjects through the framework of Islamic revelation and scholarship. QalbSense draws upon this intellectual heritage, with the Qur’an and authentic Sunnah as its foundations, to support personal reflection, learning and Tazkiyah.
            </p>
            <p style={{ marginTop: 14 }}>
              Many digital wellness tools focus on tracking feelings, managing stress or improving personal wellbeing. QalbSense takes a different starting point. It places self-reflection within an Islamic understanding of the heart and soul, drawing on the Qur’an, authentic Sunnah and the tradition of Tazkiyat an-Nafs. It is designed not only to help you notice how you feel, but to make space to examine your thoughts and actions, learn, and consider how to move forward in a way that is mindful of Allah.
            </p>
          </div>

          <div className="landing-compare-shell">
            <div className="landing-compare-row landing-compare-head-row">
              <div className="landing-compare-cell head mainstream">
                <span className="landing-compare-badge muted">Common Wellness-Tool Emphasis</span>
                <h3>Focus on tracking feelings &amp; general wellbeing</h3>
              </div>

              <div className="landing-compare-cell head qalbsense">
                <div className="landing-compare-accent" aria-hidden="true" />
                <span className="landing-compare-badge emerald">QalbSense’s Distinct Emphasis</span>
                <h3>Reflection and learning rooted in Tazkiyat an-Nafs</h3>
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
              Explore Tazkiyah Journal <span aria-hidden="true">→</span>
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
            <h3>Your Reflections, Yours to Revisit</h3>
            <p>
              Preserve meaningful reflections, track the Sunnah practices you are cultivating, and revisit your saved supplications and personal reflections whenever you wish.
            </p>
          </article>
          <article>
            <span>04</span>
            <h3>No Ads. No Behavioural Tracking.</h3>
            <p>
              No ads, no behavioural tracking, no selling your personal reflections, and no manipulative engagement practices designed to exploit your attention.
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
      <PublicFooter />
    </main>
  );
}

export default LandingPage;
