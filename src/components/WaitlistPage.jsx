import { useState } from "react";
import {
  joinWaitlist,
  submitWaitlistFeedback,
} from "../services/waitlistService.js";
import { PublicFooter, PublicHeader } from "./PublicLayout.jsx";
import "./WaitlistPage.css";

function WaitlistPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [waitlistId, setWaitlistId] = useState("");
  const [feedbackToken, setFeedbackToken] = useState("");
  const [showFollowup, setShowFollowup] = useState(false);
  const [interests, setInterests] = useState([]);
  const [followupStatus, setFollowupStatus] = useState("idle");

  const interestOptions = [
    "Understanding and managing my emotions",
    "Developing consistency in worship",
    "Learning about Tazkiyat an-Nafs",
    "Strengthening my relationship with Allah",
    "Practising Muḥāsabah",
    "Developing good character and habits",
  ];

  async function handleSubmit(event) {
    event.preventDefault();

    const normalizedEmail = email.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(normalizedEmail)) {
      setStatus("invalid");
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setStatus("submitting");
    setErrorMessage("");

    try {
      const result = await joinWaitlist(normalizedEmail);
      setWaitlistId(result.waitlistId || "");
      setFeedbackToken(result.feedbackToken || "");
      setStatus(result.duplicate ? "duplicate" : "success");
    } catch (error) {
      console.error("Unable to join the QalbSense waitlist:", error);
      setStatus(error?.status === 400 ? "invalid" : "error");
      setErrorMessage(error?.message || "Something went wrong. Please try again.");
    }
  }

  function toggleInterest(interest) {
    setInterests((current) =>
      current.includes(interest)
        ? current.filter((item) => item !== interest)
        : [...current, interest]
    );
  }

  async function handleFollowupSubmit(event) {
    event.preventDefault();
    if (interests.length === 0) return;

    setFollowupStatus("submitting");
    try {
      await submitWaitlistFeedback(waitlistId, interests, feedbackToken);
      setFollowupStatus("success");
    } catch (error) {
      console.error("Unable to save QalbSense waitlist feedback:", error);
      setFollowupStatus("error");
    }
  }

  return (
    <main className="qs-waitlist-page">
      <div className="qs-glow-bg" aria-hidden="true" />
      <PublicHeader theme="dark" />

      <div className="qs-wrap">

        {/* ── HERO ── */}
        <section className="qs-hero" aria-labelledby="qs-hero-title">
          <div className="qs-hero-eyebrow">
            <span>✦</span>
            <span>A New Approach to Islamic Reflection</span>
          </div>

          <h1 id="qs-hero-title" className="qs-hero-title">
            A New Space for the Inner Life.<br />
            <span className="hl">Grounded in Qur’an &amp; Sunnah.</span>
          </h1>

          <p className="qs-subtitle">
            <strong>QalbSense</strong> brings together personal journaling, guided reflection and Islamic learning in one private experience.
            Grounded in the Qur’an and authentic Sunnah, and informed by the Islamic tradition of <em>Tazkiyat an-Nafs</em>, it offers a different way to engage with your thoughts, feelings and actions.
            Not simply another mood tracker or self-help tool, but a space designed around <strong>Muḥāsabah</strong>, learning and the ongoing work of returning to Allah.
          </p>

          {/* ── FORM OR SUCCESS CARD ── */}
          {status === "success" || status === "duplicate" ? (
            <div className="qs-success-card" role="status">
              <div className="qs-s-icon" aria-hidden="true">✓</div>
              <h3>
                {status === "duplicate"
                  ? "You're already in the Founding Cohort."
                  : "You're on the Founding List!"}
              </h3>
              <p>
                {status === "duplicate"
                  ? "Your early reservation is confirmed. We will reach out as private access waves unlock."
                  : "Your spot is reserved. Watch your inbox — something extraordinary is preparing to launch."}
              </p>

              <div className="qs-signup-benefit">
                <strong>What comes next:</strong>
                Join the founding cohort and be among the first to experience QalbSense as private access waves open.
              </div>

              {feedbackToken && (
                !showFollowup ? (
                  <div style={{ marginTop: 20 }}>
                    <button
                      className="qs-btn-sub"
                      type="button"
                      onClick={() => setShowFollowup(true)}
                    >
                      Help shape QalbSense →
                    </button>
                  </div>
                ) : followupStatus === "success" ? (
                  <p style={{ marginTop: 18, color: "var(--qs-accent)", fontSize: 13 }} role="status">
                    ✓ Thank you. Your input directly influences what we build next.
                  </p>
                ) : (
                  <form className="qs-followup-box" onSubmit={handleFollowupSubmit}>
                    <p className="qs-followup-title">What would you most like to reflect on or learn more about?</p>
                    <div className="qs-interest-grid">
                      {interestOptions.map((item) => (
                        <button
                          key={item}
                          className={`qs-interest-btn${interests.includes(item) ? " selected" : ""}`}
                          type="button"
                          aria-pressed={interests.includes(item)}
                          onClick={() => toggleInterest(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>

                    <div className="qs-followup-actions">
                      <button
                        className="qs-btn-sub"
                        type="submit"
                        disabled={interests.length === 0 || followupStatus === "submitting"}
                      >
                        {followupStatus === "submitting" ? "Saving…" : "Save Preferences"}
                      </button>
                      <button
                        className="qs-btn-skip"
                        type="button"
                        onClick={() => setShowFollowup(false)}
                      >
                        Skip
                      </button>
                    </div>
                  </form>
                )
              )}
            </div>
          ) : (
            <div className="qs-form-box">
              <form onSubmit={handleSubmit} noValidate>
                <div className="qs-email-row">
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="Enter your personal email..."
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={status === "submitting"}
                    className={status === "invalid" ? "err" : ""}
                    aria-label="Email address"
                  />
                  <button
                    className="qs-cta-btn"
                    type="submit"
                    disabled={status === "submitting"}
                  >
                    {status === "submitting" ? (
                      <div className="qs-spinner" aria-label="Loading..." />
                    ) : (
                      <>
                        <span>Join the Founding Cohort</span>
                        <span aria-hidden="true">→</span>
                      </>
                    )}
                  </button>
                </div>

                {errorMessage && (
                  <div className="qs-err-msg" role="alert">
                    {errorMessage}
                  </div>
                )}

                <p className="qs-form-micro">
                  A companion for reflection, learning and the ongoing work of purifying the soul. Join the founding cohort and be among the first to experience QalbSense.
                </p>
              </form>
            </div>
          )}

          {/* ── CURIOSITY TEASERS (Something Big is Coming) ── */}
          <div className="qs-teasers">
            <div className="qs-teaser-card">
              <span className="qs-teaser-tag">01 / A Different Starting Point</span>
              <h2 className="qs-teaser-title">The inner life deserves more than a mood tracker.</h2>
              <p className="qs-teaser-body">
                We use technology to organise almost every part of modern life, yet examining our hearts, intentions and actions rarely has a dedicated, private space.
              </p>
            </div>

            <div className="qs-teaser-card">
              <span className="qs-teaser-tag">02 / Reflection &amp; Learning</span>
              <h2 className="qs-teaser-title">Grounded in Qur’an, Sunnah and Tazkiyat an-Nafs.</h2>
              <p className="qs-teaser-body">
                Personal journaling, structured Islamic learning and optional AI-assisted reflection — with clear sourcing, clear limits and zero ads.
              </p>
            </div>

            <div className="qs-teaser-card">
              <span className="qs-teaser-tag">03 / Founding Cohort</span>
              <h2 className="qs-teaser-title">Opening thoughtfully in early waves.</h2>
              <p className="qs-teaser-body">
                Access opens in small, curated waves so we can listen carefully and refine QalbSense alongside our earliest members.
              </p>
            </div>
          </div>
        </section>
      </div>

      <PublicFooter />
    </main>
  );
}

export default WaitlistPage;
