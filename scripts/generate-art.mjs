// Генератор атмосферных SVG-обложек «Эхо Пустоты» (детерминированный).
// Запуск: node scripts/generate-art.mjs
import { writeFileSync, mkdirSync } from "node:fs";

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function art({ seed, w = 1600, h = 900, hueA = 265, hueB = 215, rift = true, monolith = false, cubes = 7, ring = false, title = "" }) {
  const r = rng(seed);
  const stars = Array.from({ length: 160 }, () => {
    const x = (r() * w).toFixed(1), y = (r() * h).toFixed(1), rad = (r() * 1.3 + 0.2).toFixed(2), o = (r() * 0.7 + 0.15).toFixed(2);
    return `<circle cx="${x}" cy="${y}" r="${rad}" fill="#fff" opacity="${o}"/>`;
  }).join("");
  let riftPath = "";
  if (rift) {
    let x = w * (0.35 + r() * 0.3), y = -20;
    const pts = [[x, y]];
    while (y < h + 20) { y += 40 + r() * 70; x += (r() - 0.5) * 120; pts.push([x, y]); }
    const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
    const branches = Array.from({ length: 5 }, () => {
      const p = pts[1 + Math.floor(r() * (pts.length - 2))];
      let bx = p[0], by = p[1];
      let bd = `M${bx.toFixed(1)} ${by.toFixed(1)}`;
      const dir = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < 3; i++) { bx += dir * (30 + r() * 70); by += (r() - 0.3) * 60; bd += ` L${bx.toFixed(1)} ${by.toFixed(1)}`; }
      return bd;
    });
    riftPath = `
    <g filter="url(#glow)">
      <path d="${d}" stroke="hsl(${hueA} 100% 80%)" stroke-width="10" fill="none" opacity=".35"/>
      ${branches.map((b) => `<path d="${b}" stroke="hsl(${hueA} 100% 82%)" stroke-width="3" fill="none" opacity=".5"/>`).join("")}
      <path d="${d}" stroke="#fff" stroke-width="2.2" fill="none"/>
    </g>`;
  }
  const cubeEls = Array.from({ length: cubes }, () => {
    const s = 14 + r() * 46, x = r() * w, y = r() * h, rot = r() * 90, o = 0.15 + r() * 0.35;
    const hue = r() < 0.6 ? hueA : hueB;
    return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${rot.toFixed(0)})" opacity="${o.toFixed(2)}">
      <rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" fill="hsl(${hue} 60% 22%)" stroke="hsl(${hue} 90% 75%)" stroke-width="1.2"/>
      <rect x="${-s / 4}" y="${-s / 4}" width="${s / 2}" height="${s / 2}" fill="hsl(${hue} 90% 70%)" opacity=".25"/></g>`;
  }).join("");
  const mono = monolith
    ? `<g><polygon points="${w * 0.46},${h} ${w * 0.475},${h * 0.32} ${w * 0.5},${h * 0.26} ${w * 0.525},${h * 0.32} ${w * 0.54},${h}" fill="#05050a" stroke="hsl(${hueA} 80% 60%)" stroke-opacity=".5"/>
       <rect x="${w * 0.497}" y="${h * 0.36}" width="${w * 0.006}" height="${h * 0.4}" fill="hsl(${hueA} 100% 80%)" filter="url(#glow)"/></g>`
    : "";
  const ringEl = ring
    ? `<g filter="url(#glow)" opacity=".85"><ellipse cx="${w / 2}" cy="${h * 0.5}" rx="${h * 0.34}" ry="${h * 0.34}" fill="none" stroke="hsl(${hueA} 100% 78%)" stroke-width="2"/>
       <ellipse cx="${w / 2}" cy="${h * 0.5}" rx="${h * 0.26}" ry="${h * 0.26}" fill="url(#core)"/></g>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06060c"/><stop offset="1" stop-color="#0b0a16"/></linearGradient>
    <radialGradient id="n1" cx=".3" cy=".35" r=".6"><stop offset="0" stop-color="hsl(${hueA} 80% 45%)" stop-opacity=".55"/><stop offset="1" stop-color="hsl(${hueA} 80% 30%)" stop-opacity="0"/></radialGradient>
    <radialGradient id="n2" cx=".75" cy=".7" r=".55"><stop offset="0" stop-color="hsl(${hueB} 85% 50%)" stop-opacity=".4"/><stop offset="1" stop-color="hsl(${hueB} 85% 30%)" stop-opacity="0"/></radialGradient>
    <radialGradient id="core"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="hsl(${hueA} 100% 75%)" stop-opacity=".6"/><stop offset="1" stop-color="hsl(${hueA} 100% 40%)" stop-opacity="0"/></radialGradient>
    <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect width="${w}" height="${h}" fill="url(#n1)"/>
  <rect width="${w}" height="${h}" fill="url(#n2)"/>
  ${stars}${ringEl}${cubeEls}${riftPath}${mono}
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
</svg>`;
}

const out = (p, s) => { writeFileSync(new URL(`../public/images/${p}`, import.meta.url), s); };
mkdirSync(new URL("../public/images/seasons", import.meta.url), { recursive: true });

out("hero-void.svg", art({ seed: 7, w: 1920, h: 1080, hueA: 268, hueB: 220, cubes: 12, monolith: true, title: "Разлом Пустоты" }));
out("og-default.svg", art({ seed: 11, w: 1200, h: 630, ring: true, title: "Эхо Пустоты" }));
const seasons = [
  [101, 268, 220, "Сезон I — Пробуждение"],
  [202, 205, 260, "Сезон II"],
  [303, 290, 330, "Сезон III"],
  [404, 185, 230, "Сезон IV"],
  [505, 250, 15, "Сезон V"],
];
seasons.forEach(([seed, a, b, t], i) => out(`seasons/season-${i + 1}.svg`, art({ seed, hueA: a, hueB: b, ring: i % 2 === 1, monolith: i === 0, rift: i !== 3, title: t })));
const lore = ["history", "civilizations", "characters", "rifts", "artifacts", "organizations", "mysteries", "timeline", "secret"];
lore.forEach((k, i) => out(`lore/${k}.svg`, art({ seed: 900 + i * 37, w: 1200, h: 800, hueA: 250 + (i * 13) % 50, hueB: 200 + (i * 17) % 40, ring: i % 3 === 0, monolith: i % 3 === 1, rift: i % 3 !== 0, title: k })));
["project", "update", "event", "story", "announcement", "contest"].forEach((k, i) => out(`news/${k}.svg`, art({ seed: 3000 + i * 71, w: 1200, h: 675, hueA: 255 + i * 8, hueB: 205 + i * 5, ring: i % 2 === 0, title: k })));
console.log("SVG-обложки сгенерированы");
