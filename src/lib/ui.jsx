import { useState, useLayoutEffect, useRef } from "react";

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
  wallet: <><rect x="3" y="5" width="18" height="15" rx="3" /><path d="M3 8V6a2 2 0 012-2h12M21 10h-5a2.5 2.5 0 000 5h5" /><path d="M16 12.5h.1" /></>,
  headset: <><path d="M4 13v-2a8 8 0 0116 0v2M20 17v1a3 3 0 01-3 3h-3" /><rect x="3" y="11" width="4" height="7" rx="2" /><rect x="17" y="11" width="4" height="7" rx="2" /></>,
  message: <path d="M20 11.5a8 8 0 01-8 8 9 9 0 01-3.5-.8L4 20l1.3-4.5A8 8 0 1120 11.5Z" />,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeoff: <><path d="M3 3l18 18M10.5 5.1A11 11 0 0112 5c6.4 0 10 7 10 7a15 15 0 01-3 3.8M6.2 6.2C3.5 8.5 2 12 2 12s3.6 7 10 7a11 11 0 005.8-1.8M10 10a2.8 2.8 0 004 4" /></>,

  directions: <><path d="M12 2 22 12 12 22 2 12Z" /><path d="M9 15v-4h6m-2-2 2 2-2 2" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  car: <><path d="M5 16l1.6-5.6A2 2 0 018.5 9h7a2 2 0 011.9 1.4L19 16" /><path d="M4 16h16v3H4zM7 19v1.5M17 19v1.5" /></>,
  motorcycle: <><circle cx="5" cy="17" r="3" /><circle cx="19" cy="17" r="3" /><path d="M5 17l4-7h5l3.4 7H19M9 10l-2-3H5M14 10l2-4h3M10 10l3 7h4.5" /></>,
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
      <g transform="translate(29 14)">
        <YoungRider jacket="#164961" helmet="#172c3c" grip="16-6" knee="7 4" foot="4 11" />
      </g>
      <Wheel cx={10} cy={29} r={7} />
      <Wheel cx={52} cy={29} r={7} />
    </g>
  );
}

// Premium standalone motorcycle (primary splash visual), facing right. Box 120 x 70, wheels touch y = 66.
export function Motorcycle() {
  return (
    <g>
      <ellipse cx={55} cy={59} rx={38} ry="1.5" fill="#000" opacity=".22" />
      {/* exhaust */}
      <path d="M22 52 Q34 48 48 52" stroke="#5a636e" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M48 52 L56 56" stroke="#3a424c" strokeWidth="2" strokeLinecap="round" fill="none" />
      <ellipse cx={56} cy={56} rx="3" ry="1.5" fill="#222" />
      {/* rear wheel */}
      <Wheel cx={24} cy={56} r={10} />
      {/* frame */}
      <path d="M24 56 L28 46 L44 42" stroke="#1f2937" strokeWidth="2.6" strokeLinejoin="round" fill="none" />
      <path d="M44 42 L58 40" stroke="#1f2937" strokeWidth="2.2" fill="none" />
      <path d="M58 40 L70 44 L82 50" stroke="#1f2937" strokeWidth="2.6" strokeLinejoin="round" fill="none" />
      <path d="M70 44 L86 56" stroke="#1f2937" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {/* engine */}
      <path d="M46 44 Q54 40 60 44 Q64 46 58 48 L46 48 Z" fill="#3a424c" stroke="#2a323a" strokeWidth=".5" />
      {/* fuel tank */}
      <path d="M42 40 Q46 34 56 32 Q70 32 74 38 Q72 44 60 44 Q50 44 42 40 Z" fill="url(#gMetal)" stroke="#444c56" strokeWidth=".6" />
      <path d="M50 36 Q60 34 68 36" stroke="#fff" strokeWidth=".7" opacity=".5" fill="none" strokeLinecap="round" />
      {/* seat */}
      <path d="M42 40 Q50 34 60 36 Q68 38 66 42 L46 42 Z" fill="#1f2937" />
      {/* tail */}
      <path d="M66 42 L70 38 L64 44 Z" fill="#222" />
      {/* handlebars */}
      <path d="M68 42 L74 38 L76 46" stroke="#1f2937" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx={76} cy={38} r="1.6" fill="#111" />
      {/* headlight */}
      <path d="M78 48 Q84 44 90 48 Q84 52 78 48 Z" fill="#fff" opacity=".95" />
      <path d="M81 48 Q84 46 87 48" stroke="#fde2ee" strokeWidth="1" opacity=".9" fill="none" />
      {/* front wheel */}
      <Wheel cx={86} cy={56} r={10} />
      {/* rider silhouette */}
      <path d="M62 38 Q70 34 80 40 Q82 32 90 40" stroke="#1f2937" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".8" />
      <circle cx={86} cy={30} r="2.6" fill="#1f2937" opacity=".85" />
    </g>
  );
}

