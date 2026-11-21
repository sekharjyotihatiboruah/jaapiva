import { useState } from "react";

export const VEHICLE_ICON = { bike: "🏍️", car: "🚗", scooty: "🛵", auto_van: "🛺" };

const COLORS = ["#2f8a57", "#b3261e", "#b86e00", "#2b6cb0", "#7b4bb3", "#0f766e"];

export function Avatar({ name = "?", url, size = 44 }) {
  const [bad, setBad] = useState(false);
  const initials = (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  const color = COLORS[[...(name || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  if (url && !bad) return <img className="avatar" style={style} src={url} alt="" loading="lazy" onError={() => setBad(true)} />;
  return <span className="avatar" style={{ ...style, background: color }} aria-hidden="true">{initials}</span>;
}

const ICONS = {
  directions: <><path d="M12 2 22 12 12 22 2 12Z" /><path d="M9 15v-4h6m-2-2 2 2-2 2" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  car: <><path d="M5 16l1.6-5.6A2 2 0 018.5 9h7a2 2 0 011.9 1.4L19 16" /><path d="M4 16h16v3H4zM7 19v1.5M17 19v1.5" /></>,
  ticket: <path d="M4 8a2 2 0 002-2h12a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H6a2 2 0 00-2-2v-2a2 2 0 000-4z" />,
  shield: <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />,
  shieldcheck: <><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" /><path d="M8.6 12.2l2.4 2.4 4.4-4.6" /></>,
  camera: <><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  swap: <path d="M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  refresh: <path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7" />,
  bell: <><path d="M6 9a6 6 0 1112 0c0 5 2 6 2 6H4s2-1 2-6" /><path d="M10 19a2 2 0 004 0" /></>,
  star: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" />,
  user: <><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" /></>,
  upload: <><path d="M12 16V5M8 9l4-4 4 4" /><path d="M5 19h14" /></>,
  phone: <path d="M6.5 4h3l1.5 4-2 1.3a10 10 0 005.7 5.7L16 13l4 1.5v3a2 2 0 01-2 2A14 14 0 014.5 6a2 2 0 012-2z" />,
  share: <><circle cx="6" cy="12" r="2.3" /><circle cx="17" cy="6" r="2.3" /><circle cx="17" cy="18" r="2.3" /><path d="M8 11l7-4M8 13l7 4" /></>,
  alert: <><path d="M12 4l9 15H3z" /><path d="M12 10v4M12 16.6v.4" /></>,
  trash: <><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></>,
};

export function Icon({ name, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
  );
}

export function Wordmark({ transparent = false }) {
  return <img className="wm" src={transparent ? "/jaapiva-logo-transparent.png" : "/jaapiva-logo.png"} width={440} height={228} alt="Jaapiva" />;
}

export function Defs() {
  return (
    <defs>
      <linearGradient id="gWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#e7ebef" /><stop offset="1" stopColor="#bcc5ce" /></linearGradient>
      <linearGradient id="gGlass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a7b92" /><stop offset="1" stopColor="#19293a" /></linearGradient>
      <linearGradient id="gCyan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3ad6f2" /><stop offset="1" stopColor="#0a6585" /></linearGradient>
      <linearGradient id="gPink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f56b95" /><stop offset="1" stopColor="#a8124a" /></linearGradient>
      <linearGradient id="gMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f7fa" /><stop offset="1" stopColor="#7f8b98" /></linearGradient>
      <linearGradient id="gLamp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fffbe3" /><stop offset="1" stopColor="#ffc933" /></linearGradient>
      <linearGradient id="gRoad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#264431" /><stop offset="1" stopColor="#0c2016" /></linearGradient>
      <radialGradient id="gGlow"><stop offset="0" stopColor="#fff3bd" stopOpacity=".95" /><stop offset="1" stopColor="#fff3bd" stopOpacity="0" /></radialGradient>
    </defs>
  );
}

// Wheels are drawn around (0,0) and spin about their own centre. Tread marks make the rotation visible.
function Wheel({ cx, cy, r }) {
  const k = r / 5.5;
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <g className="wheel">
        <circle r={r} fill="#12161b" />
        <circle r={r * 0.9} fill="none" stroke="#3a424c" strokeWidth=".55" strokeDasharray="1.1 1.3" />
        <circle r={r * 0.7} fill="url(#gMetal)" />
        <path transform={`scale(${k})`} fill="#4b5663"
          d="M0-3.7L1.05-1.3L3.5-1.15L1.6.55L2.2 3.05L0 1.75L-2.2 3.05L-1.6.55L-3.5-1.15L-1.05-1.3Z" />
        <circle r={r * 0.17} fill="#0f172a" />
      </g>
    </g>
  );
}

const Shadow = ({ w, y }) => <ellipse cx={w / 2} cy={y} rx={w * 0.47} ry="1.5" fill="#000" opacity=".3" />;

// Toyota Innova (white), seen from the side, facing right. Box 62 x 34, wheels touch y = 34.
export function Innova() {
  return (
    <g>
      <path d="M2.5 28V16Q2.5 14 4.4 13.4L6.6 8Q7.3 6 9.6 6H37Q39.4 6 41 7.8L48.5 16L58.5 17.8Q62 18.8 62 22.5V28Z" fill="url(#gWhite)" />
      <path d="M3 24.2H61" stroke="#59636d" strokeWidth="1.5" />
      <path d="M5 16.2H48" stroke="#b3bbc3" strokeWidth=".6" />
      <path d="M10 5.3H35.6" stroke="#8f99a3" strokeWidth=".9" strokeLinecap="round" />
      <path d="M8.3 9.2Q8.7 7.7 10.1 7.7H15V15.4H7.3Z" fill="url(#gGlass)" />
      <path d="M16.4 7.7H28V15.4H16.4Z" fill="url(#gGlass)" />
      <path d="M29.4 7.7H37Q38.6 7.7 39.7 8.9L46.2 15.4H29.4Z" fill="url(#gGlass)" />
      <path d="M19 11Q18.6 7.6 21.4 7.6Q24.2 7.6 23.8 11L24 14.6H18.8Z" fill="#2b1b17" />
      <circle cx="21.4" cy="11" r="2" fill="#e2b48c" />
      <circle cx="23.3" cy="11.2" r=".45" fill="#c99b74" />
      <path d="M17.4 15.4Q18.2 13.4 21.4 13.4Q24.4 13.4 25.4 15.4Z" fill="#e0559a" />
      <circle cx="35.2" cy="11" r="2.1" fill="#c68a5a" />
      <path d="M33 10.4Q33 8.2 35.2 8.2Q37.4 8.2 37.4 10.4Q35.2 9.4 33 10.4Z" fill="#1a1210" />
      <circle cx="37.2" cy="11.3" r=".45" fill="#a86f45" />
      <path d="M31.4 15.4Q32 13.4 35.2 13.4Q38.2 13.4 39 15.4Z" fill="#2b6cb0" />
      <path d="M9 7.7L12.6 7.7L8.6 15.4H7.3Z M17.4 7.7L20.6 7.7L17 15.4H16.4Z M30.2 7.7L33.6 7.7L30 15.4H29.4Z" fill="#fff" opacity=".16" />
      <path d="M15.2 7.7V24M28.7 7.7V24M39.4 9V24" stroke="#aab3bb" strokeWidth=".5" />
      <rect x="23" y="17.2" width="3" height=".9" rx=".4" fill="#8e98a2" />
      <rect x="36" y="17.2" width="3" height=".9" rx=".4" fill="#8e98a2" />
      <path d="M41.6 14.4H44.6L43.8 16.2H41.2Z" fill="#1d252d" />
      <rect x="2.3" y="14.2" width="1.7" height="6.6" rx=".8" fill="#ff3b30" />
      <rect x="2.1" y="25.2" width="6" height="2.8" fill="#2a323a" />
      <path d="M55.6 17.6L61.7 19.4Q62.2 20.7 61.4 21.8L55.4 20.6Z" fill="url(#gLamp)" />
      <rect x="60.3" y="21.6" width="1.7" height="3.6" rx=".6" fill="#d3d9df" />
      <path d="M55.5 25H62V28H55.5Z" fill="#2a323a" />
      <circle cx="58.8" cy="26.4" r=".9" fill="#ffd54a" />
      <path d="M8 28A7 7 0 0 1 22 28Z M42 28A7 7 0 0 1 56 28Z" fill="#0d1116" />
      <Wheel cx={15} cy={28.5} r={5.5} />
      <Wheel cx={49} cy={28.5} r={5.5} />
      <g transform="translate(25.6 15.4)"><g className="armwave">
        <path d="M0 0Q1.8-4 0-8" stroke="#e2b48c" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <circle cy="-9" r="1.5" fill="#e2b48c" />
      </g></g>
    </g>
  );
}

// Yamaha MT-15: naked sports bike, gold USD forks, cyan tank. A man rides, a woman sits pillion. Box 62 x 36.
export function MT15() {
  return (
    <g>
      <path d="M17.6 8Q12 9.6 9.6 15.4" stroke="#f6c445" strokeWidth="1.5" fill="none" className="flutter" />
      <path d="M19 15.6L20 6.4" stroke="#e0559a" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M19.4 16L24.6 20.2L23.6 24.4" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M20.6 8.4L27.4 11" stroke="#e0559a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M17.4 3.4Q13.4 4 12.8 8.6" stroke="#2b1b17" strokeWidth="1.2" fill="none" className="flutter" />
      <circle cx="20.4" cy="3.2" r="2.5" fill="#f472b6" />
      <path d="M21.4 2.4Q23.4 2.6 23.2 4.2L21.6 4.2Z" fill="#fde2ee" opacity=".85" />
      <path d="M10 29L27 25" stroke="#2b2f36" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M15 17L21 26.4" stroke="#d9822b" strokeWidth="1.3" />
      <path d="M24.5 21H38L36 29H26.5Z" fill="#444c56" />
      <rect x="27" y="17.8" width="9.4" height="4" rx="1" fill="#5a636e" />
      <path d="M27.5 19.2H36M27.5 20.6H36" stroke="#3a424c" strokeWidth=".5" />
      <path d="M26 28.2H40L38.4 31H27Z" fill="#1f2630" />
      <rect x="5" y="24" width="16" height="3" rx="1.5" fill="#2b323b" transform="rotate(-9 13 25.5)" />
      <rect x="5" y="24" width="4" height="3" rx="1.5" fill="#c3cbd3" transform="rotate(-9 13 25.5)" />
      <path d="M6 12.6Q8 10.8 12 11.6L17 13.8V16H8.4Q5.6 15.2 6 12.6Z" fill="#242a33" />
      <rect x="5" y="12.4" width="2.5" height="1.5" rx=".6" fill="#ff3b30" />
      <path d="M16.6 14.8Q22 13.4 29 13.8V16.2L17 16.4Z" fill="#171b21" />
      <path d="M31 11.2Q35 8 42 9.2L47 12Q47.6 14.4 45 15L38.4 16.4L31.4 16.2Q29 14 31 11.2Z" fill="url(#gCyan)" />
      <path d="M37 12L46.6 12.8L44.6 15.7L38 16.2Z" fill="#073f55" opacity=".5" />
      <path d="M32.6 11.4Q36 9.4 41 10" stroke="#fff" strokeWidth=".7" opacity=".55" fill="none" />
      <path d="M47 11.6L52 29" stroke="#d4a017" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M50 21.6L52 29" stroke="#12161b" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M46 21.6Q52 17.6 58 21.6" stroke="#0b6f8f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M46.4 6.2L51 5.6Q53.8 5.8 54.8 8.4L54.4 11.6L47.8 11.4Z" fill="#232a33" />
      <path d="M50.6 7.6L54.6 8.6L54.6 9.9L51 9.2Z" fill="url(#gLamp)" />
      <path d="M45.2 6.2L46.4 3.6L48.2 6.2Z" fill="#9ed6ea" opacity=".75" />
      <path d="M46 8.8L44.4 6.6" stroke="#111" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M45.4 6.2L46 3.4" stroke="#111" strokeWidth=".9" />
      <ellipse cx="46.2" cy="3.1" rx="1.3" ry=".75" fill="#222" />
      <path d="M28.4 13.2L36.4 7.6" stroke="#1e293b" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M31 11.8L34.6 9.4" stroke="#e11d48" strokeWidth=".9" opacity=".85" />
      <path d="M36 8.4L44.6 8.4" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
      <circle cx="45" cy="8.4" r="1" fill="#0f172a" />
      <path d="M28 13.8L34.6 17.4L33.6 24.4" stroke="#3b5b8c" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="39" cy="4.2" r="2.6" fill="#161a20" />
      <path d="M40 3.2Q42.2 3.5 41.7 5.3L39.9 5.1Z" fill="#7dd3fc" />
      <Wheel cx={10} cy={29} r={7} />
      <Wheel cx={52} cy={29} r={7} />
    </g>
  );
}

// Hero Pleasure scooty (pearl pink) with a woman rider. Box 50 x 31.
export function Pleasure() {
  return (
    <g>
      <path d="M23.4 7.4Q18 9.6 15 15" stroke="#fb923c" strokeWidth="1.6" fill="none" className="flutter" />
      <path d="M24.8 4.8Q21 6.2 21.4 10.4" stroke="#2b1b17" strokeWidth="1.4" fill="none" />
      <circle cx="27.4" cy="4.4" r="2.3" fill="#e2b48c" />
      <circle cx="29.3" cy="4.7" r=".4" fill="#c99b74" />
      <path d="M24.6 3.6Q24.6 .6 27.4 .6Q30.2 .6 30.2 3.6Z" fill="#f8fafc" />
      <path d="M23.4 7.2Q27.2 5.8 30.4 7.4L30 13.4H23Z" fill="#f6c445" />
      <path d="M29.6 8.4Q33 10.6 36.4 7.4" stroke="#f6c445" strokeWidth="1.9" fill="none" strokeLinecap="round" />
      <path d="M5 12.4Q12 10.6 22 11.8V14H5Z" fill="#2b2328" />
      <path d="M5.4 11.2Q11 9.6 17.6 10.6" stroke="#d3d9df" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <path d="M3 26Q2 14 11 13.4H20Q26 13.4 27 19V22.4H3Z" fill="url(#gPink)" />
      <path d="M4.6 16Q8 14.4 13 14.6" stroke="#fff" strokeWidth=".7" opacity=".5" fill="none" />
      <rect x="2" y="14.4" width="1.7" height="3" rx=".8" fill="#ff3b30" />
      <path d="M20 22.4H32V25.2H20Z" fill="#8c1244" />
      <rect x="21" y="21.2" width="10" height="1.3" fill="#2a2024" />
      <path d="M31 22.4Q31 14 34 9L38 8.4Q38.8 15 40.2 22.4Z" fill="url(#gPink)" />
      <path d="M36 6.4Q40 5 43 7.8Q44.2 10 42.6 11L36.8 10.4Z" fill="url(#gPink)" />
      <circle cx="42.2" cy="8.8" r="1.7" fill="url(#gLamp)" />
      <path d="M36.6 6L34.6 4.2" stroke="#222" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M35.4 4L36.4 1.8" stroke="#222" strokeWidth=".9" />
      <ellipse cx="36.8" cy="1.6" rx="1.2" ry=".7" fill="#222" />
      <path d="M41 11L42 26" stroke="#9aa5b0" strokeWidth="1.8" />
      <path d="M38.2 19.6Q42 16.6 46 20.2" stroke="#d63b6a" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M25.4 13.6L30 16.6L31 21.2" stroke="#334155" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="29.4" y="20.6" width="3.6" height="1.5" rx=".7" fill="#1f2937" />
      <path d="M3 22Q8 17 13 22Z" fill="#0d1116" />
      <Wheel cx={8} cy={26} r={5} />
      <Wheel cx={42} cy={26} r={5} />
    </g>
  );
}

function Palm({ x, h = 34, delay = 0 }) {
  return (
    <g transform={`translate(${x} 96)`}>
      <g className="palm" style={{ animationDelay: `${delay}s` }}>
        <path d={`M0 0Q1 ${-h / 2} 0 ${-h}`} stroke="#14432a" strokeWidth="2" fill="none" />
        <g transform={`translate(0 ${-h})`} stroke="#14532d" strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M0 0Q-8-5-14 3" /><path d="M0 0Q8-5 14 3" /><path d="M0 0Q-5-9-10-3" /><path d="M0 0Q5-9 10-3" />
        </g>
      </g>
    </g>
  );
}

export function Scene() {
  return (
    <svg className="scene" viewBox="0 0 400 128" aria-hidden="true">
      <Defs />
      <circle cx="344" cy="30" r="30" fill="url(#gGlow)" />
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1="344" y1="30" x2="344" y2="13" stroke="#f6c445" strokeWidth="2.2" strokeLinecap="round" opacity=".85"
          transform={`rotate(${i * 45} 344 30)`} />
      ))}
      <circle cx="344" cy="30" r="12" fill="#f6c445" />
      <g className="cloud c1"><ellipse cx="0" cy="26" rx="17" ry="6" fill="#fff" opacity=".85" /><ellipse cx="11" cy="21" rx="10" ry="6" fill="#fff" opacity=".85" /></g>
      <g className="cloud c2"><ellipse cx="0" cy="46" rx="13" ry="5" fill="#fff" opacity=".7" /><ellipse cx="8" cy="42" rx="8" ry="5" fill="#fff" opacity=".7" /></g>
      <path d="M0 72L38 54L78 68L128 46L180 66L232 50L290 70L342 54L400 68V100H0Z" fill="rgba(255,255,255,.1)" />
      <path d="M0 80Q70 44 140 70T280 64T400 56V100H0Z" fill="rgba(255,255,255,.16)" />
      <path d="M0 92Q100 66 200 86T400 78V100H0Z" fill="rgba(255,255,255,.24)" />
      <g fill="none" stroke="rgba(255,255,255,.2)" strokeWidth=".8">
        <path d="M0 95Q100 71 200 90T400 83" /><path d="M0 98Q100 76 200 93T400 88" />
      </g>
      <g fill="#1d5a3a">
        {[16, 92, 118, 150, 176, 214, 248, 322, 356, 384].map((x, i) => <circle key={x} cx={x} cy={90 + (i % 3)} r={3.2 + (i % 2)} />)}
      </g>
      <Palm x={34} h={38} />
      <Palm x={58} h={30} delay={-1.5} />
      <Palm x={286} h={34} delay={-0.8} />
      <rect x="0" y="94" width="400" height="34" fill="url(#gRoad)" />
      <rect x="0" y="94" width="400" height="2.2" fill="#f6c445" opacity=".55" />
      <rect x="0" y="96.2" width="400" height="3" fill="#fff" opacity=".06" />
      <line x1="0" y1="111" x2="400" y2="111" stroke="#f6c445" strokeWidth="2.4" strokeDasharray="12 10" />
      <line x1="0" y1="126.4" x2="400" y2="126.4" stroke="#fff" strokeWidth="1" opacity=".35" />

      <g transform="translate(0 74)">
        <g className="drive r v-innova"><Shadow w={62} y={34.4} /><g className="bob"><Innova /></g>
          <g transform="translate(12 -14)"><g className="hibub">
            <rect width="32" height="14" rx="7" fill="#fff" />
            <path d="M8 13L11 18L14 13Z" fill="#fff" />
            <text x="16" y="10" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1f4a31">Hi 👋</text>
          </g></g>
        </g>
      </g>
      <g transform="translate(0 77)">
        <g className="drive r v-pleasure"><Shadow w={50} y={31.4} /><g className="bob"><Pleasure /></g></g>
      </g>
      <g transform="translate(0 88)">
        <g className="drive l v-mt"><g transform="translate(62 0) scale(-1 1)"><Shadow w={62} y={36.4} /><g className="bob"><MT15 /></g></g></g>
      </g>
    </svg>
  );
}

