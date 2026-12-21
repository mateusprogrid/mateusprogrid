#!/usr/bin/env node
// Builds every SVG used by the profile README.
//
//   node scripts/profile/build.mjs                    live data (GITHUB_TOKEN for the stats)
//   node scripts/profile/build.mjs --data file.json   stats from a saved file
//   node scripts/profile/build.mjs --offline          no network: saved leaderboard only
//   node scripts/profile/build.mjs --only guestbook   rebuild some parts only (comma separated)
//
// Parts: header, buttons, menu, titles, dialog, room, whoami, stack, stats, arcade, guestbook, footer.
// Fonts are subset with fontTools when it is installed (pip install fonttools brotli).

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import content from "./content.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const outDir = join(root, "assets");
const dataDir = join(here, "data");
const icons = JSON.parse(await readFile(join(here, "icons.json"), "utf8"));
const metrics = JSON.parse(await readFile(join(here, "metrics.json"), "utf8"));

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const offline = flag("--offline");
const only = option("--only")?.split(",").map((part) => part.trim());
const wants = (part) => !only || only.includes(part);

// Width in pixels of a string set in one of the fonts.
const measure = (value, font, size) =>
  font === "ps" ? [...value].length * size : [...value].reduce((sum, ch) => sum + (metrics[font][ch] ?? 0.6) * size, 0);

// ---------------------------------------------------------------- theme ---

const C = {
  night: "#0a1322",
  navy: "#0b1730",
  panel: "#15233b",
  slot: "#0f1a2d",
  line: "#2b4366",
  gold: "#ffd166",
  goldDark: "#b9781a",
  cream: "#f3eeda",
  white: "#f6f7fb",
  text: "#e9eef7",
  muted: "#9fb0c9",
  dim: "#4a6285",
  ink: "#14213a",
  mint: "#91dfb4",
  lilac: "#c8b9ff",
  cyan: "#8dd8ff",
  orange: "#ff9f5a",
  pink: "#ff8fb1",
};

// ------------------------------------------------------------- helpers ---

const esc = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const unesc = (value) =>
  value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

const fixed = (value) => Number(value.toFixed(3));
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const pct = (seconds, total) => `${fixed((seconds / total) * 100)}%`;

const rect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`;

// Rectangle with stepped "pixel" corners.
const chamfer = (x, y, w, h, fill, p = 4) =>
  rect(x + p, y, w - 2 * p, h, fill) + rect(x, y + p, w, h - 2 * p, fill);

function pixelBox(x, y, w, h, fill, { border, bw = 4, p = 4, shadow } = {}) {
  let out = "";
  if (shadow) out += chamfer(x, y + bw, w, h, shadow, p);
  if (border) {
    out += chamfer(x, y, w, h, border, p);
    out += chamfer(x + bw, y + bw, w - 2 * bw, h - 2 * bw, fill, Math.max(p - bw / 2, 2));
  } else {
    out += chamfer(x, y, w, h, fill, p);
  }
  return out;
}

const text = (x, y, value, cls, size, fill, anchor = "start", extra = "") =>
  `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${extra}>${esc(value)}</text>`;

// Text with a hard pixel shadow under it.
const shadowText = (x, y, value, cls, size, fill, shadow, anchor = "start", offset = 3) =>
  text(x + offset, y + offset, value, cls, size, shadow, anchor) + text(x, y, value, cls, size, fill, anchor);

// Shortens a string until it fits the width, adding an ellipsis.
function fit(value, font, size, width) {
  if (measure(value, font, size) <= width) return value;
  let cut = value;
  while (cut.length > 1 && measure(`${cut}…`, font, size) > width) cut = cut.slice(0, -1);
  return `${cut}…`;
}

// Right-pointing pixel arrow, 3 columns wide and 5 rows tall.
const arrowRight = (x, y, s, fill) =>
  rect(x, y, s, s * 5, fill) + rect(x + s, y + s, s, s * 3, fill) + rect(x + 2 * s, y + 2 * s, s, s, fill);

const arrowDown = (x, y, s, fill) =>
  rect(x, y, s * 5, s, fill) + rect(x + s, y + s, s * 3, s, fill) + rect(x + 2 * s, y + 2 * s, s, s, fill);

const arrowUp = (x, y, s, fill) =>
  rect(x + 2 * s, y, s, s, fill) + rect(x + s, y + s, s * 3, s, fill) + rect(x, y + 2 * s, s * 5, s, fill);

// Draws a sprite from text rows. "." is transparent.
function sprite(x, y, scale, rows, palette) {
  let out = "";
  rows.forEach((row, r) => {
    let c = 0;
    while (c < row.length) {
      const key = row[c];
      if (key === ".") {
        c += 1;
        continue;
      }
      let run = 1;
      while (row[c + run] === key) run += 1;
      out += rect(x + c * scale, y + r * scale, run * scale, scale, palette[key]);
      c += run;
    }
  });
  return out;
}

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function hash(value) {
  let h = 2166136261;
  for (const ch of value) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// A light band that sweeps across a button now and then.
function shine(id, x, y, w, h, { delay = 0, period = 5, opacity = 0.35 } = {}) {
  const css =
    `@keyframes ${id}{0%{transform:translateX(0)}24%,100%{transform:translateX(${w + 40}px)}}` +
    `.${id}{animation:${id} ${period}s ease-in-out ${delay}s infinite}`;
  const svg =
    `<clipPath id="${id}-clip"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` +
    `<g clip-path="url(#${id}-clip)"><g class="${id}">` +
    `<polygon points="${x - 22},${y} ${x - 8},${y} ${x - 22},${y + h} ${x - 36},${y + h}" fill="#ffffff" opacity="${opacity}"/>` +
    `</g></g>`;
  return { svg, css };
}

// --------------------------------------------------------------- icons ---

const customIcons = {
  database: (color) =>
    `<ellipse cx="12" cy="5" rx="8" ry="3" fill="${color}"/>` +
    `<path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5c0 1.7-3.6 3-8 3S4 6.7 4 5z" fill="${color}" opacity=".72"/>` +
    `<path d="M4 11c0 1.7 3.6 3 8 3s8-1.3 8-3M4 16c0 1.7 3.6 3 8 3s8-1.3 8-3" stroke="${C.night}" stroke-width="1.3" fill="none"/>`,
  bars: () =>
    rect(3, 13, 4, 9, "#f2c811") + rect(10, 8, 4, 14, "#f2c811", ' opacity=".85"') + rect(17, 2, 4, 20, "#f2c811", ' opacity=".7"'),
  api: (color) =>
    `<path d="M8 5L2 12l6 7M16 5l6 7-6 7M14 3l-4 18" stroke="${color}" stroke-width="2.4" fill="none" stroke-linecap="square"/>`,
  linkedin: () =>
    `<rect x="1" y="1" width="22" height="22" rx="3" fill="#0a66c2"/>` +
    `<text x="12" y="18" class="m8" font-size="14" fill="#fff" text-anchor="middle">in</text>`,
  pipeline: (color) =>
    rect(1, 8, 6, 8, color) + rect(9, 8, 6, 8, color, ' opacity=".8"') + rect(17, 8, 6, 8, color, ' opacity=".6"') +
    rect(7, 11, 2, 2, color) + rect(15, 11, 2, 2, color) + rect(3, 3, 18, 2, color, ' opacity=".5"') + rect(3, 19, 18, 2, color, ' opacity=".5"'),
  llm: (color) =>
    `<path d="M2 3h20v13H10l-6 5v-5H2z" fill="${color}"/>` +
    `<path d="M12 6l1.2 2.8L16 10l-2.8 1.2L12 14l-1.2-2.8L8 10l2.8-1.2z" fill="${C.night}"/>`,
  rag: (color) =>
    `<path d="M3 2h11l4 4v6h-2V7h-3V4H5v16h6v2H3z" fill="${color}"/>` +
    rect(7, 9, 6, 2, color, ' opacity=".7"') + rect(7, 13, 4, 2, color, ' opacity=".7"') +
    `<circle cx="16.5" cy="16.5" r="3.6" stroke="${color}" stroke-width="2.2" fill="none"/>` +
    `<path d="M19 19l3.5 3.5" stroke="${color}" stroke-width="2.4"/>`,
  agent: (color) =>
    rect(11, 1, 2, 4, color) + rect(9, 0, 6, 2, color, ' opacity=".7"') +
    `<rect x="3" y="5" width="18" height="13" rx="2" fill="${color}"/>` +
    rect(7, 9, 3, 3, C.night) + rect(14, 9, 3, 3, C.night) + rect(9, 14, 6, 2, C.night) +
    rect(0, 9, 2, 6, color) + rect(22, 9, 2, 6, color) + rect(7, 19, 10, 4, color, ' opacity=".7"'),
  cloud: (color) =>
    `<path d="M6.5 19h11a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.6 9.1 5 5 0 0 0 6.5 19z" fill="${color}"/>` +
    rect(8, 13, 8, 2, C.night) + rect(10, 16, 4, 1, C.night),
  sheet: (color) =>
    `<rect x="2" y="3" width="20" height="18" rx="2" fill="${color}"/>` +
    rect(4, 8, 16, 1.6, C.night) + rect(4, 12.5, 16, 1.6, C.night) + rect(4, 17, 16, 1.6, C.night) + rect(9, 5, 1.6, 15, C.night),
  globe: (color) =>
    `<circle cx="12" cy="12" r="9" stroke="${color}" stroke-width="2.2" fill="none"/>` +
    `<path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" stroke="${color}" stroke-width="1.8" fill="none"/>`,
};

function icon(name, x, y, size, color) {
  const scale = size / 24;
  const open = `<g transform="translate(${x} ${y}) scale(${scale})">`;
  if (customIcons[name]) return `${open}${customIcons[name](color || C.cream)}</g>`;
  const data = icons[name];
  if (!data) throw new Error(`Unknown icon: ${name}`);
  let fill = color || `#${data.hex}`;
  if (!color && luminance(fill) < 0.12) fill = C.cream;
  return `${open}<path d="${data.path}" fill="${fill}"/></g>`;
}

// --------------------------------------------------------------- fonts ---

const fontFiles = {
  ps: { family: "PS2P", file: "press-start-2p.woff2" },
  m8: { family: "Mulish800", file: "mulish-800.woff2" },
  m6: { family: "Mulish600", file: "mulish-600.woff2" },
};