// Side profile in local units. Both tyres touch y=154.
function SplashSportBike() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id="jpPaint" x2="0" y2="1">
          <stop stopColor="#ffdd78" /><stop offset=".26" stopColor="#ff9f22" />
          <stop offset=".64" stopColor="#ee5212" /><stop offset="1" stopColor="#a41e0c" />
        </linearGradient>
        <linearGradient id="jpCarbon" x2=".3" y2="1">
          <stop stopColor="#587282" /><stop offset=".5" stopColor="#233748" /><stop offset="1" stopColor="#091420" />
        </linearGradient>
        <linearGradient id="jpGlass" x2=".8" y2=".6">
          <stop stopColor="#d1ffff" /><stop offset=".44" stopColor="#51caca" /><stop offset="1" stopColor="#135070" />
        </linearGradient>
      </defs>
      <ellipse cx="115" cy="154" rx="111" ry="4" opacity=".22" />
      {[38, 192].map(x => (
        <g key={x} transform={`translate(${x} 120)`}>
          <g className="splash-bike-wheel">
            <circle r="34" fill="#0a121d" />
            <circle r="30" fill="none" stroke="#334452" strokeWidth="3" />
            <circle r="24" fill="#192837" stroke="#ff912e" strokeWidth="3" />
            {[0,60,120,180,240,300].map(a => (
              <path key={a} transform={`rotate(${a})`} d="M-3 0 -8-22 -3-23 4 0Z" fill="#869aaa" />
            ))}
            <circle r="13" fill="#243440" stroke="#c6d4d9" strokeWidth="4" strokeDasharray="5 2" />
            <circle r="5" fill="#ffaf38" />
          </g>
        </g>
      ))}
      <g stroke="#101d2b" strokeWidth="4">
        <path d="M38 117 101 89 117 128 36 125Z" fill="url(#jpCarbon)" />
        <path d="M52 82 102 97 140 88 128 136 87 136Z" fill="#101c29" />
        <path d="M163 58 197 119 188 123 153 62Z" fill="#ffc452" />
        <path d="M153 103Q171 67 217 87L223 96Q180 84 153 103Z" fill="url(#jpPaint)" />
        <path d="M9 62 49 64 78 76 107 74 100 92 54 84 19 75Z" fill="url(#jpPaint)" />
        <path d="M37 63 81 67 102 75 91 81 63 77Z" fill="#213044" />
        <path d="M90 76Q114 42 146 62L163 76 130 99Z" fill="url(#jpPaint)" />
        <path d="M153 67 159 42 193 67 180 81 153 91Z" fill="url(#jpCarbon)" />
        <path d="M112 87 193 66 185 81 161 92 135 139 88 139 117 121Z" fill="url(#jpPaint)" />
        <path d="M90 126 34 105 29 116 77 135 100 134Z" fill="url(#jpCarbon)" />
      </g>
      <path d="M20 69 43 73" stroke="#ffcbc1" strokeWidth="4" />
      <path d="M115 66Q128 57 142 65L147 70Z" fill="#ffe8aa" />
      <path d="M165 76 191 69 181 79 170 81Z" fill="#ecffff" />
      <path d="M123 97 159 86 133 113 149 106 131 131 100 136 126 115Z" fill="#142637" />
      <path d="M128 101 146 94 130 108Z" fill="#fcfcf8" />
      <path d="M40 111 74 124" stroke="#afc1ca" strokeWidth="4" />
      {/* Helmet, fitted jacket, gloves and riding boots */}
      <g stroke="#0c1d2c" strokeWidth="4">
        <path d="M65 68Q73 39 113 24L134 31 120 55 94 76Z" fill="url(#jpCarbon)" />
        <path d="M68 67Q73 59 85 64L118 81Q126 87 119 94L94 117 100 125 75 122 94 93Q55 87 68 67Z" fill="#243b56" />
        <path d="M79 109 92 113 105 123 103 129 72 126Z" fill="#101a29" />
        <path d="M107 37Q117 29 123 40L137 55 161 52 166 61 130 68 106 51Z" fill="url(#jpCarbon)" />
        <path d="M126 34Q121 7 145 6 168 7 169 29L164 45 144 43Z" fill="#f7f9ef" />
        <path d="M145 19 168 18 169 30 151 32Z" fill="url(#jpGlass)" />
      </g>
      <path d="M74 59Q86 41 110 34M115 41 132 59 143 58" fill="none" stroke="#ffa22f" strokeWidth="6" />
      <path d="M131 19 143 12 156 12 139 25Z" fill="#ff7419" />
      <path d="M79 70 108 84 101 91" stroke="#536f88" strokeWidth="5" fill="none" />
      <path d="M78 123 100 125" stroke="#deebee" strokeWidth="3" />
      <circle cx="162" cy="57" r="6" fill="#101a27" />
    </g>
  );
}

