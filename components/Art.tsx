import { useId } from "react";
import { Languages, Music, Palette, Database } from "lucide-react";

export function Waves() {
  const id = useId();
  function forest(
    start: number,
    end: number,
    n: number,
    color: string,
    base: number,
    height: number,
    slope: number,
  ) {
    return (
      <g fill={color}>
        {Array.from({ length: n }, (_, i) => {
          const f = i / n,
            h =
              height *
              (0.35 + 0.65 * Math.pow(Math.sin(i * 37 + 2), 2)) *
              (0.3 + f);
          return (
            <path
              key={i}
              transform={`translate(${start + (end - start) * f} ${base - slope * f + Math.sin(i / 6) * 4}) scale(${h / 100})`}
              d="M0-100l12 36-5-2 12 27-7-3 14 28-9-3 15 24H-32l15-24-9 3 14-28-7 3 12-27-5 2z"
            />
          );
        })}
      </g>
    );
  }
  return (
    <svg
      className="waves"
      viewBox="0 0 620 230"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id={id + "sky"} x2="0" y2="1">
          <stop stopColor="var(--sky)" />
          <stop offset=".54" stopColor="var(--horizon)" />
          <stop offset="1" stopColor="var(--sky)" />
        </linearGradient>
        <linearGradient id={id + "fade"}>
          <stop stopColor="var(--banner)" />
          <stop offset=".25" stopColor="var(--banner)" stopOpacity=".94" />
          <stop offset=".7" stopColor="var(--banner)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id + "lake"} x2="0" y2="1">
          <stop stopColor="var(--horizon)" />
          <stop offset="1" stopColor="var(--lake)" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id}sky)`} d="M0 0h620v230H0z" />
      <circle cx="443" cy="85" r="69" fill="#ffe8a5" opacity=".16" />
      <circle cx="443" cy="85" r="41" fill="var(--sun)" />
      <path
        fill="#fff6cb"
        opacity=".55"
        d="M250 62l155-2-37-3-38 1-26-6-10 5zM483 41l101-2-33-3-12-5-13 6z"
      />
      <path
        fill="var(--peak)"
        d="M120 121l150-54 68 40 30-9 40 18 56-19 21 5 40-23 95 19v80H120z"
      />
      <path
        fill="var(--ridge)"
        d="M100 48l151 8 39 26 53 13 35 26 36 12 60-6 38-25 35-10 73-56v135H100z"
      />
      <path
        fill="var(--valley)"
        d="M0 102l185-59 70 41 45 12 66 43 53 7 71-16 59-26 71-19v98H0z"
      />
      <path fill={`url(#${id}lake)`} d="M209 148h411v82H209z" />
      <path
        fill="#fff1c0"
        opacity=".8"
        d="M411 151h74l-43 3 26 3-63 2 27-5zm-21 13h74l-27 3 44 2h-65l18-3zm-32 12h67l-27 2h-40zm91 1h40l-26 2z"
      />
      <path
        fill="var(--shore)"
        d="M0 77l241 26 107 42 43 9-129 12L0 222zM620 93l-110 51-42 13 152 8z"
      />
      {forest(460, 630, 72, "var(--shore)", 155, 41, 41)}
      {forest(360, 632, 68, "var(--forest)", 225, 64, 67)}
      <path fill="var(--forest)" d="M620 145Q502 180 466 183t-137 47h291z" />
      <path
        fill="var(--shadow-forest)"
        d="M0 96l256 25 87 46 77 19-101 11 77 33H0z"
      />
      {forest(395, 620, 42, "var(--shadow-forest)", 244, 120, 35)}
      {forest(535, 640, 15, "var(--navy)", 243, 170, 28)}
      <path fill="var(--navy)" d="M380 230q103-32 240-30v30z" />
      <g
        fill="none"
        stroke="var(--navy)"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <path d="M360 53q7 0 10 5 4-7 11-8M392 34q5 0 7 4 2-5 7-5M385 68q4 0 6 3 2-4 6-4" />
      </g>
      <path fill={`url(#${id}fade)`} d="M0 0h620v230H0z" />
    </svg>
  );
}