export function Hero({ title, text, className = "", before, children }) {
  return (
    <div className={`hero ${className}`}>
      <div className="herotxt">{before}<h1>{title}</h1>{text && <p>{text}</p>}{children}</div>
      <Scene />
    </div>
  );
}

// A dotted road between pickup and drop, with a car on its way.
export function RouteTrack({ from, to }) {
  return (
    <div className="track" aria-hidden="true">
      <span className="tdot" /><span className="tline" /><span className="tdot end" />
      <svg className="trackcar" viewBox="0 0 62 34"><Defs /><Innova /></svg>
      <small className="tfrom">{from}</small><small className="tto">{to}</small>
    </div>
  );
}

// A small car driving along a dotted road: used while something loads.
export function Driving() {
  return (
    <svg className="driving" viewBox="0 0 300 46" aria-label="Loading" role="img">
      <Defs />
      <line x1="0" y1="41" x2="300" y2="41" stroke="#e3a72f" strokeWidth="2.5" strokeDasharray="12 10" />
      <g transform="translate(0 7)"><g className="drive r v-load"><Shadow w={62} y={34.4} /><Innova /></g></g>
    </svg>
  );
}

export function Skeleton({ n = 2 }) {
  return <>{Array.from({ length: n }, (_, i) => <div className="skel" key={i} />)}</>;
}

