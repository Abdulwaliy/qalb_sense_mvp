import { parseReflectionSections, cleanMarkdownText } from "../utils/parseReflection.js";
import AyahActions from "./AyahActions.jsx";

/**
 * Renders a reflection either as 5 structured Islamic psychology section cards
 * or as clean prose if the reflection is unstructured.
 */
export default function StructuredReflection({
  text,
  verifiedAyah = null,
  verifiedSunnah = null,
  compact = false,
}) {
  const sections = parseReflectionSections(text);

  if (!sections) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: compact ? 10 : 12 }}>
        <p
          style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: compact ? 13.5 : 14.5,
            lineHeight: 1.78,
            color: "#1d3129",
            whiteSpace: "pre-line",
            margin: 0,
          }}
        >
          {cleanMarkdownText(text)}
        </p>

        {verifiedSunnah?.source && (
          <div
            style={{
              padding: compact ? "10px 12px" : "12px 14px",
              borderRadius: 12,
              background: "#f4f8f2",
              border: "1px solid #d5e4d4",
            }}
          >
            {verifiedSunnah.arabic && (
              <p
                dir="rtl"
                lang="ar"
                style={{
                  margin: "0 0 6px",
                  fontFamily: "'Amiri', 'Playfair Display', serif",
                  fontSize: compact ? 16 : 18,
                  lineHeight: 1.75,
                  color: "#112117",
                  textAlign: "right",
                }}
              >
                {verifiedSunnah.arabic}
              </p>
            )}
            {verifiedSunnah.transliteration && (
              <p style={{ margin: "0 0 4px", fontSize: 12, fontStyle: "italic", color: "#2d4c39" }}>
                {verifiedSunnah.transliteration}
              </p>
            )}
            {verifiedSunnah.narrator && (
              <p style={{ margin: "0 0 4px", fontSize: 11.5, fontWeight: 600, color: "#4d6356" }}>
                {verifiedSunnah.narrator}
              </p>
            )}
            {verifiedSunnah.translation && (
              <p style={{ margin: "0 0 6px", fontSize: 12.5, color: "#1d3129", lineHeight: 1.55 }}>
                “{verifiedSunnah.translation}”
              </p>
            )}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "#0d5f3f", textTransform: "uppercase" }}>
                Hadith Reference · {verifiedSunnah.source}
              </span>
              {verifiedSunnah.inBookRef && (
                <span style={{ fontSize: 10, color: "#586b61" }}>
                  {verifiedSunnah.inBookRef}{verifiedSunnah.chapterEnglish ? ` · ${verifiedSunnah.chapterEnglish}` : ""}
                </span>
              )}
            </div>
          </div>
        )}

        {verifiedAyah?.arabic && (
          <div
            style={{
              padding: compact ? "10px 12px" : "12px 14px",
              borderRadius: 12,
              background: "#f0f7ef",
              border: "1px solid #bfdeca",
              borderLeft: "3.5px solid #167754",
            }}
          >
            <p
              style={{
                margin: "0 0 4px",
                fontFamily: "'Amiri', 'Playfair Display', serif",
                fontSize: compact ? 17 : 19,
                lineHeight: 1.75,
                textAlign: "right",
                direction: "rtl",
                color: "#112117",
              }}
            >
              {verifiedAyah.arabic}
            </p>
            {verifiedAyah.translation && (
              <p style={{ margin: "0 0 4px", fontSize: 12.5, fontStyle: "italic", color: "#2d4c39" }}>
                “{verifiedAyah.translation}”
              </p>
            )}
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "#0d5f3f", textTransform: "uppercase" }}>
              Qur’anic Reference · Surah {verifiedAyah.verseKey}
            </span>
            <AyahActions
              verseKey={verifiedAyah.verseKey}
              audioUrl={verifiedAyah.audioUrl}
              compact={compact}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: compact ? 10 : 12 }}>
      {sections.map((sec) => (
        <div
          key={sec.number}
          style={{
            padding: compact ? "12px 14px" : "14px 16px",
            borderRadius: 14,
            border: sec.isAnchor ? "1px solid #bfdeca" : "1px solid #e6ede4",
            borderLeft: sec.isAnchor ? "3.5px solid #167754" : "1px solid #e6ede4",
            background: sec.isAnchor ? "#f0f7ef" : "#fcfdfa",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: sec.isAnchor ? "#ffffff" : "#167754",
                  background: sec.isAnchor ? "#167754" : "#e8f3ea",
                  padding: "2px 7px",
                  borderRadius: 999,
                }}
              >
                {sec.num}
              </span>
              <span
                style={{
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: compact ? 13.5 : 14.5,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: "#071b12",
                }}
              >
                {sec.title}
              </span>
            </div>
            {sec.tag && (
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: sec.isAnchor ? "#0d5f3f" : "#6c8073",
                }}
              >
                {sec.tag}
              </span>
            )}
          </div>
          <p
            style={{
              margin: 0,
              fontFamily: "'DM Sans', sans-serif",
              fontStyle: sec.isAnchor ? "italic" : "normal",
              fontWeight: sec.isAnchor ? 500 : 400,
              fontSize: compact ? 13 : 13.8,
              lineHeight: 1.7,
              color: sec.isAnchor ? "#123825" : "#283c30",
              whiteSpace: "pre-line",
            }}
          >
            {sec.body}
          </p>
          {sec.number === 4 && verifiedSunnah?.source && (
            <div
              style={{
                marginTop: 10,
                padding: "10px 12px",
                borderRadius: 10,
                background: "#f4f8f2",
                border: "1px solid #d5e4d4",
              }}
            >
              {verifiedSunnah.arabic && (
                <p
                  dir="rtl"
                  lang="ar"
                  style={{
                    margin: "0 0 6px",
                    fontFamily: "'Amiri', 'Playfair Display', serif",
                    fontSize: compact ? 16 : 18,
                    lineHeight: 1.75,
                    color: "#112117",
                    textAlign: "right",
                  }}
                >
                  {verifiedSunnah.arabic}
                </p>
              )}
              {verifiedSunnah.transliteration && (
                <p style={{ margin: "0 0 4px", fontSize: 12, fontStyle: "italic", color: "#2d4c39" }}>
                  {verifiedSunnah.transliteration}
                </p>
              )}
              {verifiedSunnah.narrator && (
                <p style={{ margin: "0 0 4px", fontSize: 11, fontWeight: 600, color: "#4d6356" }}>
                  {verifiedSunnah.narrator}
                </p>
              )}
              {verifiedSunnah.translation && (
                <p style={{ margin: "0 0 4px", fontSize: 12, color: "#1d3129", lineHeight: 1.5 }}>
                  “{verifiedSunnah.translation}”
                </p>
              )}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "#0d5f3f", textTransform: "uppercase" }}>
                  Hadith Reference · {verifiedSunnah.source}
                </span>
                {verifiedSunnah.inBookRef && (
                  <span style={{ fontSize: 10, color: "#586b61" }}>
                    {verifiedSunnah.inBookRef}
                  </span>
                )}
              </div>
            </div>
          )}
          {sec.isAnchor && verifiedAyah?.arabic && (
            <div
              style={{
                marginTop: 10,
                paddingTop: 10,
                borderTop: "1px solid #cde2ce",
              }}
            >
              <p
                style={{
                  margin: "0 0 4px",
                  fontFamily: "'Amiri', serif",
                  fontSize: compact ? 18 : 20,
                  lineHeight: 1.75,
                  textAlign: "right",
                  direction: "rtl",
                  color: "#071b12",
                }}
              >
                {verifiedAyah.arabic}
              </p>
              {verifiedAyah.translation && (
                <p style={{ margin: "0 0 4px", fontSize: 12.5, fontStyle: "italic", color: "#2d4c39" }}>
                  “{verifiedAyah.translation}”
                </p>
              )}
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "#0d5f3f", textTransform: "uppercase" }}>
                Qur’anic Reference · Surah {verifiedAyah.verseKey}
              </span>
              <AyahActions
                verseKey={verifiedAyah.verseKey}
                audioUrl={verifiedAyah.audioUrl}
                compact={compact}
              />
            </div>
          )}
        </div>
      ))}
      {!compact && (
        <p
          style={{
            margin: "4px 2px 0",
            padding: "10px 12px",
            borderRadius: 10,
            background: "#f7faf6",
            border: "1px solid #e4ece4",
            fontSize: 11.5,
            lineHeight: 1.55,
            color: "#52695d",
          }}
        >
          This reflection is AI-assisted. It draws upon selected Qur’anic verses, Tafsir and Hadith
          references. It is intended to support personal reflection and learning, not to provide
          religious rulings. You are encouraged to read the cited sources and consult qualified
          scholars when needed.
        </p>
      )}
    </div>
  );
}
