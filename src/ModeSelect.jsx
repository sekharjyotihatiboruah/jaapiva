import { Icon } from "./lib/ui.jsx";
import hostVehiclesArt from "./assets/host-bike-car-premium.svg";

/** Decorative SVGs are intentionally local and vector-based: crisp on Android and PWA screens. */
function HostArt() {
  // Dedicated, static premium artwork. Never reuse the animated road vehicles here.
  return <img src={hostVehiclesArt} className="mode-illustration" alt="" draggable="false" />;
}

function DostArt() {
  return (
    <svg className="mode-illustration" viewBox="0 0 180 150" role="img" aria-label="Illustration of a traveller and a destination marker">
      <defs>
        <linearGradient id="dost-pin" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff1ce" /><stop offset="1" stopColor="#ecaa42" />
        </linearGradient>
        <linearGradient id="dost-case" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#eaf6e9" /><stop offset="1" stopColor="#a9d8c4" />
        </linearGradient>
      </defs>
      <ellipse cx="96" cy="127" rx="66" ry="12" fill="#113c4b" opacity=".23" />
      <path d="M31 121Q72 96 151 123" fill="none" stroke="#eaf5d0" strokeWidth="4" strokeDasharray="7 12" strokeLinecap="round" opacity=".9" />
      <g className="mode-art-traveller">
        <path d="M101 25C80 25 66 40 66 59c0 27 35 57 35 57s35-30 35-57c0-19-15-34-35-34Z" fill="url(#dost-pin)" stroke="#c9852e" strokeWidth="2" />
        <circle cx="101" cy="58" r="14" fill="#174754" />
        <circle cx="101" cy="58" r="7" fill="#9ad6c5" />
        <g transform="translate(21 57)">
          <path d="M16 11V4Q16-1 22-1h15q6 0 6 5v7" stroke="#cee9dc" strokeWidth="5" fill="none" />
          <rect x="10" y="9" width="41" height="59" rx="10" fill="url(#dost-case)" stroke="#82b7ae" strokeWidth="2" />
          <path d="M21 13v48m19-48v48" stroke="#71a5a0" strokeWidth="3" opacity=".65" />
          <rect x="23" y="24" width="15" height="6" rx="3" fill="#417f82" />
          <circle cx="20" cy="70" r="5" fill="#163d4a" /><circle cx="41" cy="70" r="5" fill="#163d4a" />
        </g>
      </g>
      <circle cx="146" cy="31" r="5" fill="#fff3c9" opacity=".75" />
      <path d="M145 102v12m-6-6h12" stroke="#e4f3df" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function ModeSelect({ name, onChoose }) {
  const firstName = name?.trim().split(/\s+/)[0] || "there";
  return (
    <section className="mode-picker" aria-labelledby="mode-picker-heading">
      <style>{`
        .mode-picker #mode-picker-heading .mode-welcome {
          display: block;
          box-sizing: border-box;
          width: 100%;
          margin: 0 auto 14px;
          padding: 0.55em 0.35em 0.5em;
          border: 1px solid rgba(255, 220, 153, .24);
          border-radius: 18px;
          background: radial-gradient(ellipse at 50% 0%, rgba(255, 208, 112, .20), transparent 72%),
            linear-gradient(140deg, #193c3b, #102c31);
          color: #f3f8f4;
          -webkit-text-fill-color: currentColor;
          font-size: clamp(1.35rem, 5.9vw, 2.15rem);
          line-height: 1.24;
          letter-spacing: -.02em;
          text-align: center;
          overflow-wrap: anywhere;
        }
        .mode-picker #mode-picker-heading .mode-welcome-name {
          color: #ffe1a0;
          font-size: 1.15em;
          font-weight: 800;
          text-transform: uppercase;
        }
        @supports (background-clip: text) {
          .mode-picker #mode-picker-heading .mode-welcome-name {
            background: linear-gradient(100deg, #ffedbc, #ffd17d 72%, #ffe3a7);
            background-clip: text;
            color: transparent;
          }
        }
        .mode-picker #mode-picker-heading .mode-welcome::after {
          content: "";
          display: block;
          width: 3em;
          height: 7px;
          margin: .28em auto 0;
          background: radial-gradient(circle at center, #ffd78a 2px, transparent 3px),
            linear-gradient(90deg, transparent, #f4c677a6 28%, #f4c677a6 72%, transparent) center / 100% 1px no-repeat;
        }
        @media (forced-colors: active) {
          .mode-picker #mode-picker-heading .mode-welcome-name { color: CanvasText; }
        }
        .mode-picker .mode-card-stack .mode-card {
          cursor: pointer;
          box-shadow: inset 0 1px 0 #ffffff42, 0 4px 0 #102e31, 0 9px 18px #102e3140;
          transition: transform .18s ease, box-shadow .18s ease;
        }
        @media (hover: hover) and (pointer: fine) {
          .mode-picker .mode-card-stack .mode-card:hover {
            transform: translateY(-2px);
            box-shadow: inset 0 1px 0 #ffffff55, 0 6px 0 #102e31, 0 12px 20px #102e3152;
          }
        }
        .mode-picker .mode-card-stack .mode-card:active {
          transform: translateY(3px);
          box-shadow: inset 0 1px 0 #ffffff33, 0 1px 0 #102e31, 0 3px 8px #102e3140;
        }
        .mode-picker .mode-card-stack .mode-card:focus-visible {
          outline: 3px solid #c58b33;
          outline-offset: 3px;
        }
        .mode-picker .mode-card-action {
          position: relative;
          isolation: isolate;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: .5rem;
          box-sizing: border-box;
          width: 100%;
          margin-top: .75rem;
          padding: .68rem .85rem;
          overflow: hidden;
          border: 1px solid #ffffff66;
          border-radius: 12px;
          background: linear-gradient(180deg, #fff0c4, #e9b45e);
          box-shadow: inset 0 1px 0 #fff9e2, 0 2px 0 #825723;
          color: #30220c;
          font-size: .875rem;
          font-weight: 800;
          line-height: 1.25;
          text-align: start;
        }
        .mode-picker .mode-card-dost .mode-card-action {
          background: linear-gradient(180deg, #e9fbf6, #a5ddca);
          box-shadow: inset 0 1px 0 #f3fff9, 0 2px 0 #357669;
          color: #143c34;
        }
        .mode-picker .mode-card-action::before {
          content: "";
          position: absolute;
          z-index: -1;
          inset: 0 auto 0 0;
          width: 36%;
          background: linear-gradient(105deg, transparent 12%, #ffffff87 50%, transparent 88%);
          transform: translateX(-110%);
          animation: jaapiva-mode-action-sweep 5s ease-in-out infinite;
        }
        .mode-picker .mode-card-dost .mode-card-action::before {
          animation-delay: 1.25s;
        }
        @keyframes jaapiva-mode-action-sweep {
          0%, 68% { transform: translateX(-110%); }
          90%, 100% { transform: translateX(300%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .mode-picker .mode-card-stack .mode-card { transition: none; }
          .mode-picker .mode-card-action::before { animation: none; }
        }
        /* This style is mounted only while the mode chooser is open. */
        .shell.home-shell {
          height: calc(100vh - env(safe-area-inset-top, 0px));
          height: calc(100dvh - env(safe-area-inset-top, 0px));
          padding-bottom: env(safe-area-inset-bottom, 0px);
          display: flex;
          flex-direction: column;
          overflow: clip;
        }
        .home-shell > :not(.mode-picker) { flex-shrink: 0; }
        .home-shell > .home-header { margin-bottom: 0; }
        .home-shell .mode-picker {
          flex: 1;
          min-height: 0;
          container: chooser / size;
          display: grid;
          grid-template-rows: auto minmax(0, 1fr) auto;
          padding: 8px 0 14px;
          animation: none;
        }
        .mode-picker .mode-picker-intro { padding: 0 0 1.6cqh; }
        .mode-picker #mode-picker-heading { font-size: clamp(22px, 4.6cqh, 36px); }
        .mode-picker #mode-picker-heading .mode-welcome {
          margin-bottom: 1.2cqh;
          padding: .36em .45em;
          font-size: clamp(16px, min(5.2cqw, 3.3cqh), 26px);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .mode-picker .mode-picker-subtitle { margin-top: 5px; line-height: 1.3; }
        .mode-picker .mode-card-stack {
          grid-template-rows: auto auto;
          align-content: start;
          gap: clamp(10px, 1.8cqh, 14px);
          width: 95%;
          height: auto;
          max-height: none;
          min-height: 0;
          place-self: start center;
          padding-bottom: 6px; /* room for the pressed-button shadow */
        }
        .mode-picker .mode-card-stack .mode-card {
          display: grid;
          grid-template-rows: auto auto auto;
          row-gap: 4px;
          box-sizing: border-box;
          width: 100%;
          height: auto;
          min-height: 0;
          min-width: 0;
          padding: clamp(7px, 1.3cqh, 12px) clamp(10px, 3.4cqw, 15px);
          border-radius: 20px;
        }
        .mode-picker .mode-card-topline { margin: 0; padding: 0; min-height: 0; line-height: 1.2; }
        /* A set body height keeps both cards identical and compact. */
        .mode-picker .mode-card-body {
          position: relative;
          display: flex;
          align-items: flex-start;
          height: clamp(58px, 17cqh, 120px);
          min-height: 0;
          margin: 0;
          padding: 0;
        }
        .mode-picker .mode-card-copy { margin: 0; padding: 0; max-width: 55%; }
        .mode-picker .mode-card-heading { margin: 0; line-height: 1.05; font-size: clamp(20px, min(8cqw, 4.4cqh), 32px); }
        .mode-picker .mode-card-role { margin-top: 3px; padding: 1px 8px; }
        .mode-picker .mode-card-info { margin-top: 4px; line-height: 1.25; }
        .mode-picker .mode-card-visual { position: absolute; top: 0; right: -2%; bottom: 0; width: 46%; height: 100%; }
        .mode-picker .mode-illustration { width: 100%; height: 100%; object-fit: contain; }
        .mode-picker .mode-card-action { margin: 0; min-height: 44px; padding: 6px 12px; }
        .mode-picker .mode-picker-footnote { margin: 2cqh 0 0; }
        @container chooser (height < 680px) {
          .mode-picker .mode-picker-subtitle, .mode-picker #mode-picker-heading .mode-welcome::after { display: none; }
        }
        @container chooser (height < 600px) {
          .mode-picker .mode-card-info, .mode-picker .mode-picker-footnote { display: none; }
        }
        @container chooser (height < 450px) {
          .mode-picker .mode-card-topline, .mode-picker #mode-picker-heading .mode-welcome { display: none; }
          .mode-picker .mode-card-body { grid-row: 2; }
        }
        @container chooser (height < 330px) {
          .mode-picker .mode-card-role { display: none; }
          .mode-picker .mode-card-stack { grid-template-columns: repeat(2,minmax(0,1fr)); grid-template-rows: 1fr; }
          .mode-picker .mode-card-action { font-size: 12px; padding: 4px; }
          .mode-picker .mode-card-stack { width: 100%; }
          .mode-picker .mode-card-heading { font-size: min(5cqw, 25px); }
        }
        @container chooser (height < 160px) {
          .mode-picker .mode-card-action, .mode-picker .mode-card-visual { display: none; }
        }
      `}</style>
      <div className="mode-picker-intro">
        <h1 id="mode-picker-heading">
          <span className="mode-welcome">Welcome, <strong className="mode-welcome-name">{firstName}</strong></span>
          Choose your <span>mode.</span>
        </h1>
        <p className="mode-picker-subtitle">Driving or travelling? Choose how you'd like to use Jaapiva today.</p>
      </div>
      <div className="mode-card-stack">
        <button type="button" className="mode-card mode-card-host" onClick={() => onChoose("host")}
          aria-label="Continue as Host. Post a ride and share your empty seats">
          <span className="mode-card-shine" aria-hidden="true" />
          <span className="mode-card-topline"><span className="mode-card-kicker">OFFER A SEAT</span></span>
          <span className="mode-card-body">
            <span className="mode-card-copy">
              <span className="mode-card-heading">Host</span>
              <span className="mode-card-role">Driver</span>
              <span className="mode-card-info">Post a ride. Share your empty seats.</span>
            </span>
            <span className="mode-card-visual" aria-hidden="true"><HostArt /></span>
          </span>
          <span className="mode-card-action">
            Continue as Host <span aria-hidden="true"><Icon name="chevron" size={17} /></span>
          </span>
        </button>
        <button type="button" className="mode-card mode-card-dost" onClick={() => onChoose("dost")}
          aria-label="Continue as Traveller. Find rides and manage your trips">
          <span className="mode-card-shine" aria-hidden="true" />
          <span className="mode-card-topline"><span className="mode-card-kicker">FIND A SEAT</span></span>
          <span className="mode-card-body">
            <span className="mode-card-copy">
              <span className="mode-card-heading">Traveller</span>
              <span className="mode-card-role">Passenger</span>
              <span className="mode-card-info">Find a ride. Get where you're going.</span>
            </span>
            <span className="mode-card-visual" aria-hidden="true"><DostArt /></span>
          </span>
          <span className="mode-card-action">
            Continue as Traveller <span aria-hidden="true"><Icon name="chevron" size={17} /></span>
          </span>
        </button>
      </div>
      <p className="mode-picker-footnote"><Icon name="swap" size={16} /> One account, both modes. Switch anytime.</p>
    </section>
  );
}