// Start with both vehicles visible, then move as a pair.
export function SplashRide() {
  const roadY = 68;
  const carScale = 1.2;
  const bikeScale = 0.30;
  const driveStart = -200;
  const driveEnd = 344;
  const driveSpeed = 88;
  const driveDuration = (driveEnd - driveStart) / driveSpeed;
  const wheelPeriod = radius => 2 * Math.PI * radius / driveSpeed;
  return (
    <svg className="splashride" viewBox="0 0 340 96" style={{ overflow: "hidden" }} aria-label="Loading" role="img">
      <style>{`
        .splashride .splash-vehicles {
          animation: splash-road-drive ${driveDuration}s linear ${driveStart / driveSpeed}s infinite;
        }
        .splashride .splash-vehicles .wheel {
          animation-duration: ${wheelPeriod(5.5 * carScale)}s;
        }
        .splashride .splash-bike-wheel {
          transform-box: fill-box;
          transform-origin: center;
          animation: splash-bike-roll ${wheelPeriod(34 * bikeScale)}s linear infinite;
        }
        @keyframes splash-road-drive {
          from { transform: translateX(${driveStart}px); }
          to { transform: translateX(${driveEnd}px); }
        }
        @keyframes splash-bike-roll {
          to { transform: rotate(360deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .splashride :is(.splash-vehicles, .splash-bike-wheel, .wheel, .armwave) {
            animation: none;
          }
        }
      `}</style>
      <Defs />
      <line x1="0" y1={roadY} x2="340" y2={roadY} stroke="#e3a72f" strokeWidth="2" strokeDasharray="10 8" opacity=".7" />
      <line x1="0" y1={roadY + 1} x2="340" y2={roadY + 1} stroke="#fff" strokeWidth="1" opacity=".35" />
      <g className="splash-vehicles">
        <g transform={`translate(0 ${roadY - 34 * carScale}) scale(${carScale})`}>
          <Shadow w={62} y={34.4} />
          <Innova />
        </g>
        <g transform={`translate(128 ${roadY - 154 * bikeScale}) scale(${bikeScale})`}>
          <SplashSportBike />
        </g>
      </g>
    </svg>
  );
}

