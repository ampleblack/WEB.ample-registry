import React from "react";

interface PanelSpec {
  id: string;
  points: string;
  stops: { offset: string; color: string; opacity?: number }[];
  x1?: string;
  y1?: string;
  x2?: string;
  y2?: string;
}

const PANELS: PanelSpec[] = [
  // Left 5 perspective fins (tapered inward toward center)
  {
    id: "fin-1",
    points: "0,0 24,10 24,150 0,160",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#1d74f5" },
      { offset: "38%", color: "#1e1b4b" },
      { offset: "72%", color: "#9a3412" },
      { offset: "100%", color: "#ea580c" },
    ],
  },
  {
    id: "fin-2",
    points: "28,4 48,13 48,147 28,156",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "90%",
    stops: [
      { offset: "0%", color: "#c2410c" },
      { offset: "45%", color: "#ea580c" },
      { offset: "85%", color: "#7c2d12" },
      { offset: "100%", color: "#18181b", opacity: 0.9 },
    ],
  },
  {
    id: "fin-3",
    points: "52,8 69,16 69,144 52,152",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#f97316" },
      { offset: "50%", color: "#c2410c" },
      { offset: "90%", color: "#431407" },
      { offset: "100%", color: "#09090b", opacity: 0.85 },
    ],
  },
  {
    id: "fin-4",
    points: "73,12 88,19 88,141 73,148",
    x1: "0%",
    y1: "10%",
    x2: "100%",
    y2: "90%",
    stops: [
      { offset: "0%", color: "#d97706" },
      { offset: "50%", color: "#78350f" },
      { offset: "100%", color: "#09090b", opacity: 0.85 },
    ],
  },
  {
    id: "fin-5",
    points: "92,16 104,22 104,138 92,144",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#78350f", opacity: 0.7 },
      { offset: "50%", color: "#27272a", opacity: 0.6 },
      { offset: "100%", color: "#09090b", opacity: 0.9 },
    ],
  },
  // Right 5 perspective fins (fanning outward from center)
  {
    id: "fin-6",
    points: "108,22 120,16 120,144 108,138",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#3b0764", opacity: 0.85 },
      { offset: "50%", color: "#581c87", opacity: 0.75 },
      { offset: "100%", color: "#18181b", opacity: 0.9 },
    ],
  },
  {
    id: "fin-7",
    points: "124,19 139,12 139,148 124,141",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#9f1239" },
      { offset: "50%", color: "#be123c" },
      { offset: "100%", color: "#4c0519" },
    ],
  },
  {
    id: "fin-8",
    points: "143,16 160,8 160,152 143,144",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#e11d48" },
      { offset: "45%", color: "#db2777" },
      { offset: "100%", color: "#581c87" },
    ],
  },
  {
    id: "fin-9",
    points: "164,13 184,4 184,156 164,147",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#a855f7" },
      { offset: "50%", color: "#7e22ce" },
      { offset: "100%", color: "#1e3a8a" },
    ],
  },
  {
    id: "fin-10",
    points: "188,10 212,0 212,160 188,150",
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
    stops: [
      { offset: "0%", color: "#9333ea" },
      { offset: "52%", color: "#6366f1" },
      { offset: "100%", color: "#38bdf8" },
    ],
  },
];

export function PrismI({ className = "" }: { className?: string }) {
  return (
    <div
      className={`prism-group inline-flex items-center justify-center select-none ${className}`}
      aria-label="I"
    >
      <svg
        viewBox="0 0 212 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full overflow-visible"
      >
        <defs>
          {PANELS.map((panel) => (
            <linearGradient
              key={panel.id}
              id={panel.id}
              x1={panel.x1 || "0%"}
              y1={panel.y1 || "0%"}
              x2={panel.x2 || "100%"}
              y2={panel.y2 || "100%"}
            >
              {panel.stops.map((stop, idx) => (
                <stop
                  key={idx}
                  offset={stop.offset}
                  stopColor={stop.color}
                  stopOpacity={stop.opacity ?? 1}
                />
              ))}
            </linearGradient>
          ))}
          <linearGradient id="fin-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="20%" stopColor="#ffffff" stopOpacity="0.0" />
            <stop offset="85%" stopColor="#000000" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {PANELS.map((panel, index) => (
          <g
            key={panel.id}
            className="prism-fin"
            style={{
              animationDelay: `${index * 140}ms`,
            }}
          >
            <polygon points={panel.points} fill={`url(#${panel.id})`} />
            <polygon points={panel.points} fill="url(#fin-sheen)" />
          </g>
        ))}
      </svg>
    </div>
  );
}