// A horizontal route: stops from `from` to `to` are highlighted.
export function Stops({ names, from = 0, to = names.length - 1 }) {
  return (
    <ol className="stops">
      {names.map((n, i) => <li key={i} className={i >= from && i <= to ? "on" : ""}>{n}</li>)}
    </ol>
  );
}

// ---- trust and safety pieces ----

// Five stars, filled to the nearest half.
export function Stars({ value = 0, size = 16 }) {
  const full = Math.round((value || 0) * 2) / 2;
  return (
    <span className="stars" role="img" aria-label={`${value || 0} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`star ${full >= n ? "on" : full >= n - 0.5 ? "half" : ""}`} style={{ width: size, height: size }}>
          <Icon name="star" size={size} />
        </span>
      ))}
    </span>
  );
}

// "4.8 (12)" or "New" when nobody has reviewed this person yet.
export function RatingChip({ avg, count }) {
  if (!count) return <span className="ratechip new">New</span>;
  return <span className="ratechip"><Icon name="star" size={13} /> {Number(avg).toFixed(1)} <small>({count})</small></span>;
}

export function IdBadge() {
  return <span className="vbadge"><Icon name="shieldcheck" size={14} /> ID verified</span>;
}
export function VehicleBadge() {
  return <span className="vbadge veh"><Icon name="shieldcheck" size={14} /> Vehicle verified</span>;
}

// Tap-to-rate. Works with a keyboard and a screen reader (a group of radio buttons).
export function StarInput({ value, onChange, label = "Rating" }) {
  return (
    <div className="starinput" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={value >= n ? "on" : ""} onClick={() => onChange(n)}>
          <Icon name="star" size={30} />
        </button>
      ))}
    </div>
  );
}
