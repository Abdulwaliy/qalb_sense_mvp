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
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {user?.email && (
          <span style={{ fontSize: 11, color: "#687d71", letterSpacing: "0.01em" }}>
            {user.email.split("@")[0]}
          </span>
        )}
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