const hasFontTools = (() => {
  try {
    execFileSync("python3", ["-c", "import fontTools.subset, brotli"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

async function fontFace(key, chars) {
  const { family, file } = fontFiles[key];
  const source = join(here, "fonts", file);
  let data;
  if (hasFontTools) {
    const target = join(tmpdir(), `profile-font-${key}-${process.pid}.woff2`);
    const unicodes = [...new Set([...chars, " "])]
      .map((ch) => `U+${ch.codePointAt(0).toString(16).padStart(4, "0")}`)
      .join(",");
    execFileSync("python3", [
      "-m",
      "fontTools.subset",
      source,
      `--unicodes=${unicodes}`,
      "--flavor=woff2",
      "--no-hinting",
      `--output-file=${target}`,
    ]);
    data = await readFile(target);
    await rm(target, { force: true });
  } else {
    data = await readFile(source);
  }
  return `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${data.toString("base64")}) format('woff2')}`;
}

const reducedMotion = "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";

async function document(width, height, title, body, css = "") {
  const used = Object.keys(fontFiles).filter((key) => body.includes(`class="${key}"`) || body.includes(`class="${key} `));
  const chars = unesc(body.replace(/<[^>]+>/g, ""));
  const faces = await Promise.all(used.map((key) => fontFace(key, chars)));
  const classes = used
    .map((key) => {
      const { family } = fontFiles[key];
      const weight = key === "ps" ? 400 : key === "m8" ? 800 : 600;
      return `.${key}{font-family:'${family}',${key === "ps" ? "monospace" : "sans-serif"};font-weight:${weight}}`;
    })
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}" shape-rendering="crispEdges">` +
    `<title>${esc(title)}</title><style>${faces.join("")}${classes}${css}${reducedMotion}</style>${body}</svg>\n`
  );
}

// -------------------------------------------------------- shared scenery ---

const twinkleCss =
  "@keyframes tw{0%,100%{opacity:1}50%{opacity:.18}}.tw{animation:tw 2.8s steps(2,end) infinite}" +
  "@keyframes drift{from{transform:translateX(0)}to{transform:translateX(46px)}}.cloud{animation:drift 14s ease-in-out infinite alternate}" +
  "@keyframes blink{50%{opacity:0}}.blink{animation:blink 1.05s steps(1,end) infinite}";

function stars(width, height, count, seed, avoid = []) {
  const random = seeded(seed);
  let out = "";
  let placed = 0;
  while (placed < count) {
    const x = Math.round((random() * (width - 8)) / 2) * 2;
    const y = Math.round((random() * height) / 2) * 2;
    if (avoid.some(([ax, ay, aw, ah]) => x > ax && x < ax + aw && y > ay && y < ay + ah)) continue;
    const size = random() > 0.8 ? 4 : 2;
    const delay = (random() * 1.8).toFixed(2);
    const twinkle = random() > 0.55 ? ` class="tw" style="animation-delay:${delay}s"` : "";
    out += rect(x, y, size, size, C.cream, `${twinkle} opacity="${(0.45 + random() * 0.55).toFixed(2)}"`);
    placed += 1;
  }
  return out;
}

const sparkle = (x, y, s, fill, delay) =>
  `<g class="tw" style="animation-delay:${delay}s">` +
  rect(x + s, y, s, s * 3, fill) +
  rect(x, y + s, s * 3, s, fill) +
  rect(x + s, y - s, s, s, fill, ' opacity=".6"') +
  rect(x + s, y + 3 * s, s, s, fill, ' opacity=".6"') +
  rect(x - s, y + s, s, s, fill, ' opacity=".6"') +
  rect(x + 3 * s, y + s, s, s, fill, ' opacity=".6"') +
  "</g>";

const cloudRows = ["....XXXX......", "..XXXXXXXX.XX.", ".XXXXXXXXXXXXX", "XXXXXXXXXXXXXX"];

function cloud(x, y, s, fill) {
  return `<g class="cloud" opacity=".28">${sprite(x, y, s, cloudRows, { X: fill })}</g>`;
}

function hills(width, height, base, layers) {
  let out = "";
  layers.forEach(({ fill, amplitude, phase, offset, step }) => {
    for (let x = 0; x < width; x += step) {
      const wave =
        Math.sin((x + phase) / 90) * amplitude + Math.sin((x + phase * 2) / 37) * amplitude * 0.35;
      const top = Math.round((base - offset - wave) / 4) * 4;
      out += rect(x, top, step, height - top, fill);
    }
  });
  return out;
}

// ----------------------------------------------------------------- Byte ---
// Byte is the robot from the portfolio game. 16 columns, 21 rows.

const BYTE = {
  head: [
    "..OOOOOOOOOOOO..",
    ".OGGGGGGGGGGGGO.",
    ".OGSSSSSSSSSSDO.",
    ".OGSSSSSSSSSSDO.",
    ".OGSSESSSSESSDO.",
    ".OGSSESSSSESSDO.",
    ".OGSSSSSSSSSSDO.",
    ".OGSSSEEEESSSDO.",
    ".OGSSSSSSSSSSDO.",
    ".OGDDDDDDDDDDDO.",
    "..OOOOOOOOOOOO..",
  ],
  body: [
    "......ODDO......",
    "...OOOOOOOOOO...",
    "..OGOGGGGGGOGO..",
    "..OGOGGYGGGOGO..",
    "..OOOGGGGGGOOO..",
    "....OOOOOOOO....",
  ],
  stand: ["....OBO..OBO....", "....OBO..OBO....", "...OYYO..OYYO...", "...OOOO..OOOO..."],
  runA: ["....OBO..OBO....", "...OBO....OBO...", "..OYYO....OYYO..", "..OOOO....OOOO.."],
  runB: [".....OBOOBO.....", ".....OBOOBO.....", "....OYYOOYYO....", "....OOOOOOOO...."],
};

const BYTE_COLORS = { O: "#1a2338", G: "#c3cddd", D: "#8794ad", S: "#0f2f3a", E: "#7dffa8", B: "#5b6b8c", Y: "#ffb347" };

// Animated Byte. mode "idle" breathes and blinks, mode "run" swaps leg frames.
function byte(x, y, s, mode = "idle") {
  const css =
    "@keyframes eye{0%,91%,100%{opacity:0}93%,97%{opacity:1}}.eye{animation:eye 4.4s infinite}" +
    (mode === "run"
      ? "@keyframes la{0%,49.9%{opacity:1}50%,100%{opacity:0}}@keyframes lb{0%,49.9%{opacity:0}50%,100%{opacity:1}}" +
        ".la{animation:la .28s infinite}.lb{animation:lb .28s infinite}" +
        `@keyframes bob{0%,49.9%{transform:translateY(0)}50%,100%{transform:translateY(-${s}px)}}.bob{animation:bob .28s infinite}`
      : `@keyframes breathe{0%,49.9%{transform:translateY(0)}50%,100%{transform:translateY(${s}px)}}.breathe{animation:breathe 1.3s infinite}`);
  const eyes =
    rect(x + 5 * s, y + 4 * s, s, 2 * s, BYTE_COLORS.S) +
    rect(x + 10 * s, y + 4 * s, s, 2 * s, BYTE_COLORS.S) +
    rect(x + 5 * s, y + 5 * s, s, s, BYTE_COLORS.D) +
    rect(x + 10 * s, y + 5 * s, s, s, BYTE_COLORS.D);
  const top =
    sprite(x, y, s, BYTE.head, BYTE_COLORS) +
    `<g class="eye" opacity="0">${eyes}</g>` +
    sprite(x, y + 11 * s, s, BYTE.body, BYTE_COLORS);
  const legsY = y + 17 * s;
  let svg;
  if (mode === "run") {
    svg =
      `<g class="bob">${top}</g>` +
      `<g class="la">${sprite(x, legsY, s, BYTE.runA, BYTE_COLORS)}</g>` +
      `<g class="lb" opacity="0">${sprite(x, legsY, s, BYTE.runB, BYTE_COLORS)}</g>`;
  } else {
    svg = `<g class="breathe">${top}</g>${sprite(x, legsY, s, BYTE.stand, BYTE_COLORS)}`;
  }
  return { svg, css };
}

const byteHead = (x, y, s) => sprite(x, y, s, BYTE.head, BYTE_COLORS);

// Typewriter dialogue that cycles through lines with SMIL (works inside <img>).
function dialogue(lines, { x, y, size, cycle = 22, color = C.cream }) {
  const segment = cycle / lines.length;
  const perChar = 0.075;
  const times = [];
  const widths = [];
  lines.forEach((line, index) => {
    const start = index * segment;
    for (let c = 0; c <= line.length; c += 1) {
      times.push((start + c * perChar) / cycle);
      widths.push(c * size);
    }
    times.push((start + segment - 0.45) / cycle);
    widths.push(0);
  });
  const keyTimes = times.map((t) => t.toFixed(4)).join(";");
  const clipId = `typing-${size}`;
  const anim = (attr, values) =>
    `<animate attributeName="${attr}" values="${values}" keyTimes="${keyTimes}" calcMode="discrete" dur="${cycle}s" repeatCount="indefinite"/>`;

  let out = `<clipPath id="${clipId}"><rect x="${x}" y="${y - size - 4}" width="0" height="${size + 12}">${anim("width", widths.join(";"))}</rect></clipPath>`;
  out += `<g clip-path="url(#${clipId})">`;
  lines.forEach((line, index) => {
    const start = (index * segment) / cycle;
    const end = ((index + 1) * segment) / cycle;
    const values = index === 0 ? "1;0" : "0;1;0";
    const kt = index === 0 ? `0;${end.toFixed(4)}` : `0;${start.toFixed(4)};${Math.min(end, 0.9999).toFixed(4)}`;
    out += `<g opacity="${index === 0 ? 1 : 0}"><animate attributeName="opacity" values="${values}" keyTimes="${kt}" calcMode="discrete" dur="${cycle}s" repeatCount="indefinite"/>`;
    out += text(x, y, line, "ps", size, color);
    out += "</g>";
  });
  out += "</g>";
  out += `<rect x="${x}" y="${y - size + 1}" width="${Math.round(size * 0.6)}" height="${size}" fill="${C.gold}" class="blink">${anim("x", widths.map((w) => x + w + 2).join(";"))}</rect>`;
  return out;
}

// --------------------------------------------------------------- header ---

async function header({ mobile }) {
  const width = mobile ? 600 : 1000;
  const height = mobile ? 620 : 390;
  const h = content.header;
  let body = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#4aa0e6"/><stop offset=".42" stop-color="#2a6fb8"/>` +
    `<stop offset=".78" stop-color="#143f78"/><stop offset="1" stop-color="#0b2247"/></linearGradient></defs>`;
  body += rect(0, 0, width, height, "url(#sky)");

  const avoid = mobile ? [[60, 40, 480, 330]] : [[190, 40, 620, 240]];
  body += stars(width, height * 0.72, mobile ? 30 : 46, mobile ? 7 : 3, avoid);
  body += cloud(mobile ? 20 : 60, mobile ? 30 : 34, 6, "#e6f2ff");
  body += cloud(mobile ? 380 : 780, mobile ? 120 : 92, 5, "#e6f2ff");
  body += sparkle(mobile ? 520 : 840, mobile ? 64 : 150, 4, C.gold, 0.4);
  body += sparkle(mobile ? 70 : 150, mobile ? 210 : 120, 3, C.gold, 1.6);

  body += hills(width, height, height - (mobile ? 54 : 46), [
    { fill: "#163e73", amplitude: 18, phase: 40, offset: 26, step: 8 },
    { fill: "#0d2a55", amplitude: 12, phase: 150, offset: 6, step: 8 },
  ]);
  body += rect(0, height - 14, width, 14, "#081a38");

  const cx = width / 2;
  const chipSize = mobile ? 15 : 13;
  const chipW = h.chip.length * chipSize + 32;
  const chipY = mobile ? 44 : 40;
  body += pixelBox(cx - chipW / 2, chipY, chipW, chipSize + 22, "#b9e1fa", { border: C.navy, bw: 3, p: 4 });
  body += text(cx, chipY + chipSize + 9, h.chip, "ps", chipSize, C.navy, "middle");

  const name = (value, y, size) => shadowText(cx, y, value, "ps", size, C.white, C.navy, "middle", 4);

  if (mobile) {
    body += name(h.name.split(" ")[0], 176, 64);
    body += name(h.name.split(" ")[1], 256, 64);
    body += text(cx, 312, "Software Developer &", "m8", 30, "#ffffff", "middle");
    body += text(cx, 350, "Tech Entrepreneur", "m8", 30, "#ffffff", "middle");
    body += text(cx, 388, h.tagline, "m6", 18, "#c6d8ee", "middle");
  } else {
    body += name(h.name, 152, 56);
    body += text(cx, 200, h.role, "m8", 26, "#ffffff", "middle");
    body += text(cx, 230, h.mission, "m8", 17, "#d4e3f5", "middle");
    body += text(cx, 254, h.tagline, "m6", 14, "#b9cce6", "middle");
  }

  const size = mobile ? 16 : 14;
  const boxW = mobile ? 528 : 520;
  const boxX = cx - boxW / 2;
  const boxY = mobile ? 420 : 282;
  const boxH = size + 34;
  body += pixelBox(boxX, boxY, boxW, boxH, "#0b1730", { border: C.gold, bw: 3, p: 5, shadow: "#06102a" });
  body += dialogue(h.dialogue, { x: boxX + 22, y: boxY + size + 15, size });
  body += `<g class="blink">${arrowDown(boxX + boxW - 26, boxY + boxH - 12, 2, C.gold)}</g>`;

  const s = mobile ? 6 : 5;
  const mascot = byte(mobile ? 34 : 60, height - 14 - 21 * s + s, s, "idle");
  body += mascot.svg;
  return document(width, height, `${h.name}, ${h.role}`, body, twinkleCss + mascot.css);
}

// -------------------------------------------------------------- buttons ---

async function button({ label, icon: iconName, primary, play }) {
  const height = 46;
  const lead = play ? 22 : 28;
  const width = Math.round(14 + lead + measure(label, "ps", 10) + 14);
  const fill = primary ? C.gold : C.panel;
  const border = primary ? "#7a4a0c" : C.line;
  const shadow = primary ? C.goldDark : "#0a1322";
  const color = primary ? C.ink : C.cream;
  let css = "";
  let body = pixelBox(0, 0, width, height - 4, fill, { border, bw: 3, p: 4, shadow });
  if (primary) {
    body += rect(7, 6, width - 14, 3, "#fff3c4", ' opacity=".7"');
    const glint = shine("shine", 3, 3, width - 6, height - 10, { delay: 1.2 });
    body += glint.svg;
    css += glint.css;
  }
  if (play) {
    css += "@keyframes nudge{0%,49.9%{transform:translateX(0)}50%,100%{transform:translateX(3px)}}.nudge{animation:nudge .6s infinite}";
    body += `<g class="nudge">${arrowRight(16, 14, 3, color)}</g>`;
  } else {
    body += icon(iconName, 14, 12, 18, primary ? C.ink : undefined);
  }
  body += text(14 + lead, 27, label, "ps", 10, color);
  return { svg: await document(width, height, label, body, css), width };
}

async function iconButton({ label, icon: iconName }) {
  const size = 46;
  let body = pixelBox(0, 0, size, size - 4, C.panel, { border: C.line, bw: 3, p: 4, shadow: "#0a1322" });
  body += icon(iconName, 12, 9, 22);
  return document(size, size, label, body);
}

async function coffeeButton({ label }) {
  const height = 46;
  const width = Math.round(52 + measure(label, "ps", 9) + 16);
  let body = pixelBox(0, 0, width, height - 4, "#f6ead2", { border: "#5a3417", bw: 3, p: 4, shadow: "#a8784a" });
  const cup = [
    "..........",
    "WWWWWWW...",
    "WCCCCCWWW.",
    "WCCCCCW.W.",
    "WCCCCCW.W.",
    "WCCCCCWWW.",
    ".WCCCW....",
    "WWWWWWWW..",
  ];
  body += sprite(16, 12, 3, cup, { W: "#5a3417", C: "#c0773a" });
  const steam = (x, delay) =>
    `<g class="steam" style="animation-delay:${delay}s">${rect(x, 8, 3, 3, "#a8784a")}${rect(x + 3, 5, 3, 3, "#a8784a")}</g>`;
  body += steam(21, 0) + steam(30, 0.7);
  body += text(52, 26, label, "ps", 9, "#3b2414");
  const css =
    "@keyframes steam{0%{opacity:0;transform:translateY(4px)}30%{opacity:.9}100%{opacity:0;transform:translateY(-6px)}}" +
    ".steam{animation:steam 1.4s ease-out infinite;opacity:0}";
  return document(width, height, label, body, css);
}

async function smallTab({ label, up }) {
  const height = 32;
  const width = Math.round(measure(label, "ps", 8) + (up ? 40 : 26));
  let body = pixelBox(0, 0, width, height - 3, C.navy, { border: C.line, bw: 2, p: 3, shadow: "#06102a" });
  if (up) body += arrowUp(13, 11, 2, C.gold);
  body += text(up ? 29 : 13, 19, label, "ps", 8, C.cream);
  return document(width, height, label, body);
}

// --------------------------------------------------------------- titles ---

async function sectionTitle(label) {
  const size = 13;
  const width = 44 + measure(label, "ps", size) + 22;
  const height = 42;
  let body = pixelBox(0, 0, width, height - 4, C.navy, { border: C.line, bw: 3, p: 4, shadow: "#06102a" });
  body += arrowRight(16, 12, 3, C.gold);
  body += text(38, 26, label, "ps", size, C.cream);
  body += rect(8, height - 12, 26, 3, C.gold);
  return document(width, height, label, body);
}

// ------------------------------------------------------- dialog banner ---

async function dialogBanner({ mobile }) {
  const width = mobile ? 600 : 1000;
  const height = mobile ? 132 : 112;
  const lines = mobile ? content.dialog.mobile : content.dialog.desktop;
  let body = pixelBox(0, 0, width, height - 4, "#0b1730", { border: C.gold, bw: 3, p: 6, shadow: "#06102a" });
  const frame = mobile ? 92 : 80;
  const fx = 16;
  const fy = (height - 4 - frame) / 2;
  body += pixelBox(fx, fy, frame, frame, "#163e73", { border: C.line, bw: 3, p: 4 });
  const s = mobile ? 5 : 4;
  body += byteHead(fx + (frame - 16 * s) / 2, fy + (frame - 11 * s) / 2, s);
  const tx = fx + frame + 20;
  body += text(tx, mobile ? 36 : 32, "BYTE", "ps", mobile ? 12 : 10, C.mint);
  const size = mobile ? 15 : 14;
  body += dialogue(lines, { x: tx, y: mobile ? 82 : 70, size, cycle: 12 });
  body += `<g class="blink">${arrowDown(width - 34, height - 26, 3, C.gold)}</g>`;
  return document(width, height, lines.join(" ").replace(/> /g, ""), body, twinkleCss);
}

// ----------------------------------------------------------------- room ---
// Byte coding in a small room. The window follows the time of day in São Paulo
// when the image is built, so it changes during the day.

function periodNow() {
  const forced = option("--period");
  if (forced) return forced;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  if (hour >= 6 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "sunset";
  return "night";
}

const SKIES = {
  night: { top: "#0b1638", bottom: "#24397a", body: "#f3eeda", bodyX: 150, bodyY: 62, city: "#0c1428", lights: true },
  morning: { top: "#7cc4f5", bottom: "#ffe3b0", body: "#ffd166", bodyX: 70, bodyY: 118, city: "#5a6f96", lights: false },
  day: { top: "#3f97e0", bottom: "#a8dcff", body: "#ffd166", bodyX: 150, bodyY: 62, city: "#4f6a95", lights: false },
  sunset: { top: "#ff9f5a", bottom: "#ff8fb1", body: "#ffd166", bodyX: 66, bodyY: 126, city: "#3a2a5a", lights: true },
};

const CAT = [
  "..........OO.",
  ".........OGGO",
  "..OOOOOOOGKGO",
  ".OGGGGGGGGGGO",
  "OGGGLGGGGGGO.",
  "OGGGGGGGGGO..",
  ".OOOOOOOOO...",
];

const PLANT = ["..L.L..", ".LLLLL.", "LL.L.LL", ".LLLLL.", "..LLL..", "...L...", ".PPPPP.", ".PPPPP.", "..PPP.."];

async function room() {
  const W = 480;
  const H = 360;
  const period = periodNow();
  const sky = SKIES[period];
  let css =
    twinkleCss +
    "@keyframes code{from{transform:translateY(0)}to{transform:translateY(-120px)}}.code{animation:code 7s linear infinite}" +
    "@keyframes tapa{0%,49.9%{transform:translateY(0)}50%,100%{transform:translateY(-4px)}}.tapa{animation:tapa .3s infinite}" +
    "@keyframes tapb{0%,49.9%{transform:translateY(-4px)}50%,100%{transform:translateY(0)}}.tapb{animation:tapb .3s infinite}" +
    "@keyframes steam{0%{opacity:0;transform:translateY(4px)}30%{opacity:.8}100%{opacity:0;transform:translateY(-14px)}}.steam{animation:steam 1.8s ease-out infinite;opacity:0}" +
    "@keyframes zz{0%{opacity:0;transform:translate(0,0)}20%{opacity:1}100%{opacity:0;transform:translate(10px,-22px)}}.zz{animation:zz 2.6s ease-out infinite;opacity:0}" +
    "@keyframes skyline{from{transform:translateX(0)}to{transform:translateX(-26px)}}.sky{animation:skyline 30s ease-in-out infinite alternate}";
  let body = `<defs><linearGradient id="win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.top}"/><stop offset="1" stop-color="${sky.bottom}"/></linearGradient></defs>`;

  // wall and floor
  body += rect(0, 0, W, H, "#1b2a4a");
  for (let y = 12; y < 290; y += 24) for (let x = (y / 24) % 2 ? 0 : 12; x < W; x += 24) body += rect(x, y, 4, 4, "#22345a");
  body += rect(0, 290, W, 6, "#5c3d2a") + rect(0, 296, W, H - 296, "#4a3122");
  for (let y = 312; y < H; y += 18) body += rect(0, y, W, 2, "#3b2619");
  body += chamfer(150, 318, 210, 30, "#7a2f4a", 6) + chamfer(160, 322, 190, 22, "#9c3d5f", 4);

  // window
  body += rect(34, 38, 156, 124, "#c9b38a") + rect(40, 44, 144, 112, "url(#win)");
  if (period === "night" || period === "sunset") body += stars(144, 60, 12, 5).replace(/x="(\d+)" y="(\d+)"/g, (m, x, y) => `x="${Number(x) + 40}" y="${Number(y) + 44}"`);
  body += chamfer(sky.bodyX - 10, sky.bodyY - 10, 20, 20, sky.body, 4);
  if (period === "night") body += chamfer(sky.bodyX - 4, sky.bodyY - 12, 18, 18, sky.top, 4);
  if (period !== "night") body += `<g class="cloud" opacity=".85">${sprite(52, 60, 3, cloudRows, { X: "#ffffff" })}</g>`;
  const random = seeded(42);
  let city = "";
  for (let x = 40; x < 184 + 26; x += 14) {
    const h = 18 + Math.round(random() * 34);
    city += rect(x, 156 - h, 12, h, sky.city);
    if (sky.lights) {
      for (let wy = 156 - h + 4; wy < 152; wy += 7) {
        for (let wx = x + 2; wx < x + 10; wx += 5) {
          if (random() > 0.55) city += rect(wx, wy, 2, 3, C.gold, random() > 0.7 ? ` class="tw" style="animation-delay:${(random() * 1.8).toFixed(2)}s"` : "");
        }
      }
    }
  }
  body += `<clipPath id="pane"><rect x="40" y="44" width="144" height="112"/></clipPath><g clip-path="url(#pane)"><g class="sky">${city}</g></g>`;
  body += rect(109, 44, 6, 112, "#c9b38a") + rect(40, 97, 144, 5, "#c9b38a") + rect(30, 160, 164, 6, "#a8916a");

  // poster and shelf
  body += pixelBox(232, 46, 70, 78, "#163e73", { border: C.night, bw: 3, p: 3 });
  body += byteHead(243, 58, 3) + text(267, 112, "RUN", "ps", 9, C.gold, "middle");
  body += rect(330, 90, 126, 6, "#6f4a2c") + rect(330, 96, 126, 3, "#3b2619");
  [[336, 58, 10, C.cyan], [348, 64, 9, C.gold], [359, 54, 10, C.lilac], [371, 66, 8, C.mint], [381, 60, 6, C.pink]].forEach(([x, y, w, c]) => {
    body += rect(x, y, w, 90 - y, c) + rect(x, y + 4, w, 2, C.night, ' opacity=".35"');
  });
  body += sprite(412, 56, 4, PLANT.slice(0, 6), { L: "#5fae3c" }) + sprite(412, 80, 4, PLANT.slice(6).map((r) => r), { P: "#b9781a" }).replace(/y="(\d+)"/g, (m, y) => `y="${Number(y) - 2}"`);

  // floor plant and sleeping cat
  body += sprite(16, 226, 6, PLANT, { L: "#4f9a4a", P: "#b9781a" });
  body += sprite(196, 292, 4, CAT, { O: "#2a3954", G: "#9fb0c9", K: "#2a3954", L: "#c3cddd" });
  body += `<g class="zz">${text(250, 290, "z", "ps", 10, C.cream)}</g><g class="zz" style="animation-delay:1.3s">${text(258, 280, "z", "ps", 8, C.cream)}</g>`;

  // Byte behind the desk
  const mascot = byte(304, 160, 4, "idle");
  body += mascot.svg;
  css += mascot.css;

  // desk
  body += rect(104, 232, 342, 12, "#6f4a2c") + rect(104, 244, 342, 4, "#4a3122");
  body += rect(118, 248, 12, 48, "#4a3122") + rect(420, 248, 12, 48, "#4a3122") + rect(340, 248, 80, 34, "#5c3d2a") + rect(374, 262, 12, 4, C.gold);

  // monitor with scrolling code
  body += rect(178, 214, 16, 18, "#0a1322") + rect(162, 228, 48, 4, "#0a1322");
  body += pixelBox(126, 128, 122, 90, "#0a1322", { p: 4 });
  body += rect(132, 134, 110, 78, "#0d1a2e");
  const colors = [C.mint, C.cyan, C.gold, C.pink, C.lilac, C.cream];
  const codeRandom = seeded(7);
  let lines = "";
  for (let i = 0; i < 20; i += 1) {
    const indent = [0, 8, 16, 8][i % 4];
    let x = 138 + indent;
    const parts = 1 + Math.floor(codeRandom() * 3);
    for (let k = 0; k < parts; k += 1) {
      const w = 10 + Math.round(codeRandom() * 26);
      if (x + w > 236) break;
      lines += rect(x, 140 + i * 12, w, 4, colors[Math.floor(codeRandom() * colors.length)]);
      x += w + 6;
    }
  }
  body += `<clipPath id="screen"><rect x="132" y="134" width="110" height="78"/></clipPath><g clip-path="url(#screen)"><g class="code">${lines}<g transform="translate(0 120)">${lines}</g></g></g>`;
  body += rect(232, 204, 6, 4, C.mint, ' class="blink"');

  // keyboard, hands, mug and lamp
  body += rect(288, 224, 92, 8, "#0f1a2d");
  for (let x = 292; x < 376; x += 8) body += rect(x, 226, 4, 2, "#2b4366");
  body += `<g class="tapa">${rect(300, 216, 12, 10, BYTE_COLORS.O)}${rect(302, 218, 8, 6, BYTE_COLORS.G)}</g>`;
  body += `<g class="tapb">${rect(356, 216, 12, 10, BYTE_COLORS.O)}${rect(358, 218, 8, 6, BYTE_COLORS.G)}</g>`;
  body += rect(258, 212, 20, 20, "#f3eeda") + rect(260, 214, 16, 4, "#6b3f1d") + rect(278, 216, 6, 3, "#f3eeda") + rect(281, 216, 3, 10, "#f3eeda") + rect(278, 223, 6, 3, "#f3eeda");
  body += `<g class="steam">${rect(262, 204, 3, 3, C.cream)}${rect(265, 200, 3, 3, C.cream)}</g><g class="steam" style="animation-delay:.9s">${rect(270, 204, 3, 3, C.cream)}${rect(273, 200, 3, 3, C.cream)}</g>`;
  const lampOn = period === "night" || period === "sunset";
  if (lampOn) body += `<polygon points="400,186 428,186 446,232 382,232" fill="${C.gold}" opacity=".16"/>`;
  body += rect(408, 228, 20, 4, "#0a1322") + rect(416, 196, 4, 32, "#0a1322") + rect(402, 180, 30, 8, lampOn ? C.gold : "#8794ad") + rect(406, 188, 22, 4, lampOn ? "#fff3c4" : "#5b6b8c");

  const when = { night: "at night", morning: "in the morning", day: "during the day", sunset: "at sunset" }[period];
  // Transparent strip at the bottom: GitHub ignores <br clear>, so this keeps the next block from touching the image.
  return document(W, H + 40, `Pixel art of Byte, the robot from my portfolio, coding ${when} in a small room in São Paulo.`, body, css);
}

// ------------------------------------------------------------- terminal ---
// A neofetch-style card with the main stack and contacts.

async function terminal({ mobile }) {
  const w = content.whoami;
  const rows = [
    { title: "mateus@github" },
    { rule: true },
    ...w.info,
    { section: "Contact" },
    ...w.contact,
  ];
  const W = mobile ? 600 : 1000;
  const keySize = mobile ? 12 : 10;
  const valueSize = mobile ? 18 : 15;
  const step = mobile ? 31 : 24;
  const artScale = mobile ? 5 : 8;
  const artW = 16 * artScale;
  const artH = 21 * artScale;
  const keyCols = mobile ? 13 : 12;
  const widest = Math.max(...rows.filter((r) => r.value).map((r) => measure(r.value, "m8", valueSize)));
  // On wide screens the logo and the list are centred together.
  const artX = mobile ? 26 : Math.round((W - (artW + 56 + keyCols * keySize + widest)) / 2);
  const artY = mobile ? 96 : 100;
  const listX = mobile ? 26 : artX + artW + 56;
  const listY = mobile ? 92 + artH + 40 : 104;
  const valueX = listX + keyCols * keySize;
  const H = listY + rows.length * step + (mobile ? 92 : 78);

  let css =
    "@keyframes reveal{from{opacity:0}to{opacity:1}}" +
    "@keyframes blink{50%{opacity:0}}.blink{animation:blink 1.05s steps(1,end) infinite}";
  let body = pixelBox(0, 0, W, H, "#0a111f", { border: C.line, bw: 3, p: 6 });
  body += rect(3, 3, W - 6, 34, "#15233b") + rect(3, 37, W - 6, 2, C.line);
  [C.pink, C.gold, C.mint].forEach((c, i) => {
    body += rect(18 + i * 20, 14, 12, 12, c);
  });
  body += text(W / 2, 25, "mateus@github: ~", "ps", 9, C.muted, "middle");

  // prompt and the typed command
  const promptY = 70;
  const prompt = "mateus@github:~$";
  const pSize = mobile ? 12 : 11;
  body += text(26, promptY, prompt, "ps", pSize, C.mint);
  const cmdX = 26 + measure(prompt, "ps", pSize) + pSize;
  body += `<clipPath id="cmd"><rect x="${cmdX}" y="${promptY - pSize - 2}" width="0" height="${pSize + 6}"><animate attributeName="width" values="0;${8 * pSize}" dur=".8s" begin=".3s" fill="freeze" calcMode="discrete" keyTimes="0;1"/></rect></clipPath>`;
  let typed = "";
  "neofetch".split("").forEach((ch, i) => {
    typed += `<set attributeName="width" to="${(i + 1) * pSize}" begin="${(0.3 + i * 0.1).toFixed(2)}s" fill="freeze"/>`;
  });
  body = body.replace(`<animate attributeName="width" values="0;${8 * pSize}" dur=".8s" begin=".3s" fill="freeze" calcMode="discrete" keyTimes="0;1"/>`, typed);
  body += `<g clip-path="url(#cmd)">${text(cmdX, promptY, "neofetch", "ps", pSize, C.cream)}</g>`;

  // Chrome does not start CSS animations delayed by more than about 2 s inside <img>, so all of this finishes before that.
  const start = 0.9;
  const reveal = (i) => ` style="animation:reveal .01s step-end ${(start + i * 0.05).toFixed(2)}s both"`;

  // Byte as the logo
  const logo = byte(artX, artY, artScale, "idle");
  css += logo.css;
  body += `<g${reveal(0)}>${logo.svg}</g>`;

  rows.forEach((row, i) => {
    const y = listY + i * step;
    let line = "";
    if (row.title) {
      line = text(listX, y, row.title, "ps", keySize + 2, C.gold);
    } else if (row.rule) {
      line = rect(listX, y - keySize / 2, measure("mateus@github", "ps", keySize + 2), 2, C.dim);
    } else if (row.section) {
      line = rect(listX, y - keySize / 2, 18, 2, C.dim) + text(listX + 26, y, row.section, "ps", keySize, C.muted) + rect(listX + 34 + measure(row.section, "ps", keySize), y - keySize / 2, 18, 2, C.dim);
    } else {
      line = text(listX, y, row.key, "ps", keySize, C.cyan);
      const dotsFrom = listX + measure(row.key, "ps", keySize) + 8;
      for (let x = dotsFrom; x < valueX - 10; x += 8) line += rect(x, y - 2, 2, 2, C.dim);
      // Long values get a smaller size instead of being cut.
      const maxW = W - valueX - 22;
      const size = Math.min(valueSize, Math.floor((maxW / measure(row.value, "m8", 1)) * 10) / 10);
      line += text(valueX, y, row.value, "m8", size, C.text);
    }
    body += `<g${reveal(i + 1)}>${line}</g>`;
  });

  // neofetch colour blocks and the cursor
  const blocksY = listY + rows.length * step - (mobile ? 6 : 8);
  const palette = ["#2b4366", C.pink, C.mint, C.gold, C.cyan, C.lilac, C.orange, C.cream];
  palette.forEach((c, i) => {
    body += `<g${reveal(rows.length + 1)}>${rect(listX + i * (mobile ? 30 : 26), blocksY, mobile ? 30 : 26, mobile ? 18 : 14, c)}</g>`;
  });
  const endY = H - (mobile ? 34 : 26);
  body += `<g${reveal(rows.length + 2)}>${text(26, endY, prompt, "ps", pSize, C.mint)}${rect(cmdX, endY - pSize, Math.round(pSize * 0.7), pSize, C.gold, ' class="blink"')}</g>`;

  const label = `Terminal running neofetch: ${rows.filter((r) => r.key).map((r) => `${r.key}: ${r.value}`).join("; ")}.`;
  return document(W, H, label, body, css);
}

// ------------------------------------------------------------ inventory ---

async function inventory(group) {
  const width = 410;
  const slot = 54;
  const pitch = 61;
  const height = 158;
  let body = pixelBox(0, 0, width, height, C.panel, { border: C.line, bw: 3, p: 6 });
  body += rect(16, 18, 10, 10, group.color);
  body += text(34, 28, group.title, "ps", 11, group.color);
  body += rect(16, 40, width - 32, 2, C.line);
  const start = (width - (group.items.length * pitch - (pitch - slot))) / 2;
  group.items.forEach((item, i) => {
    const x = Math.round(start + i * pitch);
    const y = 56;
    body += `<g class="pop" style="animation-delay:${(0.15 + i * 0.09).toFixed(2)}s">`;
    body += pixelBox(x, y, slot, slot, C.slot, { border: "#25395a", bw: 2, p: 3 });
    body += icon(item.icon, x + 13, y + 13, 28, item.color);
    // Long names get a smaller size so they never touch the next label.
    const labelSize = Math.min(10.5, Math.floor(((pitch - 5) / measure(item.label, "m6", 1)) * 10) / 10);
    body += text(x + slot / 2, y + slot + 20, item.label, "m6", labelSize, C.muted, "middle");
    body += "</g>";
  });
  const css =
    "@keyframes pop{0%{opacity:.25;transform:translateY(8px) scale(.8)}70%{opacity:1;transform:translateY(-2px) scale(1.06)}100%{opacity:1;transform:none}}" +
    ".pop{animation:pop .55s ease-out both;transform-box:fill-box;transform-origin:50% 50%}";
  return document(width, height, `${group.title}: ${group.items.map((i) => i.label).join(", ")}`, body, css);
}

// ---------------------------------------------------------------- stats ---

async function loadStats() {
  const file = option("--data");
  if (file) return JSON.parse(await readFile(file, "utf8"));

  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Set GITHUB_TOKEN or pass --data <file>.");
  const login = process.env.GITHUB_USERNAME || "mateusprogrid";
  const graphql = async (query) => {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": `${login}-profile` },
      body: JSON.stringify({ query, variables: { login } }),
    });
    if (!response.ok) throw new Error(`GitHub GraphQL request failed with HTTP ${response.status}.`);
    const json = await response.json();
    if (json.errors) throw new Error(json.errors.map((e) => e.message).join("; "));
    return json.data.user;
  };

  const user = await graphql(`query($login:String!){user(login:$login){
    createdAt
    pullRequests{totalCount}
    issues{totalCount}
    repositories(privacy:PUBLIC,ownerAffiliations:OWNER,isFork:false,first:100){totalCount nodes{stargazerCount}}
    contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`);

  // Commit totals come one year at a time.
  const nowIso = new Date().toISOString();
  const years = [];
  for (let y = new Date(user.createdAt).getUTCFullYear(); y <= new Date().getUTCFullYear(); y += 1) years.push(y);
  const yearly = await graphql(`query($login:String!){user(login:$login){${years
    .map((y) => {
      const to = `${y}-12-31T23:59:59Z` < nowIso ? `${y}-12-31T23:59:59Z` : nowIso;
      return `y${y}:contributionsCollection(from:"${y}-01-01T00:00:00Z",to:"${to}"){totalCommitContributions}`;
    })
    .join(" ")}}}`);

  return {
    createdAt: user.createdAt,
    publicRepos: user.repositories.totalCount,
    stars: user.repositories.nodes.reduce((sum, repo) => sum + repo.stargazerCount, 0),
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    totalCommits: years.reduce((sum, y) => sum + yearly[`y${y}`].totalCommitContributions, 0),
    calendar: user.contributionsCollection.contributionCalendar.weeks
      .flatMap((week) => week.contributionDays)
      .map((day) => [day.date, day.contributionCount]),
  };
}

// Text that counts up from 0 to the final value once, then stays.
function countUp(x, y, value, cls, size, fill, anchor = "start", { steps = 12, step = 0.09, delay = 0.2 } = {}) {
  let out = "";
  for (let k = 0; k < steps; k += 1) {
    const shown = Math.round(value * (1 - (1 - k / steps) ** 3));
    out += text(x, y, String(shown), cls, size, fill, anchor, ` opacity="0" style="animation:cf ${step}s step-end ${(delay + k * step).toFixed(2)}s 1 forwards"`);
  }
  out += text(x, y, String(value), cls, size, fill, anchor, ` style="animation:cl .01s step-end ${(delay + steps * step).toFixed(2)}s 1 both"`);
  return out;
}

const countCss = "@keyframes cf{from{opacity:1}to{opacity:0}}@keyframes cl{from{opacity:0}to{opacity:1}}";

async function activityCard(stats) {
  const width = 410;
  const height = 250;
  const days = stats.calendar.slice().sort((a, b) => a[0].localeCompare(b[0]));
  const total = days.reduce((sum, [, n]) => sum + n, 0);
  const active = days.filter(([, n]) => n > 0).length;
  let streak = 0;
  let best = 0;
  days.forEach(([, n]) => {
    streak = n > 0 ? streak + 1 : 0;
    best = Math.max(best, streak);
  });

  const last = new Date(`${days[days.length - 1][0]}T00:00:00Z`);
  const months = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    months.push({ key, label: "JFMAMJJASOND"[d.getUTCMonth()], value: 0 });
  }
  days.forEach(([date, n]) => {
    const month = months.find((m) => m.key === date.slice(0, 7));
    if (month) month.value += n;
  });
  const max = Math.max(1, ...months.map((m) => m.value));

  let body = pixelBox(0, 0, width, height, C.panel, { border: C.line, bw: 3, p: 6 });
  body += rect(16, 18, 10, 10, C.gold) + text(34, 28, "ACTIVITY", "ps", 11, C.gold);
  body += text(width - 16, 28, "LAST 12 MONTHS", "ps", 8, C.muted, "end");
  body += rect(16, 40, width - 32, 2, C.line);

  body += countUp(18, 90, total, "ps", 30, C.white);
  body += text(18, 112, "contributions", "m6", 13, C.muted);
  const metric = (x, value, label) =>
    countUp(x, 82, value, "ps", 14, C.cyan, "start", { steps: Math.min(8, Math.max(value, 1)) }) + text(x, 102, label, "m6", 11.5, C.muted);
  body += metric(176, active, "active days");
  body += metric(266, best, "longest streak");
  body += metric(356, stats.publicRepos, "repos");

  const barW = 22;
  const gap = (width - 40 - 12 * barW) / 11;
  months.forEach((m, i) => {
    const x = Math.round(20 + i * (barW + gap));
    const full = 74;
    const hgt = m.value === 0 ? 4 : Math.max(8, Math.round((m.value / max) * full / 4) * 4);
    const y = 206 - hgt;
    body += rect(x, 132, barW, full, "#1b2c48");
    body += `<g class="grow" style="animation-delay:${(0.25 + i * 0.06).toFixed(2)}s">${rect(x, y, barW, hgt, m.value === 0 ? "#2b4366" : i === 11 ? C.gold : C.cyan)}</g>`;
    body += text(x + barW / 2, 228, m.label, "ps", 8, C.muted, "middle");
  });
  body += rect(Math.round(20 + 11 * (barW + gap)) + barW / 2 - 3, 124, 6, 4, C.gold, ' class="blink"');
  const css =
    countCss +
    "@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}" +
    ".grow{animation:grow .6s cubic-bezier(.2,.9,.3,1.2) both;transform-box:fill-box;transform-origin:50% 100%}" +
    "@keyframes blink{50%{opacity:0}}.blink{animation:blink 1.05s steps(1,end) infinite}";
  return document(width, height, `${total} contributions in the last 12 months`, body, css);
}

const STAT_ICONS = {
  commit: { rows: ["........", "........", "..CCCC..", "CCC..CCC", "CCC..CCC", "..CCCC..", "........", "........"], palette: { C: C.cyan } },
  pr: { rows: [".....L..", "LLLLLLL.", ".....L..", "........", "..L.....", ".LLLLLLL", "..L.....", "........"], palette: { L: C.mint } },
  issue: { rows: ["..GGGG..", ".G....G.", "G......G", "G..GG..G", "G..GG..G", "G......G", ".G....G.", "..GGGG.."], palette: { G: C.lilac } },
  star: { rows: ["...YY...", "...YY...", "YYYYYYYY", ".YYYYYY.", "..YYYY..", ".YYYYYY.", ".YY..YY.", "YY....YY"], palette: { Y: C.gold } },
  flame: { rows: ["...O....", "...OO...", "..OOO.O.", ".OOYOOO.", ".OYYYOO.", "OOYYYYOO", "OOYYYYOO", ".OOOOOO."], palette: { O: C.orange, Y: C.gold } },
  calendar: { rows: [".P..P...", "PPPPPPPP", "P......P", "P.P.P..P", "P......P", "P.P.P..P", "PPPPPPPP", "........"], palette: { P: C.pink } },
};

function currentStreak(days) {
  let i = days.length - 1;
  if (i >= 0 && days[i][1] === 0) i -= 1;
  let streak = 0;
  while (i >= 0 && days[i][1] > 0) {
    streak += 1;
    i -= 1;
  }
  return streak;
}

async function statsCard(stats) {
  const width = 410;
  const height = 250;
  const days = stats.calendar.slice().sort((a, b) => a[0].localeCompare(b[0]));
  const created = new Date(stats.createdAt);
  const since = `${MONTHS[created.getUTCMonth()]} ${created.getUTCFullYear()}`;
  const cells = [
    { icon: "commit", value: stats.totalCommits, label: "total commits" },
    { icon: "pr", value: stats.pullRequests, label: "pull requests" },
    { icon: "issue", value: stats.issues, label: "issues opened" },
    { icon: "star", value: stats.stars, label: "stars earned" },
    { icon: "flame", value: currentStreak(days), label: "current streak (days)" },
    { icon: "calendar", text: since, label: "on GitHub since" },
  ];
  let body = pixelBox(0, 0, width, height, C.panel, { border: C.line, bw: 3, p: 6 });
  body += rect(16, 18, 10, 10, C.cyan) + text(34, 28, "GITHUB STATS", "ps", 11, C.cyan);
  body += text(width - 16, 28, "UPDATES EVERY 6H", "ps", 8, C.muted, "end");
  body += rect(width - 30 - measure("UPDATES EVERY 6H", "ps", 8), 21, 6, 6, C.mint, ' class="live"');
  body += rect(16, 40, width - 32, 2, C.line);
  const cellW = 181;
  cells.forEach((cell, i) => {
    const x = 16 + (i % 2) * (cellW + 16);
    const y = 54 + Math.floor(i / 2) * 64;
    body += pixelBox(x, y, cellW, 56, C.slot, { border: "#25395a", bw: 2, p: 3 });
    const art = STAT_ICONS[cell.icon];
    body += sprite(x + 12, y + 16, 3, art.rows, art.palette);
    if (cell.text) body += text(x + 48, y + 28, cell.text, "ps", 12, C.white);
    else body += countUp(x + 48, y + 29, cell.value, "ps", 15, C.white, "start", { steps: Math.min(10, Math.max(cell.value, 1)), delay: 0.2 + i * 0.05 });
    body += text(x + 48, y + 46, cell.label, "m6", 11, C.muted);
  });
  const title = `GitHub stats: ${cells.map((c) => `${c.text ?? c.value} ${c.label}`).join(", ")}`;
  return document(width, height, title, body, countCss + "@keyframes live{0%,60%{opacity:1}61%,100%{opacity:.2}}.live{animation:live 1.4s steps(1,end) infinite}");
}

// --------------------------------------------------------------- arcade ---

async function loadLeaderboard() {
  const cache = join(dataDir, "leaderboard.json");
  const saved = existsSync(cache) ? JSON.parse(await readFile(cache, "utf8")) : { season: "season-1", entries: [] };
  if (offline || option("--data")) return saved;
  try {
    const response = await fetch(content.arcade.leaderboardUrl, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = await response.json();
    if (!Array.isArray(json.entries)) throw new Error("unexpected response");
    const board = {
      season: typeof json.season === "string" ? json.season : saved.season,
      entries: json.entries.map(normalizeEntry).filter(Boolean).slice(0, 5),
    };
    await mkdir(dataDir, { recursive: true });
    await writeFile(cache, `${JSON.stringify(board, null, 2)}\n`);
    return board;
  } catch (error) {
    console.warn(`Leaderboard not updated (${error.message}); using the saved copy.`);
    return saved;
  }
}

function normalizeEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const rawName = ["nickname", "name", "player", "displayName", "handle"].map((k) => entry[k]).find((v) => typeof v === "string");
  const rawScore = ["score", "bestScore", "best", "points", "value"].map((k) => entry[k]).find((v) => Number.isFinite(Number(v)));
  if (rawName === undefined || rawScore === undefined) return null;
  const name = rawName.replace(/[\u0000-\u001f\u007f-\u009f<>]/g, "").trim().slice(0, 20);
  const score = Math.max(0, Math.min(9999999, Math.floor(Number(rawScore))));
  return name ? { name, score } : null;
}

const COIN = ["...O...", "..OYO..", ".OYWYO.", "OYYWYYO", ".OYYYO.", "..OYO..", "...O..."];
const COIN_COLORS = { O: "#b9781a", Y: "#ffd166", W: "#fff6c9" };
const BUG = [
  "...A....A...",
  "....A..A....",
  "...RRRRRR...",
  "..RRWRRWRR..",
  ".LRRKRRKRRL.",
  "..RRRRRRRR..",
  ".LRRKRRKRRL.",
  "..LRRRRRRL..",
  ".L..L..L..L.",
];
const BUG_COLORS = { A: "#2a0d12", R: "#e5484d", W: "#ffffff", K: "#7a1622", L: "#2a0d12" };
const PINE = ["...G...", "..GGG..", ".GGGGG.", "..GGG..", ".GGGGG.", "GGGGGGG", "...T...", "...T..."];

// The game screen: parallax meadow, Byte running, bugs to jump and coins to collect.
function gameScene(sw, sh, prefix) {
  const v = 160;
  const L = 1600;
  const T = L / v;
  const Gy = sh - 46;
  const s = 3;
  const Rx = sw < 600 ? 84 : 104;
  const cx = Rx + 24;
  const J = 0.72;
  const jumpH = 70;
  let css = "";
  let defs = `<linearGradient id="${prefix}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f97e0"/><stop offset=".7" stop-color="#8fcdf7"/><stop offset="1" stop-color="#c9ecff"/></linearGradient>`;
  let out = rect(0, 0, sw, sh, `url(#${prefix}sky)`);

  const layer = (name, period, seconds, inner) => {
    defs += `<g id="${prefix}${name}">${inner}</g>`;
    css += `@keyframes ${prefix}${name}{from{transform:translateX(0)}to{transform:translateX(-${period}px)}}.${prefix}${name}{animation:${prefix}${name} ${fixed(seconds)}s linear infinite}`;
    let copies = "";
    for (let k = 0; k * period < sw + period; k += 1) copies += `<use href="#${prefix}${name}" x="${k * period}"/>`;
    return `<g class="${prefix}${name}">${copies}</g>`;
  };

  // clouds
  const random = seeded(sw);
  let clouds = "";
  for (let i = 0; i < 3; i += 1) {
    clouds += sprite(Math.round(i * (sw / 3) + random() * 60), 22 + Math.round(random() * 46), 4 + (i % 2), cloudRows, { X: "#ffffff" });
  }
  out += `<g opacity=".92">${layer("cl", sw, sw / 9, clouds)}</g>`;

  // mountains
  const mountain = (mx, base, height, half, fill, snow) => {
    let m = "";
    for (let row = 0; row < height; row += 6) {
      const hw = Math.round((half * (row + 6)) / height / 2) * 2;
      m += rect(mx - hw, base - height + row, hw * 2, 6, row < 14 ? snow : fill);
    }
    return m;
  };
  const horizon = Gy - 38;
  out += layer(
    "mt",
    320,
    320 / 12,
    mountain(80, horizon, 78, 96, "#7fa6d4", "#eef6ff") + mountain(236, horizon, 58, 74, "#93b8e2", "#f4f9ff") + rect(0, horizon, 320, 40, "#93b8e2"),
  );

  // hills with pines
  let hillSvg = "";
  for (let x = 0; x < 256; x += 8) {
    const wave = Math.sin((2 * Math.PI * x) / 256) * 10 + Math.sin((4 * Math.PI * x) / 256 + 1) * 4;
    const top = Math.round((Gy - 24 - wave) / 4) * 4;
    hillSvg += rect(x, top, 8, Gy - top + 2, "#5aa84a");
  }
  for (let x = 0; x < 256; x += 8) {
    const wave = Math.sin((2 * Math.PI * x) / 256 + 2.4) * 5;
    const top = Math.round((Gy - 8 - wave) / 4) * 4;
    hillSvg += rect(x, top, 8, Gy - top + 2, "#3f8a3c");
  }
  hillSvg += sprite(36, Gy - 46, 3, PINE, { G: "#2c6b36", T: "#5b3b24" }) + sprite(170, Gy - 40, 2, PINE, { G: "#2c6b36", T: "#5b3b24" });
  out += layer("hl", 256, 256 / 40, hillSvg);

  // ground
  out += rect(0, Gy, sw, sh - Gy, "#3e5a40") + rect(0, Gy, sw, 6, "#8bd450") + rect(0, Gy + 6, sw, 4, "#5fae3c");
  const tile =
    rect(6, Gy + 18, 20, 8, "#4c6c4d") + rect(38, Gy + 30, 18, 8, "#4c6c4d") + rect(26, Gy + 38, 8, 4, "#34503a") +
    rect(16, Gy - 4, 4, 4, "#8bd450") + rect(48, Gy - 6, 4, 6, "#8bd450") + rect(0, Gy + 10, 32, 2, "#4f8f3a");
  out += layer("gd", 64, 64 / v, tile);

  // track: bugs and coins, two copies so the loop is seamless
  const bugs = [600, 1010, 1430];
  const coins = [];
  const arc = (center) => {
    const side = Math.round(jumpH * (1 - ((2 * (28 / v)) / J) ** 2));
    coins.push([center - 28, Gy - 32 - side], [center, Gy - 32 - jumpH], [center + 28, Gy - 32 - side]);
  };
  arc(bugs[0]);
  arc(bugs[2]);
  [770, 800, 830, 1180, 1210, 1240].forEach((x) => coins.push([x, Gy - 30]));
  coins.sort((a, b) => a[0] - b[0]);
  const collect = coins.map(([x]) => (x - cx) / v);

  css +=
    `@keyframes ${prefix}spin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.25)}}` +
    `.${prefix}spin{animation:${prefix}spin .9s steps(4,end) infinite;transform-box:fill-box;transform-origin:50% 50%}`;
  const coinSvg = (x, y) => `<g class="${prefix}spin">${sprite(Math.round(x - 10), Math.round(y - 10), 3, COIN, COIN_COLORS)}</g>`;
  let track = "";
  let ahead = "";
  bugs.forEach((x) => {
    const bug = sprite(x - 18, Gy - 27, s, BUG, BUG_COLORS);
    track += bug;
    ahead += bug;
  });
  coins.forEach(([x, y], i) => {
    css += `@keyframes ${prefix}c${i}{0%{opacity:1}${pct(collect[i], T)}{opacity:0}100%{opacity:0}}.${prefix}c${i}{animation:${prefix}c${i} ${T}s step-end infinite}`;
    track += `<g class="${prefix}c${i}">${coinSvg(x, y)}</g>`;
    ahead += coinSvg(x, y);
  });
  css += `@keyframes ${prefix}tr{from{transform:translateX(0)}to{transform:translateX(-${L}px)}}.${prefix}tr{animation:${prefix}tr ${T}s linear infinite}`;
  out += `<g class="${prefix}tr">${track}<g transform="translate(${L} 0)">${ahead}</g></g>`;

  // runner with jumps timed to the bugs
  const frames = ["0%{transform:translateY(0)}"];
  bugs.forEach((x) => {
    const mid = (x - cx) / v;
    frames.push(
      `${pct(mid - J / 2, T)}{transform:translateY(0);animation-timing-function:cubic-bezier(.25,.8,.45,1)}`,
      `${pct(mid, T)}{transform:translateY(-${jumpH}px);animation-timing-function:cubic-bezier(.55,0,.75,.2)}`,
      `${pct(mid + J / 2, T)}{transform:translateY(0)}`,
    );
  });
  frames.push("100%{transform:translateY(0)}");
  css += `@keyframes ${prefix}jp{${frames.join("")}}.${prefix}jp{animation:${prefix}jp ${T}s linear infinite}`;
  const runner = byte(Rx, Gy - 21 * s + 1, s, "run");
  css += runner.css;
  out += rect(Rx + 10, Gy - 2, 28, 4, "#2f5a32", ' opacity=".6"');
  out += `<g class="${prefix}jp">${runner.svg}</g>`;

  // "+10" pop-ups
  coins.forEach(([, y], i) => {
    const t = collect[i];
    css +=
      `@keyframes ${prefix}p${i}{0%,${pct(t, T)}{opacity:0;transform:translateY(0)}${pct(t + 0.02, T)}{opacity:1;transform:translateY(0)}` +
      `${pct(t + 0.55, T)}{opacity:0;transform:translateY(-18px)}100%{opacity:0;transform:translateY(-18px)}}` +
      `.${prefix}p${i}{animation:${prefix}p${i} ${T}s linear infinite}`;
    out += `<g class="${prefix}p${i}" opacity="0">${shadowText(cx + 14, Math.round(y - 14), "+10", "ps", 9, C.gold, "#1a2338", "start", 2)}</g>`;
  });

  // HUD like the real game
  out += pixelBox(10, 10, 186, 70, "#0d2333", { border: "#3a6e7a", bw: 2, p: 4 });
  out += text(22, 28, "BYTE RUN · MEADOW", "ps", 7, "#9de8d0");
  coins.concat([[0, 0]]).forEach((_, k) => {
    const from = k === 0 ? 0 : collect[k - 1];
    const to = k < coins.length ? collect[k] : T;
    const frame =
      k === 0
        ? `0%{opacity:1}${pct(to, T)}{opacity:0}100%{opacity:0}`
        : k === coins.length
          ? `0%{opacity:0}${pct(from, T)}{opacity:1}100%{opacity:1}`
          : `0%{opacity:0}${pct(from, T)}{opacity:1}${pct(to, T)}{opacity:0}100%{opacity:0}`;
    css += `@keyframes ${prefix}s${k}{${frame}}.${prefix}s${k}{animation:${prefix}s${k} ${T}s step-end infinite}`;
    out += `<g class="${prefix}s${k}"${k === 0 ? "" : ' opacity="0"'}>${text(22, 54, String(k * 10).padStart(6, "0"), "ps", 16, C.gold)}</g>`;
  });
  out += text(22, 71, "LV 1", "ps", 7, C.cream) + rect(60, 64, 124, 7, "#16394a");
  css += `@keyframes ${prefix}xp{from{transform:scaleX(0)}to{transform:scaleX(1)}}.${prefix}xp{animation:${prefix}xp ${T}s linear infinite;transform-box:fill-box;transform-origin:0 50%}`;
  out += `<g class="${prefix}xp">${rect(61, 65, 122, 5, "#7dffa8")}</g>`;

  // attract mode text
  out += pixelBox(sw - 70, 12, 58, 22, "#0d2333", { border: "#3a6e7a", bw: 2, p: 3 });
  out += text(sw - 41, 27, "DEMO", "ps", 8, C.cream, "middle");
  const start = "PRESS START";
  const startX = sw / 2 + (sw < 600 ? 50 : 40);
  out += `<g class="blink">`;
  out += arrowRight(Math.round(startX - measure(start, "ps", 14) / 2 - 22), 98, 3, C.gold);
  out += shadowText(startX, 112, start, "ps", 14, "#ffffff", "#1a2338", "middle");
  out += "</g>";

  return { svg: `<defs>${defs}</defs>${out}`, css };
}

function leaderboardPanel(px, py, pw, ph, board, big) {
  const z = big
    ? { head: 14, headY: 36, rule: 52, season: 10, rowY: 92, step: 36, rank: 12, name: 19, nameX: 86, btnH: 56, btnLabel: 15 }
    : { head: 11, headY: 28, rule: 40, season: 7, rowY: 66, step: 26, rank: 9, name: 13, nameX: 66, btnH: 46, btnLabel: 11 };
  let out = pixelBox(px, py, pw, ph, C.panel, { border: C.line, bw: 3, p: 6 });
  out += rect(px + 16, py + z.headY - z.head + 1, z.head - 2, z.head - 2, C.gold) + text(px + 22 + z.head, py + z.headY, "TOP 5 GLOBAL", "ps", z.head, C.gold);
  const season = board.season.replace(/^season-?/i, "SEASON ").toUpperCase();
  out += text(px + pw - 16, py + z.headY, season, "ps", z.season, C.muted, "end");
  out += rect(px + 16, py + z.rule, pw - 32, 2, C.line);
  const ranks = ["1ST", "2ND", "3RD", "4TH", "5TH"];
  const colors = [C.gold, "#d7e1ef", "#e8a56b", C.muted, C.muted];
  const scoreX = px + pw - 18;
  for (let i = 0; i < 5; i += 1) {
    const y = py + z.rowY + i * z.step;
    const entry = board.entries[i];
    out += text(px + 18, y, ranks[i], "ps", z.rank, colors[i]);
    if (entry) {
      out += text(px + z.nameX, y, fit(entry.name, "m8", z.name, pw - z.nameX - z.rank * 6 - 40), "m8", z.name, C.text);
      out += text(scoreX, y, String(entry.score).padStart(6, "0"), "ps", z.rank, colors[i], "end");
    } else if (i === board.entries.length) {
      out += `<g class="blink">${text(px + z.nameX, y, "YOU?", "m8", z.name, C.gold)}</g>`;
      out += text(scoreX, y, "------", "ps", z.rank, C.dim, "end");
    } else {
      out += text(px + z.nameX, y, "---", "m8", z.name, C.dim);
      out += text(scoreX, y, "------", "ps", z.rank, C.dim, "end");
    }
  }
  const bx = px + 18;
  const bw = pw - 36;
  const by = py + ph - z.btnH - 14;
  out += pixelBox(bx, by, bw, z.btnH, C.gold, { border: "#7a4a0c", bw: 3, p: 4, shadow: C.goldDark });
  out += rect(bx + 7, by + 6, bw - 14, 3, "#fff3c4", ' opacity=".7"');
  const glint = shine("pshine", bx + 3, by + 3, bw - 6, z.btnH - 10, { delay: 0.6, period: 4.2 });
  out += glint.svg;
  const label = board.entries.length ? "BEAT THE TOP 5" : "BE THE FIRST";
  const s = big ? 4 : 3;
  const lw = measure(label, "ps", z.btnLabel) + 6 * s;
  const lx = Math.round(bx + bw / 2 - lw / 2);
  const mid = by + (z.btnH - 4) / 2;
  out += `<g class="nudge">${arrowRight(lx, Math.round(mid - 2.5 * s), s, C.ink)}</g>`;
  out += text(lx + 6 * s, Math.round(mid + z.btnLabel / 2), label, "ps", z.btnLabel, C.ink);
  return { svg: out, css: glint.css };
}

async function arcade({ mobile, board }) {
  const W = mobile ? 600 : 1000;
  const marqueeH = mobile ? 78 : 60;
  const scr = mobile ? { x: 20, y: marqueeH + 16, w: 560, h: 252 } : { x: 20, y: 72, w: 640, h: 252 };
  const pnl = mobile ? { x: 20, y: scr.y + scr.h + 18, w: 560, h: 330 } : { x: 678, y: 72, w: 302, h: 252 };
  const H = Math.max(scr.y + scr.h, pnl.y + pnl.h) + 18;
  const cfg = content.arcade;

  let css =
    twinkleCss +
    "@keyframes nudge{0%,49.9%{transform:translateX(0)}50%,100%{transform:translateX(3px)}}.nudge{animation:nudge .6s infinite}" +
    "@keyframes bulb{0%,49.9%{fill:#ffd166}50%,100%{fill:#6b4a12}}.ba{animation:bulb .8s infinite}.bb{animation:bulb .8s .4s infinite}";
  let body = pixelBox(0, 0, W, H, "#1d1546", { border: "#070b16", bw: 4, p: 10 });
  body += rect(12, 12, W - 24, 2, "#3a2d7a");

  // marquee with chasing bulbs
  body += pixelBox(10, 10, W - 20, marqueeH - 4, "#0b1730", { border: C.gold, bw: 3, p: 6 });
  for (let x = 24, i = 0; x < W - 24; x += 22, i += 1) {
    body += rect(x, 15, 4, 4, C.gold, ` class="${i % 2 ? "bb" : "ba"}"`);
    body += rect(x, marqueeH - 1, 4, 4, C.gold, ` class="${i % 2 ? "ba" : "bb"}"`);
  }
  if (mobile) {
    body += byteHead(32, 24, 3);
    body += shadowText(W / 2 + 24, 54, "BYTE RUN", "ps", 28, C.gold, "#5a2d0c", "middle");
  } else {
    body += byteHead(30, 24, 2);
    body += shadowText(74, 44, "BYTE RUN", "ps", 22, C.gold, "#5a2d0c");
    body += text(W - 30, 40, cfg.subtitle, "ps", 9, C.cream, "end");
  }

  // screen
  body += pixelBox(scr.x - 8, scr.y - 8, scr.w + 16, scr.h + 16, "#070b16", { p: 8 });
  const scene = gameScene(scr.w, scr.h, "g");
  css += scene.css;
  body += `<clipPath id="screen"><rect x="0" y="0" width="${scr.w}" height="${scr.h}"/></clipPath>`;
  body += `<g transform="translate(${scr.x} ${scr.y})"><g clip-path="url(#screen)">${scene.svg}`;
  // scanlines
  for (let y = 0; y < scr.h; y += 4) body += rect(0, y, scr.w, 1, "#000000", ' opacity=".07"');
  body += "</g></g>";

  const panel = leaderboardPanel(pnl.x, pnl.y, pnl.w, pnl.h, board, mobile);
  body += panel.svg;
  css += panel.css;

  const title = `Byte Run, a runner game I built for my portfolio. Press start to play in the browser. ${
    board.entries.length ? `Top score: ${board.entries[0].score} by ${board.entries[0].name}.` : "No scores yet this season."
  }`;
  return document(W, H, title, body, css);
}

// ------------------------------------------------------------ guestbook ---

function identicon(seed, x, y, cell) {
  const h = hash(seed.toLowerCase());
  const colors = [C.gold, C.cyan, C.mint, C.lilac, C.orange, C.pink];
  const color = colors[h % colors.length];
  let bits = (h >>> 3) & 0x7fff;
  if (!bits) bits = 0b010010010010010;
  let out = rect(x, y, cell * 5, cell * 5, "#0b1426");
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      if ((bits >> (r * 3 + c)) & 1) {
        out += rect(x + c * cell, y + r * cell, cell, cell, color);
        if (c < 2) out += rect(x + (4 - c) * cell, y + r * cell, cell, cell, color);
      }
    }
  }
  return out;
}

