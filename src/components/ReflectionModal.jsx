import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import StructuredReflection from "./StructuredReflection.jsx";

const MODAL_STYLES = `
  @keyframes qalb-modal-fadein {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
  @keyframes qalb-modal-slideup {
    from { opacity: 0; transform: translateY(28px) scale(0.98); }
    to   { opacity: 1; transform: translateY(0)   scale(1); }
  }
  .qalb-modal-overlay {
    position: fixed;
    inset: 0;
    z-index: 120;
    background: rgba(10, 24, 16, 0.22);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px 16px;
    overscroll-behavior: contain;
    animation: qalb-modal-fadein 0.18s ease both;
    will-change: opacity;
  }
  .qalb-modal-card {
    width: 100%;
    max-width: 620px;
    max-height: 86vh;
    display: flex;
    flex-direction: column;
    border-radius: 22px;
    border: 1px solid rgba(213, 226, 211, 0.9);
    background: rgba(255, 255, 255, 0.98);
    box-shadow: 0 8px 40px rgba(17, 33, 23, 0.14);
    overflow: hidden;
    animation: qalb-modal-slideup 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
    will-change: transform, opacity;
  }
`;

export default function ReflectionModal({
  isOpen,
  onClose,
  mood,
  date,
  time,
  text,
  verifiedAyah = null,
  journalContent = "",
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onCloseRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  if (!isOpen || (!text && !journalContent)) return null;

  const isJournalOnly = !text && Boolean(journalContent);

  return createPortal(
    <>
      <style>{MODAL_STYLES}</style>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Full reflection"
        className="qalb-modal-overlay"
        onClick={onClose}
      >
      <div
        className="qalb-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top accent */}
        <div style={{ height: 3, background: "linear-gradient(90deg, #167754, #a48a49, #167754)" }} />

        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "16px 20px",
            borderBottom: "1px solid #edf1ea",
            background: "#fcfdfa",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span
                style={{
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: 17.5,
                  fontWeight: 700,
                  letterSpacing: "-0.025em",
                  color: "#071b12",
                }}
              >
                {isJournalOnly ? "✎ From Your Journal" : "✦ A Reflection to Consider"}
              </span>
              {mood && (
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    padding: "2px 10px",
                    borderRadius: 999,
                    border: "1px solid #c0decb",
                    background: "#eef6f0",
                    color: "#167754",
                  }}
                >
                  {mood}
                </span>
              )}
            </div>
            {(date || time) && (
              <div style={{ fontSize: 11.5, color: "#687b6f", marginTop: 3 }}>
                {date}{time ? ` · ${time}` : ""}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close reflection"
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              border: "1px solid #dce5da",
              background: "#ffffff",
              color: "#3d5446",
              fontSize: 16,
              fontWeight: 600,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div style={{ padding: "18px 20px 22px", overflowY: "auto" }}>
          {text && <StructuredReflection text={text} verifiedAyah={verifiedAyah} />}

          {journalContent && (
            <div
              style={{
                marginTop: text ? 16 : 0,
                padding: isJournalOnly ? "16px 18px" : "12px 14px",
                borderRadius: 14,
                background: "#f7faf6",
                border: "1px solid #e2e9df",
              }}
            >
              {text && (
                <div
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#586b61",
                    marginBottom: 6,
                  }}
                >
                  From your journal
                </div>
              )}
              <p
                style={{
                  margin: 0,
                  fontSize: isJournalOnly ? 14.5 : 13,
                  lineHeight: 1.75,
                  color: "#1d3129",
                  fontStyle: isJournalOnly ? "normal" : "italic",
                  whiteSpace: "pre-line",
                }}
              >
                {journalContent}
              </p>
            </div>
          )}
        </div>
      </div>
      </div>
    </>,
    document.body
  );
}