// Hero Pleasure scooty (pearl pink) with a woman rider. Box 50 x 31.
export function Pleasure({ red = false } = {}) {
  return (
    <g>
      {!red && <>
      <path d="M23.4 7.4Q18 9.6 15 15" stroke="#fb923c" strokeWidth="1.6" fill="none" className="flutter" />
      <path d="M24.8 4.8Q21 6.2 21.4 10.4" stroke="#2b1b17" strokeWidth="1.4" fill="none" />
      <circle cx="27.4" cy="4.4" r="2.3" fill="#e2b48c" />
      <circle cx="29.3" cy="4.7" r=".4" fill="#c99b74" />
      <path d="M24.6 3.6Q24.6 .6 27.4 .6Q30.2 .6 30.2 3.6Z" fill="#f8fafc" />
      <path d="M23.4 7.2Q27.2 5.8 30.4 7.4L30 13.4H23Z" fill="#f6c445" />
      <path d="M29.6 8.4Q33 10.6 36.4 7.4" stroke="#f6c445" strokeWidth="1.9" fill="none" strokeLinecap="round" />
      </>}
      <path d="M5 12.4Q12 10.6 22 11.8V14H5Z" fill="#2b2328" />
      <path d="M5.4 11.2Q11 9.6 17.6 10.6" stroke="#d3d9df" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <path d="M3 26Q2 14 11 13.4H20Q26 13.4 27 19V22.4H3Z" fill={red ? "url(#pleasureRed)" : "url(#gPink)"} />
      <path d="M4.6 16Q8 14.4 13 14.6" stroke="#fff" strokeWidth=".7" opacity=".5" fill="none" />
      <rect x="2" y="14.4" width="1.7" height="3" rx=".8" fill="#ff3b30" />
      <path d="M20 22.4H32V25.2H20Z" fill={red ? "#99181b" : "#8c1244"} />
      <rect x="21" y="21.2" width="10" height="1.3" fill="#2a2024" />
      <path d="M31 22.4Q31 14 34 9L38 8.4Q38.8 15 40.2 22.4Z" fill={red ? "url(#pleasureRed)" : "url(#gPink)"} />
      <path d="M36 6.4Q40 5 43 7.8Q44.2 10 42.6 11L36.8 10.4Z" fill={red ? "url(#pleasureRed)" : "url(#gPink)"} />
      <circle cx="42.2" cy="8.8" r="1.7" fill="url(#gLamp)" />
      <path d="M36.6 6L34.6 4.2" stroke="#222" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M35.4 4L36.4 1.8" stroke="#222" strokeWidth=".9" />
      <ellipse cx="36.8" cy="1.6" rx="1.2" ry=".7" fill="#222" />
      <path d="M41 11L42 26" stroke="#9aa5b0" strokeWidth="1.8" />
      <path d="M38.2 19.6Q42 16.6 46 20.2" stroke={red ? "#ef2424" : "#d63b6a"} strokeWidth="1.7" fill="none" strokeLinecap="round" />
      {red ? (
        <g transform="translate(22 12)">
          <YoungRider jacket="#28b8ad" helmet="#ffd153" grip="15-4" knee="7 3" foot="7 9" />
          <path d="M-16 5 -4 4 -10 7Z" fill="#fff" opacity=".88" />
        </g>
      ) : <>
      <path d="M25.4 13.6L30 16.6L31 21.2" stroke="#334155" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="29.4" y="20.6" width="3.6" height="1.5" rx=".7" fill="#1f2937" />
      </>}
      <path d="M3 22Q8 17 13 22Z" fill="#0d1116" />
      <Wheel cx={8} cy={26} r={5} />
      <Wheel cx={42} cy={26} r={5} />
    </g>
  );
}