const shortDate = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(8, 10)}`;

async function loadGuestbook() {
  const file = join(dataDir, "guestbook.json");
  if (!existsSync(file)) return { total: 0, entries: [] };
  return JSON.parse(await readFile(file, "utf8"));
}

function playerCard(x, y, w, h, entry, number, highlight, big) {
  const z = big
    ? { av: 60, login: 19, meta: 10, call: 12, hint: 16, empty: 11, q: 26 }
    : { av: 40, login: 12.5, meta: 7, call: 8, hint: 11.5, empty: 8, q: 18 };
  let out = pixelBox(x, y, w, h, entry ? C.slot : "#111d31", { border: highlight ? C.gold : "#25395a", bw: 2, p: 3 });
  const av = z.av;
  const ax = x + 12;
  const ay = Math.round(y + (h - av) / 2);
  const tx = ax + av + 14;
  const line1 = Math.round(y + h / 2 - (big ? 4 : 3));
  const line2 = Math.round(y + h / 2 + (big ? 22 : 17));
  if (entry) {
    out += identicon(entry.login, ax, ay, av / 5);
    out += text(tx, line1, fit(`@${entry.login}`, "m8", z.login, x + w - tx - 10), "m8", z.login, C.text);
    out += text(tx, line2, `#${String(number).padStart(3, "0")} · ${shortDate(entry.date)}`, "ps", z.meta, C.muted);
  } else if (highlight) {
    out += rect(ax, ay, av, av, "#0b1426") + `<g class="blink">${text(ax + av / 2, ay + av / 2 + z.q / 2, "?", "ps", z.q, C.gold, "middle")}</g>`;
    out += text(tx, line1, number === 1 ? "BE PLAYER 1" : "YOUR TURN", "ps", z.call, C.gold);
    out += text(tx, line2, "Your name here", "m6", z.hint, C.muted);
  } else {
    out += rect(ax, ay, av, av, "#0b1426") + text(ax + av / 2, ay + av / 2 + z.q / 3, "?", "ps", Math.round(z.q * 0.7), C.dim, "middle");
    out += text(tx, Math.round(y + h / 2 + z.empty / 2), "EMPTY", "ps", z.empty, C.dim);
  }
  return out;
}

