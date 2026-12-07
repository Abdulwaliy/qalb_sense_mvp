import { Link } from "react-router-dom";
import { getUserPreferences } from "../utils/preferences.js";

export function BrandMark({ size = 24, color = "#058554", innerFill = "#ffffff" }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-flex",
        width: size,
        height: size,
        color,
        flexShrink: 0,
      }}
    >
      <svg viewBox="0 0 36 36" fill="none" style={{ width: "100%", height: "100%" }}>
        <path
          d="M18 4.5 21.3 13l8.2-3.1-3.1 8.2 8.5 3.3-8.5 3.3 3.1 8.2-8.2-3.1L18 36l-3.3-8.2-8.2 3.1 3.1-8.2L1 19.4l8.5-3.3-3.1-8.2 8.2 3.1L18 4.5Z"
          fill="currentColor"
        />
        <circle cx="18" cy="19.4" r="5.1" fill={innerFill} />
      </svg>
    </span>
  );
}

export function BrandLogo({
  size = 22,
  wordSize = 17,
  inkColor = "#071b12",
  accentColor = "#058554",
  innerFill = "#ffffff",
}) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: Math.max(6, Math.round(size * 0.34)),
        fontFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
        fontSize: wordSize,
        fontWeight: 800,
        letterSpacing: "-0.055em",
        lineHeight: 1,
        color: inkColor,
      }}
    >
      <BrandMark size={size} color={accentColor} innerFill={innerFill} />
      <span>
        qalb<span style={{ color: accentColor, fontWeight: 600 }}>sense</span>
      </span>
    </span>
  );
}

export function AppTopBar({ landingUrl, user, logout }) {
  const prefs = getUserPreferences(user?.uid);
  const label = prefs.displayName || user?.displayName || user?.email?.split("@")[0] || "Settings";

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "16px 20px 0",
      }}
    >
      <a
        href={landingUrl}
        aria-label="Back to QalbSense landing page"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 7,
          textDecoration: "none",
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: "#058554" }} aria-hidden="true">
          ←
        </span>
        <BrandLogo size={20} wordSize={16.5} innerFill="#f5f7f0" />
      </a>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Link
          to="/settings"
          aria-label="Profile and Settings"
          title="Profile & Settings"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            background: "#ffffff",
            border: "1px solid #d5e0d5",
            borderRadius: 999,
            padding: "5px 10px",
            textDecoration: "none",
            fontSize: 11,
            fontWeight: 600,
            color: "#1d3129",
            maxWidth: 130,
          }}
        >
          <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
            <circle cx="10" cy="7" r="3.2" stroke="#167754" strokeWidth="1.6" />
            <path d="M4.2 16.5c.8-2.8 3-4.2 5.8-4.2s5 1.4 5.8 4.2" stroke="#167754" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {label}
          </span>
        </Link>
        <button
          type="button"
          onClick={logout}
          style={{
            background: "#ffffff",
            border: "1px solid #d5e0d5",
            borderRadius: 999,
            padding: "5px 12px",
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 10.5,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "#52685c",
            cursor: "pointer",
            transition: "border-color 0.2s, color 0.2s",
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
