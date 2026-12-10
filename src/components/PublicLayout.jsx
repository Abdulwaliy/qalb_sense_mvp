import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./PublicLayout.css";

export function PublicBrandMark() {
  return (
    <span className="qs-pub-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" fill="none">
        <path d="M18 4.5 21.3 13l8.2-3.1-3.1 8.2 8.5 3.3-8.5 3.3 3.1 8.2-8.2-3.1L18 36l-3.3-8.2-8.2 3.1 3.1-8.2L1 19.4l8.5-3.3-3.1-8.2 8.2 3.1L18 4.5Z" />
        <circle cx="18" cy="19.4" r="5.1" />
      </svg>
    </span>
  );
}

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/why-we-exist", label: "Why We Exist" },
  { to: "/blog", label: "Tazkiyah Journal" },
  { to: "/privacy", label: "Privacy" },
];

export function PublicHeader({ theme = "light", spacer = true }) {
  const { pathname } = useLocation();
  // "expanded" | "compact" | "collapsed"
  const [scrollStage, setScrollStage] = useState("expanded");
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastScrollY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY || 0;
        const delta = y - lastScrollY.current;

        if (y <= 44) {
          setScrollStage("expanded");
        } else if (y > 170 && delta > 4) {
          setScrollStage("collapsed");
          setMobileOpen(false);
        } else if (delta < -6) {
          setScrollStage("compact");
        } else if (y > 44 && y <= 170) {
          setScrollStage("compact");
        }

        lastScrollY.current = y;
        ticking.current = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (to) => {
    if (to === "/") return pathname === "/";
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  const handleHeaderExpand = () => {
    if (scrollStage === "collapsed") {
      setScrollStage("compact");
    }
  };

  const wrapClass = [
    "qs-pub-header-wrap",
    theme === "dark" ? "is-dark" : "",
    scrollStage === "compact" ? "is-compact" : "",
    scrollStage === "collapsed" ? "is-collapsed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div className={wrapClass}>
        <header
          className="qs-pub-header"
          onMouseEnter={handleHeaderExpand}
          onClick={handleHeaderExpand}
        >
          <Link
            className="qs-pub-brand"
            to="/"
            aria-label="QalbSense home"
            onClick={(e) => {
              if (scrollStage === "collapsed") {
                e.preventDefault();
                setScrollStage("compact");
              } else {
                setMobileOpen(false);
              }
            }}
          >
            <PublicBrandMark />
            <span>
              qalb<span className="qs-pub-brand-accent">sense</span>
            </span>
          </Link>

          <nav className="qs-pub-nav" aria-label="Main navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={isActive(item.to) ? "active" : ""}
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="qs-pub-cta-wrap">
            <Link
              className="qs-pub-cta"
              to="/waitlist"
              onClick={() => setMobileOpen(false)}
            >
              Join Waitlist →
            </Link>
            <button
              type="button"
              className="qs-pub-mobile-btn"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              onClick={(e) => {
                e.stopPropagation();
                setMobileOpen((v) => !v);
              }}
            >
              {mobileOpen ? "✕" : "☰"}
            </button>
          </div>

          <button
            type="button"
            className="qs-pub-expand-pill"
            aria-label="Expand navigation"
            onClick={(e) => {
              e.stopPropagation();
              setScrollStage("compact");
            }}
          >
            ↓
          </button>
        </header>

        {mobileOpen && (
          <nav className="qs-pub-mobile-menu" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={isActive(item.to) ? "active" : ""}
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <Link to="/waitlist" onClick={() => setMobileOpen(false)}>
              Join Waitlist →
            </Link>
            <Link to="/login" onClick={() => setMobileOpen(false)}>
              Sign In
            </Link>
          </nav>
        )}
      </div>
      {spacer && <div className="qs-pub-header-spacer" aria-hidden="true" />}
    </>
  );
}

export function PublicFooter({ overlap = false }) {
  const [donateNotice, setDonateNotice] = useState(false);
  const donateUrl = String(import.meta.env.VITE_DONATE_URL || "").trim();

  return (
    <footer className={`qs-pub-footer${overlap ? " is-overlap" : ""}`}>
      <div className="qs-pub-footer-inner">
        <div className="qs-pub-footer-grid">
          <div>
            <Link
              className="qs-pub-brand"
              to="/"
              style={{ color: "#ffffff" }}
              aria-label="QalbSense home"
            >
              <PublicBrandMark />
              <span>
                qalb<span style={{ color: "#6ed3a7" }}>sense</span>
              </span>
            </Link>
            <p className="qs-pub-footer-motto">
              Sense your heart. Learn Tazkiyah. Return to Allah. A quiet sanctuary for structured
              heart education and private Muhasabah.
            </p>
          </div>

          <div className="qs-pub-footer-col">
            <h4>Explore</h4>
            <ul>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/why-we-exist">Why We Exist</Link>
              </li>
              <li>
                <Link to="/blog">Tazkiyah Journal</Link>
              </li>
              <li>
                <Link to="/privacy">Privacy &amp; Amanah</Link>
              </li>
            </ul>
          </div>

          <div className="qs-pub-footer-col">
            <h4>Companion</h4>
            <ul>
              <li>
                <Link to="/waitlist">Join Waitlist</Link>
              </li>
              <li>
                <Link to="/login">Sign In</Link>
              </li>
              <li>
                {donateUrl ? (
                  <a href={donateUrl} target="_blank" rel="noopener noreferrer">
                    Support QalbSense
                  </a>
                ) : (
                  <button
                    type="button"
                    className="qs-pub-footer-btn"
                    onClick={() => setDonateNotice((v) => !v)}
                  >
                    Support QalbSense
                  </button>
                )}
                {donateNotice && !donateUrl && (
                  <span className="qs-pub-footer-notice">
                    Support link opening soon — JazākAllāhu khayran.
                  </span>
                )}
              </li>
              <li>
                <button
                  type="button"
                  className="qs-pub-footer-btn"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                >
                  Back to top ↑
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="qs-pub-footer-watermark" aria-hidden="true">
          qalbsense
        </div>

        <div className="qs-pub-footer-bottom">
          <span>© 2026 Fitrah. All rights reserved.</span>
          <span>Built with care as an Amanah · Bi’idhnillāh</span>
        </div>
      </div>
    </footer>
  );
}