async function guestbook({ mobile, book }) {
  const W = mobile ? 600 : 1000;
  const cols = mobile ? 2 : 3;
  const rows = mobile ? 3 : 2;
  const cardW = mobile ? 274 : 202;
  const cardH = mobile ? 100 : 76;
  const gap = mobile ? 12 : 8;
  const gridX = mobile ? 20 : 348;
  const gridY = mobile ? 300 : 58;
  const H = mobile ? gridY + rows * cardH + (rows - 1) * gap + 22 : 240;
  const z = mobile
    ? { head: 14, headY: 36, rule: 52, count: 11, title: 30, titleY: 104, line: 20, lineY: 142, lineStep: 28, btnY: 222, btnH: 56, label: 14 }
    : { head: 11, headY: 28, rule: 40, count: 8, title: 21, titleY: 84, line: 13.5, lineY: 112, lineStep: 21, btnY: 170, btnH: 46, label: 10 };

  let body = pixelBox(0, 0, W, H, C.panel, { border: C.line, bw: 3, p: 6 });
  body += rect(16, z.headY - z.head + 1, z.head - 2, z.head - 2, C.cyan) + text(22 + z.head, z.headY, "PLAYER BOARD", "ps", z.head, C.cyan);
  body += text(W - 16, z.headY, `SIGNATURES: ${String(book.total).padStart(3, "0")}`, "ps", z.count, C.muted, "end");
  body += rect(16, z.rule, W - 32, 2, C.line);

  const tx = 22;
  body += text(tx, z.titleY, content.guestbook.heading, "m8", z.title, C.cream);
  content.guestbook.lines.forEach((line, i) => {
    body += text(tx, z.lineY + i * z.lineStep, line, "m6", z.line, C.muted);
  });
  const bx = tx;
  const bw = mobile ? W - 44 : 300;
  const by = z.btnY;
  body += pixelBox(bx, by, bw, z.btnH, C.gold, { border: "#7a4a0c", bw: 3, p: 4, shadow: C.goldDark });
  body += rect(bx + 7, by + 6, bw - 14, 3, "#fff3c4", ' opacity=".7"');
  const glint = shine("gshine", bx + 3, by + 3, bw - 6, z.btnH - 10, { delay: 1.6, period: 5.5 });
  body += glint.svg;
  const label = "SIGN THE GUESTBOOK";
  const s = mobile ? 4 : 3;
  const lw = measure(label, "ps", z.label) + 6 * s;
  const lx = Math.round(bx + bw / 2 - lw / 2);
  const mid = by + (z.btnH - 4) / 2;
  body += `<g class="nudge">${arrowRight(lx, Math.round(mid - 2.5 * s), s, C.ink)}</g>`;
  body += text(lx + 6 * s, Math.round(mid + z.label / 2), label, "ps", z.label, C.ink);

  for (let i = 0; i < cols * rows; i += 1) {
    const x = gridX + (i % cols) * (cardW + gap);
    const y = gridY + Math.floor(i / cols) * (cardH + gap);
    const entry = book.entries[i];
    body += playerCard(x, y, cardW, cardH, entry, entry ? book.total - i : book.total + 1, !entry && i === book.entries.length, mobile);
  }

  const css =
    twinkleCss +
    glint.css +
    "@keyframes nudge{0%,49.9%{transform:translateX(0)}50%,100%{transform:translateX(3px)}}.nudge{animation:nudge .6s infinite}";
  const names = book.entries.slice(0, cols * rows).map((e) => `@${e.login}`).join(", ");
  const title = `Guestbook with ${book.total} signatures${names ? `. Latest: ${names}` : ""}. Click to sign.`;
  return document(W, H, title, body, css);
}

