import { Link, useLocation } from "react-router-dom";

const NavHome = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M3 9.2 10 3.2l7 6v7.1a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 16.3V9.2Z"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" strokeLinejoin="round" />
    <path d="M8 17.8v-4.2a2 2 0 0 1 4 0v4.2"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" strokeLinecap="round" />
  </svg>
);

const NavJournal = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M3.2 4.8A1.8 1.8 0 0 1 5 3h3.6c.8 0 1.4.6 1.4 1.4v12.2c-.5-.5-1.2-.8-2-.8H5a1.8 1.8 0 0 1-1.8-1.8V4.8Z"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M16.8 4.8A1.8 1.8 0 0 0 15 3h-3.6c-.8 0-1.4.6-1.4 1.4v12.2c.5-.5 1.2-.8 2-.8H15a1.8 1.8 0 0 0 1.8-1.8V4.8Z"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

const NavHistory = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <circle cx="10" cy="10" r="6.8"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" />
    <path d="M10 6.2v4l2.6 1.6"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const NavReflect = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M10 2.5 11.7 8.3 17.5 10l-5.8 1.7L10 17.5l-1.7-5.8L2.5 10l5.8-1.7L10 2.5Z"
      fill={a ? "rgba(22, 119, 84, 0.16)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="15.4" cy="4.6" r="1" fill={a ? "#167754" : "#6b7d72"} />
  </svg>
);

const NavDigest = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <rect x="3.2" y="4.2" width="13.6" height="12.6" rx="2.5"
      fill={a ? "rgba(22, 119, 84, 0.14)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" />
    <path d="M6.8 2.8v2.6M13.2 2.8v2.6M6.2 9.2h7.6M6.2 12.6h4.8"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const NavQA = ({ a }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M4 5.2A2.2 2.2 0 0 1 6.2 3h7.6A2.2 2.2 0 0 1 16 5.2v6.6a2.2 2.2 0 0 1-2.2 2.2H8.4L4.8 17v-3H6.2A2.2 2.2 0 0 1 4 11.8V5.2Z"
      fill={a ? "rgba(22, 119, 84, 0.15)" : "none"}
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M8.5 7.2a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.7.6-.7 1.1M10 11.6h.01"
      stroke={a ? "#167754" : "#6b7d72"} strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const NAV_ITEMS = [
  { to: "/", label: "Home", Icon: NavHome },
  { to: "/journal", label: "Muḥāsabah", Icon: NavJournal },
  { to: "/history", label: "History", fullLabel: "My Reflections", Icon: NavHistory },
  { to: "/reflection-history", label: "Reflections", fullLabel: "My Reflections", Icon: NavReflect },
  { to: "/weekly-digest", label: "Weekly", fullLabel: "Weekly Reflection", Icon: NavDigest },
  { to: "/sunnah-qa", label: "Ask", fullLabel: "Ask QalbSense", Icon: NavQA },
];

export default function BottomNav() {
  const location = useLocation();

  return (
    <>
      <style>{`
        .qalb-unav {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 2px;
          padding: 8px max(8px, calc((100% - 620px) / 2)) max(12px, env(safe-area-inset-bottom));
          background: rgba(245, 247, 240, 0.98);
          border-top: 1px solid #dce5da;
          box-shadow: 0 -4px 20px rgba(17, 33, 23, 0.04);
          z-index: 50;
        }
        .qalb-unav-item {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
          cursor: pointer;
          padding: 4px 2px;
          border-radius: 12px;
          text-decoration: none;
          transition: all 0.2s;
        }
        .qalb-unav-icon-wrap {
          width: 38px;
          height: 34px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid transparent;
          transition: background 0.2s, border-color 0.2s;
        }
        .qalb-unav-item:hover .qalb-unav-icon-wrap {
          background: rgba(22, 119, 84, 0.06);
        }
        .qalb-unav-item.active .qalb-unav-icon-wrap {
          background: #e6f4ea;
          border-color: rgba(22, 119, 84, 0.16);
        }
        .qalb-unav-item:focus-visible {
          outline: 2px solid #167754;
          outline-offset: 2px;
        }
        .qalb-unav-label {
          font-size: 8.8px;
          font-weight: 500;
          letter-spacing: 0.02em;
          color: #65776c;
          font-family: 'DM Sans', sans-serif;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .qalb-unav-item.active .qalb-unav-label {
          color: #167754;
          font-weight: 700;
        }
      `}</style>
      <nav className="qalb-unav" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ to, label, fullLabel, Icon }) => {
          const active =
            location.pathname === to ||
            (to === "/history" &&
              (location.pathname === "/mood-history" || location.pathname === "/journal-history"));
          return (
            <Link
              key={to}
              to={to}
              title={fullLabel || label}
              aria-label={fullLabel || label}
              className={`qalb-unav-item${active ? " active" : ""}`}
            >
              <div className="qalb-unav-icon-wrap">
                <Icon a={active} />
              </div>
              <span className="qalb-unav-label">{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