function Camera() {
  return (
    <g transform="rotate(-9 180 72)">
      <path fill="#202d38" d="M110 39h32l8-15h48l10 15h33q9 0 9 9v65H109z" />
      <rect x="124" y="31" width="15" height="10" rx="3" fill="#c24b31" />
      <rect x="104" y="40" width="141" height="75" rx="10" fill="#293b43" />
      <path
        d="M104 58V47q0-8 9-8h29l10-16h41l10 16h34q8 0 8 9v10"
        fill="#fff3d9"
      />
      <rect x="158" y="29" width="29" height="8" rx="2" fill="#27313b" />
      <rect x="111" y="53" width="21" height="56" rx="6" fill="#17232e" />
      <circle cx="226" cy="48" r="5" fill="#ee5e36" />
      {[39, 35, 31, 25, 20, 14].map((r, i) => (
        <circle
          key={r}
          cx="182"
          cy="77"
          r={r}
          fill={
            ["#131e29", "#efdec1", "#283b46", "#14232e", "#37636b", "#0d202d"][
              i
            ]
          }
        />
      ))}
      <path
        d="M167 75q2-15 18-13"
        fill="none"
        stroke="#b3e7df"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="189" cy="85" r="4" fill="#75a3a7" />
    </g>
  );
}
function Laptop({ sql }: { sql: boolean }) {
  return (
    <g transform="rotate(-6 180 70)">
      <rect x="109" y="19" width="143" height="97" rx="9" fill="#435470" />
      <rect x="113" y="19" width="143" height="97" rx="9" fill="#182134" />
      <rect x="120" y="26" width="129" height="81" rx="5" fill="#2d405b" />
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          cx={129 + i * 8}
          cy="34"
          r="2.4"
          fill={["#ff8877", "#ffcd6b", "#98e1cd"][i]}
        />
      ))}
      {[65, 34, 50, 77, 29, 47].map((w, i) => (
        <rect
          key={i}
          x={133 + (i % 3) * 7}
          y={45 + i * 9}
          width={w}
          height="4"
          rx="2"
          fill={["#abd0ff", "#e3ebf8", "#ffb083"][i % 3]}
        />
      ))}
      <path fill="#f6f1ff" d="M92 110h181l-13 10H106z" />
      <path fill="#6a80a1" d="M106 120h154l-9 4H114z" />
      <g transform="translate(222 51) rotate(13)">
        <rect width="61" height="43" rx="9" fill="#ffcf87" />
        {sql ? (
          <Database x="18" y="8" size={26} color="#233a41" />
        ) : (
          <path
            d="M20 14l-9 8 9 8m21-16 9 8-9 8M34 10l-7 24"
            stroke="#27334a"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
          />
        )}
      </g>
    </g>
  );
}
function Guitar() {
  return (
    <g transform="translate(180 71) rotate(-29)">
      <path
        fill="#ac4322"
        d="M-22-17c-18-27-36-3-47-15-49-54-61 102 1 66 15-8 36 14 46-13q7-22 0-38"
      />
      <path
        fill="#ffe8aa"
        d="M-24-22c-18-27-36-3-47-15-49-54-61 102 1 66 15-8 36 14 46-13q7-22 0-38"
      />
      <circle cx="-50" cy="-3" r="17" fill="#d77c3a" />
      <circle cx="-50" cy="-3" r="13" fill="#442b27" />
      <path d="M-37-12H74V5H-37zM-81-18h6v30h-6z" fill="#503023" />
      <path d="M65-13l32-4v26L65 6z" fill="#9f4223" />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d={`M${-30 + i * 10}-11v16`} stroke="#d49859" />
      ))}
      {[-8, -5, -2, 1].map((y) => (
        <path key={y} d={`M-78 ${y}H94`} stroke="#ffe5aa" strokeWidth=".8" />
      ))}
      {[-19, 11].map((y) =>
        [72, 82, 92].map((x) => (
          <circle key={x + y * 100} cx={x} cy={y} r="3" fill="#503023" />
        )),
      )}
    </g>
  );
}
function Design() {
  return (
    <g transform="rotate(-8 180 70)">
      <rect x="117" y="18" width="126" height="107" rx="10" fill="#384767" />
      <rect x="111" y="14" width="126" height="107" rx="10" fill="#fffcdf" />
      <path d="M111 34h126" stroke="#cad0df" strokeWidth="2" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={122 + i * 8} cy="24" r="2.5" fill="#58678c" />
      ))}
      <path fill="#ff7356" d="M127 47h37v37h-37z" />
      <circle cx="164" cy="82" r="21" fill="#ffc446" />
      <path d="M145 67h37l-18-30z" fill="#694eb1" />
      <path
        d="M199 60h55v54h-55z"
        fill="#c6e6fc"
        stroke="#225f7e"
        strokeDasharray="4 3"
      />
      <path
        d="M215 74l30 19-13 2 6 15-8 3-6-15-10 9z"
        fill="#173e42"
        stroke="white"
        strokeWidth="2"
      />
    </g>
  );
}
export function Illustration({ title }: { title: string }) {
  const kind = [
    /photo|camera|portrait|video/i,
    /python|react|dashboard|code|sql|program|automate|web|script|csv/i,
    /guitar/i,
    /figma|prototyp|design|sketch|component/i,
    /language|english/i,
    /music|piano/i,
  ].findIndex((r) => r.test(title));
  const [bg, accent] = [
    ["#f5ded3", "#d89a84"],
    ["#d9e4f4", "#8ea8cf"],
    ["#f8e9c9", "#cf9653"],
    ["#e6e1ef", "#9993b5"],
    ["#d5e5ee", "#86a8bf"],
    ["#f4dfe4", "#c38b9c"],
  ][kind] ?? ["#ede6d9", "#bf9867"];
  const Icon = kind === 4 ? Languages : kind === 5 ? Music : Palette;
  return (
    <div className="art" style={{ background: bg }} aria-hidden>
      <svg
        viewBox="0 0 360 144"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
      >
        <circle cx="179" cy="85" r="78" fill="white" opacity=".22" />
        <g fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round">
          <path d="M28 94q38 20 47-4c7-21-29-16-12 5q9 10 33 0M259 40q16-21 29-6t35-8" />
          <circle cx="78" cy="40" r="5" />
          <circle cx="293" cy="103" r="4" />
        </g>
        <path
          fill="#fffcef"
          d="M56 41q0 17 14 17-14 0-14 17 0-17-14-17 14 0 14-17M295 53q0 21 17 21-17 0-17 21 0-21-17-21 17 0 17-21"
        />
        {kind === 0 ? (
          <Camera />
        ) : kind === 1 ? (
          <Laptop sql={/sql/i.test(title)} />
        ) : kind === 2 ? (
          <Guitar />
        ) : kind === 3 ? (
          <Design />
        ) : (
          <Icon x="134" y="26" size="92" color="#273c48" strokeWidth={1.5} />
        )}
      </svg>
    </div>
  );
}