// --------------------------------------------------------------- footer ---

async function footer({ mobile }) {
  const width = mobile ? 600 : 1000;
  const height = mobile ? 230 : 150;
  const titleSize = mobile ? 22 : 16;
  const ctaSize = mobile ? 22 : 15;
  const titleY = mobile ? 78 : 50;
  const ctaY = mobile ? 122 : 80;
  let body = `<defs><linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b2247"/><stop offset="1" stop-color="#16467e"/></linearGradient></defs>`;
  body += rect(0, 0, width, height, "url(#night)");
  body += stars(width, height * 0.6, mobile ? 24 : 34, 11, [[mobile ? 40 : 280, 10, mobile ? 520 : 440, ctaY + 10]]);
  body += hills(width, height, height - 22, [
    { fill: "#1b5594", amplitude: 10, phase: 10, offset: 18, step: 8 },
    { fill: "#0e2b55", amplitude: 8, phase: 120, offset: 2, step: 8 },
  ]);
  body += text(width / 2, titleY, content.footer.title, "ps", titleSize, C.white, "middle");
  const ctaWidth = measure(content.footer.cta, "m8", ctaSize);
  const ctaX = width / 2 - 8;
  body += text(ctaX, ctaY, content.footer.cta, "m8", ctaSize, C.gold, "middle");
  body += `<g class="nudge">${arrowRight(ctaX + ctaWidth / 2 + 10, ctaY - ctaSize * 0.66, mobile ? 3 : 2, C.gold)}</g>`;
  const s = mobile ? 4 : 3;
  const mascot = byte(mobile ? 40 : 70, height - 8 - 21 * s, s, "idle");
  body += mascot.svg;
  const css =
    twinkleCss +
    mascot.css +
    "@keyframes nudge{0%,49.9%{transform:translateX(0)}50%,100%{transform:translateX(3px)}}.nudge{animation:nudge .7s infinite}";
  return document(width, height, `${content.footer.title} ${content.footer.cta}`, body, css);
}

