import {
  Camera,
  CodeXml,
  Guitar,
  Languages,
  PencilRuler,
  Music,
  Sparkle,
} from "lucide-react";
export function Illustration({ title }: { title: string }) {
  const i = [
    /photo|camera|video/i,
    /program|web|code|python|java/i,
    /guitar/i,
    /english|language/i,
    /design|draw|sketch/i,
    /music|piano/i,
  ].findIndex((re) => re.test(title));
  const Icon =
    [Camera, CodeXml, Guitar, Languages, PencilRuler, Music][i] || PencilRuler;
  return (
    <div className={"art art" + Math.max(i, 0)} aria-hidden>
      <svg
        viewBox="0 0 360 128"
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        height="100%"
      >
        <circle cx="180" cy="72" r="50" fill="white" opacity=".42" />
        <g stroke="currentColor" strokeWidth="1.6" fill="none">
          <path
            d="M-8 104 Q 54 24 78 78 C95 117 45 95 74 76 L110 54 M248 86 Q280 100 288 48 T312 38 T370 20"
            strokeDasharray="5 5"
          />
          <circle cx="115" cy="89" r="4" />
          <circle cx="244" cy="30" r="3" />
        </g>
        <Sparkle x="100" y="24" size={19} fill="currentColor" />
        <Sparkle x="251" y="60" size={14} fill="currentColor" />
        <g transform="rotate(-10 180 64)">
          {i === 1 && (
            <rect
              x="139"
              y="33"
              width="82"
              height="62"
              rx="9"
              fill="white"
              stroke="currentColor"
              strokeWidth="4"
            />
          )}
          <Icon
            x={i === 1 ? 153 : 144}
            y={i === 1 ? 39 : 28}
            size={i === 1 ? 54 : 72}
            strokeWidth={1.65}
            fill={i === 1 ? "none" : "var(--fill)"}
          />
        </g>
      </svg>
    </div>
  );
}
export function Waves() {
  return (
    <svg
      className="waves"
      viewBox="0 0 510 212"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="silk">
          <stop stopColor="#a69bff" stopOpacity="0" />
          <stop offset=".45" stopColor="#a498ff" />
          <stop offset="1" stopColor="#8bffef" />
        </linearGradient>
      </defs>
      {Array.from({ length: 43 }, (_, i) => (
        <path
          key={i}
          fill="none"
          stroke="url(#silk)"
          strokeWidth=".95"
          opacity=".8"
          d={[
            "M0",
            160 + i * 2,
            "C150",
            200 - i * 6,
            215,
            40 + i * 6,
            333,
            90 + i * 2,
            "S450",
            -42 + i * 4,
            545,
            22 + i * 3,
          ].join(" ")}
        />
      ))}
      {[
        [203, 43, 16],
        [372, 61, 9],
        [445, 166, 19],
        [130, 142, 10],
        [303, 25, 6],
      ].map(([x, y, size]) => (
        <Sparkle key={x} x={x} y={y} size={size} fill="white" />
      ))}
    </svg>
  );
}