// Compact Alto with a driver waving out of the open front window.
function Alto() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M2 23V13L6 4Q8 1 14 1H28Q34 1 44 13L52 16Q56 17 56 24L54 27H3Z" fill="url(#altoBlue)" stroke="#114476" />
      <path d="M5 13 9 4H21V13ZM24 4H29Q33 4 41 13H24Z" fill="url(#gGlass)" />
      <path d="M8 12 11 5H16L11 12Z" fill="#fff" opacity=".23" />
      <path d="M3 15H47M17 24H37" stroke="#91dcff" strokeWidth=".8" />
      <path d="M22 15V25M39 15V20" stroke="#125398" strokeWidth=".7" />
      <path d="M16 17H19M25 17H28" stroke="#133459" strokeWidth="1.2" />
      <path d="M2 11H5L6 18H2Z" fill="#ff4c37" />
      <path d="M47 16 54 18 55 20 50 19Z" fill="url(#gLamp)" />
      <path d="M1 24H55V27H1Z" fill="#142739" />
      <rect x="38" y="11" width="5" height="3" rx="1.5" fill="#082e53" />
      <circle cx="31" cy="8.6" r="3.1" fill="#c77b4e" />
      <path d="M28 9Q26 4 31 5L34 6 33 7 30 7Z" fill="#241d23" />
      <path d="M28 13Q30 9 34 13" fill="#ffb923" />
      <path d="M31 12 26 14" stroke="#ffb923" strokeWidth="2.8" />
      <g transform="translate(26 14)">
        <g className="armwave" style={{ animationDuration: ".42s" }} stroke="#f1ae79">
          <path d="M0 0 -1-8" strokeWidth="2.2" />
          <ellipse cx="-1" cy="-9" rx="1.8" ry="2.2" fill="#f1ae79" />
          <path d="M-2.5-9 -3.5-12M-1-10 -1-13M.3-9.5 1-12M0-8 2-9" strokeWidth="1.1" />
        </g>
      </g>
      <Wheel cx={11} cy={26} r={5} /><Wheel cx={44} cy={26} r={5} />
      <g>
        <path d="M19-18H33Q39-18 39-11T33-4H28L25 0 24-4H19Q13-4 13-11T19-18" fill="white" />
        <text x="26" y="-8" textAnchor="middle" fontSize="9" fontWeight="800" fill="#155782">Hi!</text>
      </g>
    </g>
  );
}

// Upright commuter riding posture. The leg and boot follow the vehicle's footrest.
function YoungRider({ jacket, helmet, grip, knee, foot }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M-1 0 -1-11" stroke="#182638" strokeWidth="7" />
      <path d="M-1 0 -1-11" stroke={jacket} strokeWidth="5.5" />
      <path d="M-3-10V-3" stroke="white" strokeWidth=".9" opacity=".45" />
      <path d={`M0-11 6-6 ${grip}`} stroke="#162738" strokeWidth="3.6" fill="none" />
      <path d={`M0-11 6-6 ${grip}`} stroke={jacket} strokeWidth="2.2" fill="none" />
      <circle cy="-15.5" r="3.8" fill={helmet} stroke="#102130" strokeWidth=".9" />
      <path d="M0-17H4V-14H1Z" fill="#23475a" />
      <path d="M1-16.5H3.5" stroke="#adf4ff" strokeWidth=".8" />
      <path d={`M-1 0 ${knee} ${foot}`} stroke="#253751" strokeWidth="4.2" fill="none" />
      <path d={`M${foot}l3.6 .6`} stroke="#101e29" strokeWidth="2.8" />
      <path d={`M${foot}m-1 1.2h5`} stroke="#dae5ee" strokeWidth=".8" />
    </g>
  );
}

// Black and ruby Super Splendor with a 21-year-old male rider.
function SuperSplendor() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <Wheel cx={9} cy={29} r={7} /><Wheel cx={50} cy={29} r={7} />
      <path d="M9 29 28 26 16 16M28 26 42 13 50 29" fill="none" stroke="#a8b7bf" strokeWidth="2.4" />
      <path d="M15 15 22 28H36L41 15Z" fill="#192433" />
      <path d="M28 20H37V27H28Z" fill="url(#gMetal)" />
      <path d="M30 22H36M30 24H36" stroke="#485667" />
      <path d="M4 12H25L30 16H6Z" fill="#121925" />
      <path d="M4 16H27L21 22 10 19Z" fill="#9b1424" />
      <path d="M4 16 19 18 24 16" fill="none" stroke="#ffd795" />
      <path d="M26 13Q30 8 39 10L43 14 39 18H27Z" fill="url(#gGlass)" stroke="#0c1523" />
      <path d="M28 14 40 12 36 15H28Z" fill="#f43c38" />
      <path d="M32 16 39 14" stroke="#fff" />
      <path d="M43 13 40 7H36M40 7 42 3" stroke="#122533" strokeWidth="1.6" fill="none" />
      <ellipse cx="42" cy="3" rx="2" ry="1.2" fill="#131f32" />
      <path d="M41 7 47 8 48 14 43 15Z" fill="#161f2b" />
      <path d="M45 9 48 10V13H46Z" fill="url(#gLamp)" />
      <path d="M43 23Q50 18 56 23" stroke="#bd2231" strokeWidth="2" fill="none" />
      <path d="M5 26 25 30" stroke="#1a2531" strokeWidth="4" />
      <path d="M5 25 22 28" stroke="#ced8df" strokeWidth="1.5" />
      <g transform="translate(22 13)"><YoungRider jacket="#ffa51c" helmet="#f6fafb" grip="15-6" knee="9 5" foot="6 13" /></g>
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