// ----------------------------------------------------------------- main ---

const files = {};
if (wants("header")) {
  files["header.svg"] = await header({ mobile: false });
  files["header-mobile.svg"] = await header({ mobile: true });
}
if (wants("buttons")) {
  for (const b of content.buttons) files[`button-${b.slug}.svg`] = (await button(b)).svg;
  for (const b of content.socials) files[`button-${b.slug}.svg`] = await iconButton(b);
  files["button-coffee.svg"] = await coffeeButton(content.coffee);
  files["button-top.svg"] = await smallTab({ label: "BACK TO TOP", up: true });
}
if (wants("menu")) for (const m of content.menu) files[`menu-${m.slug}.svg`] = await smallTab({ label: m.label });
if (wants("titles")) for (const t of content.titles) files[`title-${t.slug}.svg`] = await sectionTitle(t.label);
if (wants("dialog")) {
  files["dialog.svg"] = await dialogBanner({ mobile: false });
  files["dialog-mobile.svg"] = await dialogBanner({ mobile: true });
}
if (wants("room")) files["room.svg"] = await room();
if (wants("arcade")) {
  const board = await loadLeaderboard();
  files["arcade.svg"] = await arcade({ mobile: false, board });
  files["arcade-mobile.svg"] = await arcade({ mobile: true, board });
}
if (wants("stack")) for (const g of content.stack) files[`stack-${g.slug}.svg`] = await inventory(g);
if (wants("whoami")) {
  files["whoami.svg"] = await terminal({ mobile: false });
  files["whoami-mobile.svg"] = await terminal({ mobile: true });
}
if (wants("stats")) {
  const stats = await loadStats();
  files["activity.svg"] = await activityCard(stats);
  files["github-stats.svg"] = await statsCard(stats);
}
if (wants("guestbook")) {
  const book = await loadGuestbook();
  files["guestbook.svg"] = await guestbook({ mobile: false, book });
  files["guestbook-mobile.svg"] = await guestbook({ mobile: true, book });
}
if (wants("footer")) {
  files["footer.svg"] = await footer({ mobile: false });
  files["footer-mobile.svg"] = await footer({ mobile: true });
}

await mkdir(outDir, { recursive: true });
for (const [name, svg] of Object.entries(files)) await writeFile(join(outDir, name), svg);
console.log(`Wrote ${Object.keys(files).length} files to assets/ (font subsetting: ${hasFontTools ? "on" : "off"}).`);
