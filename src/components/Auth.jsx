import { useEffect, useMemo, useState } from "react";
import {
  signUp,
  login,
  logout,
  requestPasswordReset,
  resendVerificationEmail,
  reloadCurrentUser,
  requestSignupOtp,
  verifySignupOtp,
  discardUnverifiedUser,
  requestEmailSignInLink,
  checkIsEmailSignInLink,
  getPendingEmailLinkAddress,
  completeEmailLinkSignIn,
} from "../services/authService.js";
import {
  evaluatePasswordStrength,
  validateRegistrationEmail,
} from "../utils/authValidation.js";
import { getLandingUrl } from "../utils/domain.js";
import { BrandLogo } from "./BrandLogo.jsx";

/* ─────────────────────────────────────────
   ICONS
───────────────────────────────────────── */
const IconEmail = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <rect x="2" y="4" width="12" height="9" rx="1.5" stroke="#528469" strokeWidth="0.9" />
    <path d="M2 5.5l6 4 6-4" stroke="#528469" strokeWidth="0.9" strokeLinecap="round" />
  </svg>
);

const IconLock = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <rect x="4" y="7" width="8" height="7" rx="1.5" stroke="#528469" strokeWidth="0.9" />
    <path d="M5.5 7V5a2.5 2.5 0 015 0v2" stroke="#528469" strokeWidth="0.9" strokeLinecap="round" />
    <circle cx="8" cy="10.5" r="1" fill="#528469" />
  </svg>
);

const IconEye = ({ show }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    {show ? (
      <>
        <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z" stroke="#528469" strokeWidth="0.9" />
        <circle cx="8" cy="8" r="2" stroke="#528469" strokeWidth="0.9" />
      </>
    ) : (
      <>
        <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z" stroke="#528469" strokeWidth="0.9" />
        <path d="M3 3l10 10" stroke="#528469" strokeWidth="0.9" strokeLinecap="round" />
      </>
    )}
  </svg>
);

const IconUser = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
    <circle cx="20" cy="16" r="7" stroke="#528469" strokeWidth="1" />
    <path d="M6 36c0-7.732 6.268-14 14-14s14 6.268 14 14" stroke="#528469" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