// Distances are measured from the lane entrance in SVG units.
const travel = 472;
const between = (low, high) => low + Math.random() * (high - low);

// Both lanes draw from the same six vehicles. Keep the last four entries
// unavailable even if they came from the other side of the road.
function makeTraffic(nodes) {
  const fleet = Array.from(nodes, node => ({
    node, width: Number(node.dataset.width), height: Number(node.dataset.height),
    last: -Infinity, distance: travel,
  }));
  const lanes = [{ near: false }, { near: true }];
  let count = 0;
  let lastPace;
  let lastGap;

  function enter(lane, distance = 0) {
    const ready = fleet.filter(v => v.distance >= travel && count - v.last >= 4);
    if (!ready.length) return;
    // Give every model a turn, with flexibility to change the running order.
    const oldest = ready.reduce((a, b) => a.last < b.last ? a : b);
    const v = count - oldest.last >= 7 ? oldest : ready[Math.floor(Math.random() * ready.length)];
    const pace = chooseBand(lastPace, lane.pace);
    const gap = chooseBand(lastGap, lane.gap);
    lastPace = lane.pace = pace;
    lastGap = lane.gap = gap;
    v.speed = between(35 + pace * 8, 43 + pace * 8);
    v.distance = distance;
    v.near = lane.near;
    v.last = ++count;
    lane.tail = v;
    // Start the next pass when the leader is approaching the exit.
    lane.threshold = between(364 + gap * 17, 381 + gap * 17);
    v.node.setAttribute("data-lane", lane.near ? "near" : "far");
    v.node.style.setProperty("--roll", `${2 * Math.PI * Number(v.node.dataset.radius) / v.speed}s`);
    position(v);
  }

  function chooseBand(previous, local) {
    const choices = [0, 1, 2, 3].filter(n => n !== previous && n !== local);
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function position(v) {
    const x = v.near ? 404 + v.width - v.distance : v.distance - 68;
    const y = (v.near ? 125 : 84) - v.height;
    v.node.setAttribute("transform", `translate(${x.toFixed(2)} ${y}) scale(${v.near ? -1 : 1} 1)`);
  }

  for (const v of fleet) v.node.setAttribute("transform", "translate(-100 0)");
  if (Math.random() < .5) lanes.reverse();
  enter(lanes[0], between(110, 184));
  enter(lanes[1], between(205, 302));

  return function advance(seconds) {
    for (const v of fleet) {
      if (v.distance >= travel) continue;
      v.distance += v.speed * seconds;
      position(v);
    }
    for (const lane of lanes) {
      if (lane.tail.distance >= lane.threshold) enter(lane);
    }
  };
}

function useSceneTraffic() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const scene = ref.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    function start() {
      cancelAnimationFrame(frame);
      const nodes = scene.querySelectorAll("[data-lane]");
      for (const node of nodes) {
        node.setAttribute("transform", node.dataset.rest);
        node.setAttribute("data-lane", node.dataset.home);
      }
      if (motion.matches) return;
      const advance = makeTraffic(nodes);
      let previous = performance.now();
      function tick(now) {
        const dt = Math.min(.08, Math.max(0, (now - previous) / 1000));
        previous = now;
        advance(dt);
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    start();
    motion.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", start);
    };
  }, []);
  return ref;
}

function Traffic({ near = false, slot, width, height, radius, children }) {
  const x = near ? [322, 134, 28][slot] + width : [12, 156, 306][slot];
  const rest = `translate(${x} ${(near ? 125 : 84) - height}) scale(${near ? -1 : 1} 1)`;
  const home = near ? "near" : "far";
  return (
    <g className="scene-traffic" data-lane={home} data-home={home}
      data-width={width} data-height={height} data-radius={radius} data-rest={rest} transform={rest}>
      <Shadow w={width} y={height + .4} />
      <g className="bob">{children}</g>
    </g>
  );
}

