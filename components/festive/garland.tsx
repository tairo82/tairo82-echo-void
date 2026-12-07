/** Гирлянда под шапкой сайта. Чисто декоративная. */
const COLORS = ["#b69cff", "#6cb8ff", "#f2b45a", "#f26d7d", "#4ade9b"];
const SEG = 56;

export function Garland() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-full flex h-6 justify-center overflow-hidden" aria-hidden>
      <div className="flex shrink-0">
        {Array.from({ length: 48 }, (_, i) => {
          const color = COLORS[i % COLORS.length];
          return (
            <svg key={i} width={SEG} height={24} viewBox={`0 0 ${SEG} 24`} className="block shrink-0">
              <path d={`M0 1 Q${SEG / 2} 11 ${SEG} 1`} fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="1" />
              <rect x={SEG / 2 - 1.5} y="5" width="3" height="3" rx="0.5" fill="#3a3a4d" />
              <ellipse
                cx={SEG / 2}
                cy="12.5"
                rx="3"
                ry="4.5"
                fill={color}
                className="garland-bulb"
                style={{ color, animationDelay: `${(i * 0.37) % 2.4}s` }}
              />
            </svg>
          );
        })}
      </div>
    </div>
  );
}