/* ─────────────────────────────────────────
   FIELD COMPONENT
───────────────────────────────────────── */
function Field({
  icon,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  rightEl,
  autoComplete,
}) {
  const fieldId = `qalb-auth-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div style={{ marginBottom: 16 }}>
      <label htmlFor={fieldId} style={{
        display: "block",
        fontFamily: "'DM Sans', sans-serif",
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: "#397852",
        marginBottom: 7,
      }}>
        {label}
      </label>
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        <span style={{
          position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)",
          pointerEvents: "none", zIndex: 1,
        }}>
          {icon}
        </span>
        <input
          id={fieldId}
          name={fieldId}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
          className="qalb-auth-input"
          style={{ paddingLeft: 40, paddingRight: rightEl ? 44 : 16 }}
        />
        {rightEl && (
          <span style={{
            position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)",
            cursor: "pointer", zIndex: 1,
          }}>
            {rightEl}
          </span>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   TOAST
───────────────────────────────────────── */
function Toast({ message, type, visible }) {
  const colors = {
    success: { bg: "rgba(255,255,255,0.98)", border: "#b7d3bd", text: "#28583a" },
    error:   { bg: "rgba(255,255,255,0.98)", border: "#e5b4ac", text: "#9d4034" },
  };
  const c = colors[type] || colors.success;
  return (
    <div style={{
      position: "fixed", top: 24, left: "50%",
      transform: `translateX(-50%) translateY(${visible ? 0 : -12}px)`,
      opacity: visible ? 1 : 0,
      background: c.bg,
      border: `0.5px solid ${c.border}`,
      borderRadius: 12,
      padding: "10px 22px",
      fontSize: 13,
      color: c.text,
      letterSpacing: "0.06em",
      backdropFilter: "blur(12px)",
      transition: "all 0.4s",
      zIndex: 99,
      pointerEvents: "none",
      whiteSpace: "nowrap",
    }}>
      {message}
    </div>
  );
}

/* ─────────────────────────────────────────
   LOGGED-IN STATE
───────────────────────────────────────── */
function LoggedIn({ user }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", minHeight: "100vh",
      padding: "0 24px",
    }}>
      <div style={{
        width: 80, height: 80, borderRadius: "50%",
        border: "1px solid rgba(180,140,60,0.4)",
        background: "rgba(201,163,70,0.1)",
        display: "flex", alignItems: "center", justifyContent: "center",
        marginBottom: 20,
      }}>
        <IconUser />
      </div>
      <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 13, letterSpacing: "0.18em", textTransform: "uppercase", color: "#6b9b80", marginBottom: 6 }}>
        Signed in as
      </p>
      <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 18, color: "#f0e6cc", marginBottom: 36 }}>
        {user.email}
      </p>
      <button onClick={logout} style={{
        fontFamily: "'Cormorant Garamond', serif",
        fontSize: 15, letterSpacing: "0.1em",
        padding: "12px 36px", borderRadius: 12,
        border: "0.5px solid rgba(192,57,43,0.5)",
        background: "rgba(192,57,43,0.1)",
        color: "#f1948a", cursor: "pointer",
        transition: "all 0.22s",
      }}
        onMouseEnter={e => e.target.style.background = "rgba(192,57,43,0.2)"}
        onMouseLeave={e => e.target.style.background = "rgba(192,57,43,0.1)"}
      >
        Sign out
      </button>
    </div>
  );
}

/* ─────────────────────────────────────────
   VERIFY EMAIL STATE
───────────────────────────────────────── */
function VerifyEmail({ user, onVerified, showToast }) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleCheckVerified = async () => {
    setChecking(true);
    try {
      const fresh = await reloadCurrentUser();
      if (fresh?.emailVerified) {
        showToast("Email verified — welcome to your sanctuary ✓");
        onVerified?.(fresh);
      } else {
        showToast("Not verified yet. Open the link in your inbox (or spam folder) first.", "error");
      }
    } catch {
      showToast("Could not refresh verification status. Please try again.", "error");
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      await resendVerificationEmail();
      setCooldown(45);
      showToast("Verification email sent — check your inbox ✓");
    } catch (err) {
      if (err?.code === "auth/too-many-requests") {
        showToast("Please wait a moment before requesting another link.", "error");
        setCooldown(45);
      } else {
        showToast("Could not send verification email right now.", "error");
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="qalb-auth-wrap">
      <header className="qalb-auth-header">
        <div className="qalb-auth-rule-row">
          <div className="qalb-rule" />
          <BrandLogo size={26} wordSize={21} innerFill="#f5f7f0" />
          <div className="qalb-rule" />
        </div>
        <h1 className="qalb-auth-title">Verify your email</h1>
        <p className="qalb-auth-subtitle">
          One quick step to protect your sanctuary
        </p>
      </header>

      <div className="qalb-auth-form" style={{ textAlign: "center" }}>
        <div className="qalb-verify-icon" aria-hidden="true">
          <IconEmail />
        </div>
        <p style={{ fontSize: 13.5, lineHeight: 1.65, color: "#263d30", marginBottom: 8 }}>
          We sent a verification link to
        </p>
        <p style={{ fontSize: 14, fontWeight: 700, color: "#167754", marginBottom: 14, wordBreak: "break-word" }}>
          {user.email}
        </p>
        <p style={{ fontSize: 12, lineHeight: 1.6, color: "#6c7f73", marginBottom: 20 }}>
          Click the link in your inbox (check spam or promotions if you don’t see it), then tap below to continue.
        </p>

        <button
          type="button"
          className="qalb-auth-btn-primary"
          onClick={handleCheckVerified}
          disabled={checking}
          style={{ marginBottom: 10 }}
        >
          {checking ? "Checking…" : "I’ve verified my email"}
        </button>

        <button
          type="button"
          className="qalb-auth-btn-secondary"
          onClick={handleResend}
          disabled={resending || cooldown > 0}
        >
          {resending
            ? "Sending…"
            : cooldown > 0
              ? `Resend email in ${cooldown}s`
              : "Resend verification email"}
        </button>

        <div className="qalb-auth-divider" style={{ marginTop: 18 }}>
          <div className="qalb-rule" />
          <span className="qalb-auth-divider-text">wrong email?</span>
          <div className="qalb-rule" />
        </div>

        <p className="qalb-auth-switch">
          <button
            type="button"
            className="qalb-auth-switch-link"
            onClick={async () => {
              await discardUnverifiedUser();
            }}
          >
            Cancel &amp; use a different email
          </button>
        </p>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   MAIN AUTH
───────────────────────────────────────── */
export default function Auth({ user, initialMode = "login", onVerified }) {
  const [mode, setMode]             = useState(initialMode);   // "login" | "signup" | "reset-password" | "email-link"
  const [email, setEmail]           = useState("");
  const [password, setPassword]     = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [otpStep, setOtpStep]       = useState(false);
  const [otpCode, setOtpCode]       = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [emailLinkSentTo, setEmailLinkSentTo] = useState("");
  const [emailLinkCooldown, setEmailLinkCooldown] = useState(0);
  const [needsLinkEmailConfirm, setNeedsLinkEmailConfirm] = useState(false);
  const [completingLink, setCompletingLink] = useState(false);
  const [showPass, setShowPass]     = useState(false);
  const [loading, setLoading]       = useState(false);
  const [toast, setToast]           = useState({ message: "", type: "success", visible: false });

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (emailLinkCooldown <= 0) return undefined;
    const timer = setTimeout(() => setEmailLinkCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [emailLinkCooldown]);

  // Auto-complete Firebase passwordless Email Link sign-in when returning from inbox
  useEffect(() => {
    if (user || !checkIsEmailSignInLink()) return;
    const savedEmail = getPendingEmailLinkAddress();
    if (!savedEmail) {
      setMode("email-link");
      setNeedsLinkEmailConfirm(true);
      return;
    }
    let cancelled = false;
    setCompletingLink(true);
    completeEmailLinkSignIn(savedEmail)
      .then(() => {
        if (!cancelled) {
          setToast({ message: "Signed in via email link ✓", type: "success", visible: true });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setMode("email-link");
        setNeedsLinkEmailConfirm(false);
        const msg =
          err?.code === "auth/invalid-action-code" || err?.code === "auth/expired-action-code"
            ? "That sign-in link has expired or was already used. Request a fresh link below."
            : "Could not complete email link sign-in. Please request a fresh link.";
        setToast({ message: msg, type: "error", visible: true });
      })
      .finally(() => {
        if (!cancelled) setCompletingLink(false);
      });
    return () => { cancelled = true; };
  }, [user]);

  const emailValidation = useMemo(
    () => ((mode === "signup" || mode === "email-link") && email.trim() ? validateRegistrationEmail(email) : null),
    [mode, email]
  );

  const passwordStrength = useMemo(
    () => (mode === "signup" ? evaluatePasswordStrength(password, email) : null),
    [mode, password, email]
  );

  const passwordsMatch = mode !== "signup" || (confirmPass.length > 0 && password === confirmPass);

  const getErrorMessage = (error) => {
    switch (error?.code) {
      case "auth/invalid-registration-email":
      case "auth/weak-password-policy":
      case "auth/invalid-otp":
        return error.message;
      case "auth/invalid-email":
        return "Enter a valid email address.";
      case "auth/email-already-in-use":
        return "An account with this email already exists. Try signing in.";
      case "auth/weak-password":
        return "Choose a stronger password (8+ chars with upper, lower, number, and symbol).";
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return mode === "reset-password"
          ? "If an account exists for this email, a reset link will be sent shortly."
          : "The email or password is incorrect.";
      case "auth/too-many-requests":
        return "Too many attempts. Please wait a little before trying again.";
      case "auth/network-request-failed":
        return "Unable to connect. Check your internet connection and try again.";
      case "auth/operation-not-allowed":
        return mode === "email-link"
          ? "Enable 'Email link (passwordless sign-in)' in Firebase Authentication → Sign-in method."
          : "Email and password sign-in is not enabled for this Firebase project.";
      case "auth/invalid-action-code":
      case "auth/expired-action-code":
        return "This sign-in link has expired or was already used. Please request a fresh one.";
      default:
        return "Something went wrong. Please try again.";
    }
  };

  const showToast = (message, type = "success") => {
    setToast({ message, type, visible: true });
    setTimeout(() => setToast(t => ({ ...t, visible: false })), 5000);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const needsPassword = mode === "login" || mode === "signup";
    if (!email || (needsPassword && !password)) {
      showToast("Please fill in all fields", "error");
      return;
    }

    if (mode === "email-link") {
      setLoading(true);
      try {
        if (needsLinkEmailConfirm && checkIsEmailSignInLink()) {
          await completeEmailLinkSignIn(email);
          setNeedsLinkEmailConfirm(false);
          showToast("Signed in via email link ✓");
        } else {
          const sentTo = await requestEmailSignInLink(email);
          setEmailLinkSentTo(sentTo);
          setEmailLinkCooldown(45);
          showToast("Sign-in link sent — check your inbox ✓");
        }
      } catch (err) {
        showToast(getErrorMessage(err), "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === "signup") {
      const emailCheck = validateRegistrationEmail(email);
      if (!emailCheck.valid) {
        showToast(emailCheck.error, "error");
        return;
      }
      const strength = evaluatePasswordStrength(password, emailCheck.normalizedEmail);
      if (!strength.isStrong) {
        showToast(strength.firstError, "error");
        return;
      }
      if (password !== confirmPass) {
        showToast("Passwords do not match.", "error");
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === "reset-password") {
        await requestPasswordReset(email.trim());
        showToast("If an account exists for this email, a reset link will be sent shortly.");
      } else if (mode === "signup") {
        if (otpStep) {
          await verifySignupOtp(email, otpCode);
          await signUp(email, password, { preVerifiedViaOtp: true });
          setOtpStep(false);
          setOtpCode("");
          showToast("Email verified & account created ✓");
        } else {
          const otpInit = await requestSignupOtp(email);
          if (otpInit.otpRequired) {
            setOtpStep(true);
            setOtpCooldown(45);
            showToast("6-digit verification code sent to your inbox ✓");
          } else {
            await signUp(email, password);
            showToast("Account created — please verify your email ✓");
          }
        }
      } else {
        await login(email.trim(), password);
        showToast("Welcome back ✓");
      }
    } catch (err) {
      const message = getErrorMessage(err);
      const accountNotFoundDuringReset =
        mode === "reset-password" && err?.code === "auth/user-not-found";
      showToast(message, accountNotFoundDuringReset ? "success" : "error");
    } finally {
      setLoading(false);
    }
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setPassword("");
    setConfirmPass("");
    setOtpStep(false);
    setOtpCode("");
    setEmailLinkSentTo("");
    setNeedsLinkEmailConfirm(false);
    setToast((current) => ({ ...current, visible: false }));
  };

  const handleResendEmailLink = async () => {
    if (emailLinkCooldown > 0 || loading || !emailLinkSentTo) return;
    setLoading(true);
    try {
      await requestEmailSignInLink(emailLinkSentTo);
      setEmailLinkCooldown(45);
      showToast("Fresh sign-in link sent — check your inbox ✓");
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (otpCooldown > 0 || loading) return;
    setLoading(true);
    try {
      await requestSignupOtp(email);
      setOtpCooldown(45);
      showToast("New 6-digit code sent — check your inbox ✓");
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setLoading(false);
    }
  };

  if (user && !user.emailVerified) {
    return (
      <>
        <style>{STYLES}</style>
        <div className="qalb-auth-root">
          <div className="qalb-bg-pattern" />
          <div className="qalb-glow" />
          <a className="qalb-auth-home" href={getLandingUrl()}>
            <span aria-hidden="true">←</span> Home
          </a>
          <Toast message={toast.message} type={toast.type} visible={toast.visible} />
          <VerifyEmail user={user} onVerified={onVerified} showToast={showToast} />
        </div>
      </>
    );
  }

  if (user) return (
    <>
      <style>{STYLES}</style>
      <div className="qalb-auth-root qalb-auth-root-signed-in">
        <div className="qalb-bg-pattern" />
        <div className="qalb-glow" />
        <LoggedIn user={user} />
      </div>
    </>
  );

  return (
    <>
      <style>{STYLES}</style>

      <div className="qalb-auth-root">
        <div className="qalb-bg-pattern" />
        <div className="qalb-glow" />
        <a className="qalb-auth-home" href={getLandingUrl()}>
          <span aria-hidden="true">←</span> Home
        </a>

        <Toast message={toast.message} type={toast.type} visible={toast.visible} />

        <div className="qalb-auth-wrap">

          {/* ── HEADER ── */}
          <header className="qalb-auth-header">
            <div className="qalb-auth-rule-row">
              <div className="qalb-rule" />
              <BrandLogo size={26} wordSize={21} innerFill="#f5f7f0" />
              <div className="qalb-rule" />
            </div>

            <h1 className="qalb-auth-title">
              {completingLink
                ? "Signing you in"
                : mode === "login"
                  ? "Welcome back"
                  : mode === "signup"
                    ? "Begin your journey"
                    : mode === "email-link"
                      ? needsLinkEmailConfirm
                        ? "Confirm your email"
                        : "Sign in with a link"
                      : "Reset your password"}
            </h1>
            <p className="qalb-auth-subtitle">
              {completingLink
                ? "Verifying your email link…"
                : mode === "login"
                  ? "Your sanctuary awaits"
                  : mode === "signup"
                    ? "A space for your heart to breathe"
                    : mode === "email-link"
                      ? needsLinkEmailConfirm
                        ? "Enter the email you used to request this sign-in link"
                        : "No password needed — we’ll email you a one-click sign-in link"
                      : "We’ll email you a secure link to choose a new password"}
            </p>
          </header>

          {/* ── TAB TOGGLE ── */}
          {(mode === "login" || mode === "signup") && !completingLink && <div className="qalb-auth-tabs">
            <button
              type="button"
              className={`qalb-tab${mode === "login" ? " active" : ""}`}
              onClick={() => changeMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              className={`qalb-tab${mode === "signup" ? " active" : ""}`}
              onClick={() => changeMode("signup")}
            >
              Create account
            </button>
          </div>}

          {/* ── FORM ── */}
          <form className="qalb-auth-form" onSubmit={handleSubmit}>
            {completingLink ? (
              <div style={{ textAlign: "center", padding: "18px 0" }}>
                <div className="qalb-verify-icon" aria-hidden="true">
                  <IconEmail />
                </div>
                <p style={{ fontSize: 13.5, fontWeight: 600, color: "#167754" }}>
                  Completing your sign-in…
                </p>
              </div>
            ) : mode === "email-link" && emailLinkSentTo ? (
              <div style={{ textAlign: "center" }}>
                <div className="qalb-verify-icon" aria-hidden="true">
                  <IconEmail />
                </div>
                <p style={{ fontSize: 13.5, lineHeight: 1.6, color: "#263d30", marginBottom: 6 }}>
                  We sent a one-click sign-in link to
                </p>
                <p style={{ fontSize: 14, fontWeight: 700, color: "#167754", marginBottom: 14, wordBreak: "break-word" }}>
                  {emailLinkSentTo}
                </p>
                <p style={{ fontSize: 12, lineHeight: 1.6, color: "#6c7f73", marginBottom: 18 }}>
                  Open the email on this device (check spam or promotions if needed) and tap the link to enter your sanctuary.
                </p>
                <button
                  type="button"
                  className="qalb-auth-btn-secondary"
                  onClick={handleResendEmailLink}
                  disabled={loading || emailLinkCooldown > 0}
                >
                  {emailLinkCooldown > 0
                    ? `Resend link in ${emailLinkCooldown}s`
                    : "Resend sign-in link"}
                </button>
                <p className="qalb-auth-switch" style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="qalb-auth-switch-link"
                    onClick={() => setEmailLinkSentTo("")}
                  >
                    Use a different email
                  </button>
                  {" · "}
                  <button
                    type="button"
                    className="qalb-auth-switch-link"
                    onClick={() => changeMode("login")}
                  >
                    Back to password sign-in
                  </button>
                </p>
              </div>
            ) : mode === "signup" && otpStep ? (
              <div style={{ textAlign: "center" }}>
                <div className="qalb-verify-icon" aria-hidden="true">
                  <IconEmail />
                </div>
                <p style={{ fontSize: 13.5, color: "#263d30", marginBottom: 4 }}>
                  Enter the 6-digit code sent to
                </p>
                <p style={{ fontSize: 13.5, fontWeight: 700, color: "#167754", marginBottom: 16, wordBreak: "break-word" }}>
                  {email.trim().toLowerCase()}
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  aria-label="6-digit verification code"
                  className="qalb-auth-input qalb-otp-input"
                />
                <button
                  type="submit"
                  className="qalb-auth-btn-primary"
                  disabled={loading || otpCode.length !== 6}
                  style={{ marginTop: 14, marginBottom: 10 }}
                >
                  {loading ? "Verifying…" : "Verify & Create Account"}
                </button>
                <button
                  type="button"
                  className="qalb-auth-btn-secondary"
                  onClick={handleResendOtp}
                  disabled={loading || otpCooldown > 0}
                >
                  {otpCooldown > 0 ? `Resend code in ${otpCooldown}s` : "Resend code"}
                </button>
                <p className="qalb-auth-switch" style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="qalb-auth-switch-link"
                    onClick={() => { setOtpStep(false); setOtpCode(""); }}
                  >
                    ← Change email address
                  </button>
                </p>
              </div>
            ) : (
            <>
            <Field
              icon={<IconEmail />}
              label="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@domain.com"
              autoComplete="email"
            />
            {(mode === "signup" || mode === "email-link") && emailValidation && !emailValidation.valid && (
              <div className="qalb-field-hint error">
                <span>{emailValidation.error}</span>
                {emailValidation.suggestion && (
                  <button
                    type="button"
                    className="qalb-hint-fix"
                    onClick={() => setEmail(emailValidation.suggestion)}
                  >
                    Use this
                  </button>
                )}
              </div>
            )}

            {(mode === "login" || mode === "signup") && <Field
              icon={<IconLock />}
              label="Password"
              type={showPass ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              rightEl={
                <button
                  type="button"
                  aria-label={showPass ? "Hide password" : "Show password"}
                  onClick={() => setShowPass(s => !s)}
                  style={{ border: 0, padding: 0, background: "transparent", cursor: "pointer" }}
                >
                  <IconEye show={showPass} />
                </button>
              }
            />}

            {mode === "signup" && passwordStrength && (
              <div className="qalb-pwd-box">
                <div className="qalb-pwd-bar-row">
                  <div className="qalb-pwd-bars" aria-hidden="true">
                    {[1, 2, 3, 4].map((lvl) => (
                      <span
                        key={lvl}
                        className="qalb-pwd-seg"
                        style={{
                          background: passwordStrength.score >= lvl ? passwordStrength.color : "#e4ebe1",
                        }}
                      />
                    ))}
                  </div>
                  {passwordStrength.label && (
                    <span className="qalb-pwd-label" style={{ color: passwordStrength.color }}>
                      {passwordStrength.label}
                    </span>
                  )}
                </div>
                <div className="qalb-pwd-checks">
                  {passwordStrength.checks.map((c) => (
                    <span key={c.id} className={`qalb-pwd-check${c.passed ? " ok" : ""}`}>
                      <span aria-hidden="true">{c.passed ? "✓" : "○"}</span>
                      <span>{c.label}</span>
                    </span>
                  ))}
                </div>
                {password.length > 0 && !passwordStrength.notCommonOrEmail && (
                  <p className="qalb-field-hint error" style={{ marginTop: 6, marginBottom: 0 }}>
                    {passwordStrength.firstError}
                  </p>
                )}
              </div>
            )}

            {mode === "signup" && (
              <>
                <Field
                  icon={<IconLock />}
                  label="Confirm Password"
                  type={showPass ? "text" : "password"}
                  value={confirmPass}
                  onChange={e => setConfirmPass(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                />
                {confirmPass.length > 0 && !passwordsMatch && (
                  <p className="qalb-field-hint error">Passwords do not match.</p>
                )}
              </>
            )}

            {mode === "login" && (
              <button
                type="button"
                className="qalb-auth-forgot"
                onClick={() => changeMode("reset-password")}
              >
                Forgot password?
              </button>
            )}

            {/* Submit */}
            <button
              type="submit"
              className="qalb-auth-btn-primary"
              disabled={
                loading ||
                (mode === "signup" &&
                  (!emailValidation?.valid || !passwordStrength?.isStrong || !passwordsMatch)) ||
                (mode === "email-link" && !needsLinkEmailConfirm && !emailValidation?.valid)
              }
            >
              {loading
                ? mode === "signup"
                  ? "Verifying & creating…"
                  : mode === "email-link"
                    ? needsLinkEmailConfirm
                      ? "Signing in…"
                      : "Sending link…"
                    : "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : mode === "signup"
                    ? "Create account"
                    : mode === "email-link"
                      ? needsLinkEmailConfirm
                        ? "Complete sign-in"
                        : "Send sign-in link"
                      : "Send reset link"}
            </button>

            {mode === "reset-password" || mode === "email-link" ? (
              <p className="qalb-auth-switch">
                {mode === "email-link" ? "Prefer a password?" : "Remembered it?"}{" "}
                <button
                  type="button"
                  className="qalb-auth-switch-link"
                  onClick={() => changeMode("login")}
                >
                  Back to sign in
                </button>
              </p>
            ) : (
              <>
                {/* Divider */}
                <div className="qalb-auth-divider">
                  <div className="qalb-rule" />
                  <span className="qalb-auth-divider-text">or</span>
                  <div className="qalb-rule" />
                </div>

                <button
                  type="button"
                  className="qalb-auth-btn-secondary"
                  onClick={() => changeMode("email-link")}
                  style={{ marginBottom: 16 }}
                >
                  ✦ Sign in with email link (no password)
                </button>

                {/* Mode switch */}
                <p className="qalb-auth-switch">
                  {mode === "login" ? "New here?" : "Already have an account?"}
                  {" "}
                  <button
                    type="button"
                    className="qalb-auth-switch-link"
                    onClick={() => changeMode(mode === "login" ? "signup" : "login")}
                  >
                    {mode === "login" ? "Create an account" : "Sign in"}
                  </button>
                </p>
              </>
            )}
            </>
            )}
          </form>

          {/* ── FOOTER AYAH ── */}
          <footer className="qalb-auth-footer">
            <div className="qalb-rule" style={{ flex: "none", width: 32 }} />
            <p className="qalb-auth-ayah">
              وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ
            </p>
            <div className="qalb-rule" style={{ flex: "none", width: 32 }} />
          </footer>
          <p className="qalb-auth-ayah-trans">
            "And He is with you wherever you are." — Al-Hadid 57:4
          </p>

        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────
   STYLES
───────────────────────────────────────── */
const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500;1,600&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

.qalb-auth-root {
  background: #f5f7f0;
  min-height: 100vh;
  color: #1d3129;
  font-family: 'DM Sans', sans-serif;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 84px 20px 36px;
  position: relative;
  overflow: auto;
}

.qalb-auth-root-signed-in {
  background: #0a1a13;
  color: #f0e6cc;
  font-family: 'Lora', serif;
  overflow: hidden;
  padding: 32px 20px;
}

.qalb-auth-home {
  position: absolute;
  z-index: 2;
  top: 24px;
  left: 28px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 15px;
  border: 1px solid #e0e9df;
  border-radius: 999px;
  background: rgba(255,255,252,0.8);
  color: #42644e;
  font-size: 12px;
  text-decoration: none;
  transition: color 0.2s;
}
.qalb-auth-home:hover { color: #167754; }

.qalb-bg-pattern {
  position: fixed; inset: 0; pointer-events: none; opacity: 0.1;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Cg fill='none' stroke='%2339805a' stroke-width='0.7'%3E%3Cpolygon points='40,4 47,18 62,18 51,27 55,42 40,33 25,42 29,27 18,18 33,18'/%3E%3Crect x='10' y='10' width='60' height='60' transform='rotate(45 40 40)'/%3E%3Ccircle cx='40' cy='40' r='25'/%3E%3C/g%3E%3C/svg%3E");
  background-size: 80px 80px;
}

.qalb-glow {
  position: fixed; top: -220px; left: 50%; transform: translateX(-50%);
  width: 700px; height: 440px;
  background: radial-gradient(ellipse, rgba(188,220,188,0.44) 0%, transparent 70%);
  pointer-events: none;
}

.qalb-auth-wrap {
  width: 100%; max-width: 420px;
  position: relative; z-index: 1;
  animation: authFadeIn 0.8s ease both;
}

/* Header */
.qalb-auth-header {
  text-align: center;
  margin-bottom: 25px;
}
.qalb-auth-emblem {
  display: block;
  width: 42px;
  height: 42px;
  margin: 0 auto 13px;
  animation: shimmer 3s ease-in-out infinite;
}
.qalb-auth-rule-row {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 14px;
}
.qalb-auth-app-label {
  font-family: 'DM Sans', sans-serif;
  font-size: 11px; font-weight: 700; letter-spacing: 0.2em;
  text-transform: uppercase; color: #167754;
  white-space: nowrap;
}
.qalb-rule {
  flex: 1; height: 0.5px;
  background: linear-gradient(90deg, transparent, rgba(61,126,82,0.22), transparent);
}
.qalb-auth-title {
  font-family: 'DM Sans', sans-serif;
  font-size: 32px; font-weight: 800;
  letter-spacing: -0.04em;
  color: #071b12; line-height: 1.15;
  margin-bottom: 8px;
}
.qalb-auth-subtitle {
  font-family: 'DM Sans', sans-serif;
  font-size: 12px;
  color: #78877c; font-weight: 400;
}

/* Tabs */
.qalb-auth-tabs {
  display: flex;
  border: 1px solid #e3ebe1;
  border-radius: 13px;
  background: rgba(233,240,231,0.64);
  padding: 4px;
  margin-bottom: 17px;
  gap: 4px;
}
.qalb-tab {
  flex: 1; padding: 10px 0;
  border-radius: 9px; border: 1px solid transparent;
  font-family: 'DM Sans', sans-serif;
  font-size: 12px; font-weight: 600;
  cursor: pointer; transition: all 0.25s;
  background: transparent; color: #78877c;
}
.qalb-tab.active {
  background: #fffefa;
  color: #167754;
  border-color: #e2eae0;
  box-shadow: 0 2px 6px rgba(34,70,44,0.06);
}
.qalb-tab:not(.active):hover {
  color: #42644e;
  background: rgba(255,255,255,0.58);
}

/* Form card */
.qalb-auth-form {
  background: #fffefa;
  border: 1px solid #e4ebe1;
  border-radius: 18px;
  padding: 25px 24px 23px;
  box-shadow: 0 18px 48px rgba(42,78,51,0.08);
  margin-bottom: 20px;
}

/* Input */
.qalb-auth-input {
  width: 100%; height: 48px;
  background: #fcfcf8;
  border: 1px solid #e4ebe1;
  border-radius: 11px;
  color: #263d30;
  font-family: 'DM Sans', sans-serif;
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.qalb-auth-input::placeholder { color: #a0aca2; }
.qalb-auth-input:focus {
  border-color: #8db69a;
  background: #fff;
  box-shadow: 0 0 0 3px rgba(84,145,101,0.1);
}

/* Primary button */
.qalb-auth-btn-primary {
  width: 100%; height: 50px;
  border-radius: 12px; border: none;
  background: #167754;
  color: #fff;
  font-family: 'DM Sans', sans-serif;
  font-size: 12px; font-weight: 700; letter-spacing: 0.02em;
  cursor: pointer; transition: all 0.25s;
  box-shadow: 0 7px 16px rgba(22,119,84,0.16);
  margin-top: 7px; margin-bottom: 18px;
}
.qalb-auth-btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #0c6347;
  box-shadow: 0 9px 20px rgba(22,119,84,0.22);
}
.qalb-auth-btn-primary:active:not(:disabled) { transform: translateY(0); }
.qalb-auth-btn-primary:disabled { opacity: 0.6; cursor: default; }

.qalb-auth-btn-secondary {
  width: 100%; height: 44px;
  border-radius: 12px;
  border: 1px solid #d5e2d5;
  background: #f6faf5;
  color: #167754;
  font-family: 'DM Sans', sans-serif;
  font-size: 12px; font-weight: 700;
  cursor: pointer; transition: all 0.2s;
}
.qalb-auth-btn-secondary:hover:not(:disabled) {
  background: #eaf4ec;
  border-color: #167754;
}
.qalb-auth-btn-secondary:disabled { opacity: 0.55; cursor: default; }

.qalb-verify-icon {
  width: 48px; height: 48px;
  margin: 0 auto 14px;
  border-radius: 14px;
  background: #eef6f0;
  border: 1px solid #cde0ce;
  display: flex; align-items: center; justify-content: center;
}

.qalb-field-hint {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  margin: -10px 2px 14px;
  font-size: 11px; line-height: 1.4;
}
.qalb-field-hint.error { color: #b03a2e; font-weight: 500; }
.qalb-hint-fix {
  border: 1px solid #cde0ce;
  background: #eef6f0;
  color: #167754;
  border-radius: 999px;
  padding: 2px 9px;
  font-size: 10.5px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}

.qalb-pwd-box {
  margin: -6px 0 16px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f8fbf7;
  border: 1px solid #e2eae0;
}
.qalb-pwd-bar-row {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  margin-bottom: 8px;
}
.qalb-pwd-bars {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; flex: 1;
}
.qalb-pwd-seg {
  height: 4px; border-radius: 999px; transition: background 0.2s ease;
}
.qalb-pwd-label {
  font-size: 10.5px; font-weight: 700; white-space: nowrap;
}
.qalb-pwd-checks {
  display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px;
}
.qalb-pwd-check {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 10.5px; color: #74857a;
}
.qalb-pwd-check.ok { color: #167754; font-weight: 600; }

.qalb-otp-input {
  text-align: center;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0.34em;
  padding: 0 14px;
}

/* Divider */
.qalb-auth-divider {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 17px;
}
.qalb-auth-divider-text {
  font-size: 10px; letter-spacing: 0.12em;
  color: #95a397;
  text-transform: uppercase;
  white-space: nowrap;
}

/* Mode switch */
.qalb-auth-switch {
  text-align: center; font-size: 11px;
  color: #849087;
  font-family: 'DM Sans', sans-serif;
}
.qalb-auth-switch-link {
  border: 0; padding: 0; background: transparent;
  font: inherit;
  color: #167754; cursor: pointer;
  text-decoration: underline; text-underline-offset: 3px;
  transition: color 0.2s;
}
.qalb-auth-switch-link:hover { color: #0c533c; }
.qalb-auth-forgot {
  display: block; margin: -5px 0 16px auto;
  border: 0; padding: 0; background: transparent;
  color: #167754; cursor: pointer; font: inherit;
  font-size: 11px; text-decoration: underline; text-underline-offset: 3px;
}
.qalb-auth-forgot:hover { color: #0c533c; }

/* Footer ayah */
.qalb-auth-footer {
  display: flex; align-items: center; justify-content: center; gap: 12px;
  margin-bottom: 7px;
}
.qalb-auth-ayah {
  font-family: 'Amiri', serif;
  font-size: 18px; font-weight: 700;
  color: #3d6b52;
  letter-spacing: 0.02em; direction: rtl;
  white-space: nowrap;
}
.qalb-auth-ayah-trans {
  text-align: center;
  font-family: 'DM Sans', sans-serif;
  font-size: 10px;
  color: #849488;
  letter-spacing: 0.04em;
}

/* Animations */
@keyframes authFadeIn {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes shimmer {
  0%,100% { opacity: 0.8; }
  50%      { opacity: 1; }
}

@media (max-width: 520px) {
  .qalb-auth-root { padding: 76px 17px 28px; }
  .qalb-auth-home { top: 16px; left: 17px; min-height: 34px; }
  .qalb-auth-title { font-size: 32px; }
  .qalb-auth-form { padding: 22px 19px 20px; }
}
`;