export function Scene() {
  const sceneRef = useSceneTraffic();
  return (
    <svg ref={sceneRef} className="scene" viewBox="0 0 400 128" aria-hidden="true">
      <style>{`
        .scene .scene-traffic[data-lane="near"] text {
          transform-box: fill-box;
          transform-origin: center;
          transform: scaleX(-1);
        }
        .scene .scene-traffic .wheel { animation-duration: var(--roll); }
      `}</style>
      <defs>
        <linearGradient id="altoBlue" x2="0" y2="1">
          <stop stopColor="#8adfff" /><stop offset=".54" stopColor="#309bed" /><stop offset="1" stopColor="#1251ad" />
        </linearGradient>
        <linearGradient id="pleasureRed" x2="0" y2="1">
          <stop stopColor="#ff715a" /><stop offset=".42" stopColor="#fa2020" /><stop offset="1" stopColor="#a30714" />
        </linearGradient>
      </defs>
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
      <rect x="0" y="76" width="400" height="52" fill="url(#gRoad)" />
      <rect x="0" y="76" width="400" height="2.2" fill="#f6c445" opacity=".55" />
      <rect x="0" y="78.2" width="400" height="3" fill="#fff" opacity=".06" />
      <line x1="0" y1="96" x2="400" y2="96" stroke="#f6c445" strokeWidth="2.4" strokeDasharray="12 10" />
      <line x1="0" y1="126.4" x2="400" y2="126.4" stroke="#fff" strokeWidth="1" opacity=".35" />

      <Traffic slot={0} width={56} height={31} radius={5}><Alto /></Traffic>
      <Traffic slot={1} width={62} height={34} radius={5.5}>
        <Innova />
          <g transform="translate(12 -14)"><g className="hibub">
            <rect width="32" height="14" rx="7" fill="#fff" />
            <path d="M8 13L11 18L14 13Z" fill="#fff" />
            <text x="16" y="10" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1f4a31">Hi 👋</text>
          </g></g>
      </Traffic>
      <Traffic slot={2} width={50} height={31} radius={5}><Pleasure /></Traffic>
      <Traffic near slot={0} width={62} height={36} radius={7}><MT15 /></Traffic>
      <Traffic near slot={1} width={58} height={36} radius={7}><SuperSplendor /></Traffic>
      {/* Red Pleasure with a 20-year-old male rider. */}
      <Traffic near slot={2} width={50} height={31} radius={5}><Pleasure red /></Traffic>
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

export function IdBadge({ size = 20 }) {
  return (
    <svg role="img" aria-label="Identity verified" width={size} height={size} viewBox="0 0 24 24"
      style={{ display: "inline-block", verticalAlign: "-0.16em", marginInlineStart: 5 }}>
      <path fill="#15834f" d="M10.62 1.49Q12.00 -0.65 13.38 1.49 14.44 2.90 16.06 2.21 18.32 1.04 18.45 3.59 18.66 5.34 20.41 5.55 22.96 5.67 21.79 7.94 21.10 9.56 22.51 10.62 24.65 12.00 22.51 13.38 21.10 14.44 21.79 16.06 22.96 18.32 20.41 18.45 18.66 18.66 18.45 20.41 18.32 22.96 16.06 21.79 14.44 21.10 13.38 22.51 12.00 24.65 10.62 22.51 9.56 21.10 7.94 21.79 5.68 22.96 5.55 20.41 5.34 18.66 3.59 18.45 1.04 18.33 2.21 16.06 2.90 14.44 1.49 13.38 -0.65 12.00 1.49 10.62 2.90 9.56 2.21 7.94 1.04 5.67 3.59 5.55 5.34 5.34 5.55 3.59 5.67 1.04 7.94 2.21 9.56 2.90 10.62 1.49Z" />
      <path d="m6.9 12.1 3.4 3.4 6.9-7" stroke="white" strokeWidth="2.5"
        strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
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
