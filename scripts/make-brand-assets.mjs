#!/usr/bin/env node
/**
 * Generates the local visual assets that are not downloaded logos:
 *  - brand logo, favicons, app icons and Organization logo from my-logo.png
 *  - category icons (golf, tennis, other sports)
 *  - placeholder OG image (1200x600 JPEG) using the new brand logo
 *  - placeholder profile photo (800x800 WebP)
 *
 * Run: node scripts/make-brand-assets.mjs
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { loadSettings } from "./lib/settings.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = (p) => path.join(root, "public", p);
const settings = loadSettings();
await mkdir(pub("images"), { recursive: true });
await mkdir(pub("logos/leagues"), { recursive: true });

const RED = "#C8102E";
const RED_DARK = "#920B21";

// Existing profile photos and custom OG images are never overwritten by a
// routine logo/favicon refresh. Pass --force-og or --force-profile only when
// you explicitly want to regenerate those placeholders.
const forceOg = process.argv.includes("--force-og");
const forceProfile = process.argv.includes("--force-profile");

/* ---------- Brand logo + icons (source: my-logo.png) ---------- */
const logoSourcePath = path.join(root, "my-logo.png");
let logoSource;
try {
  logoSource = await readFile(logoSourcePath);
} catch {
  throw new Error("Missing logo source: my-logo.png (expected in the project root).");
}

// The white SE artwork sits inside generous padding in the 1254x1254 master.
// Favicons and small marks use a slightly tighter square crop of the same
// artwork (no redrawing) so the SE stays legible at 16-32 px.
const LOGO_CROP = { left: 63, top: 49, width: 1140, height: 1140 };

const compactPng = (size, sharpen = false) => {
  let pipeline = sharp(logoSource)
    .extract(LOGO_CROP)
    .resize(size, size, { kernel: "lanczos3", fit: "fill" });
  if (sharpen) pipeline = pipeline.sharpen({ sigma: 0.55 });
  return pipeline.png({ compressionLevel: 9 }).toBuffer();
};

/** Build a multi-resolution .ico containing PNG-compressed entries. */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  const directory = Buffer.alloc(16 * entries.length);
  let offset = header.length + directory.length;
  entries.forEach((entry, index) => {
    const base = index * 16;
    directory.writeUInt8(entry.size >= 256 ? 0 : entry.size, base);
    directory.writeUInt8(entry.size >= 256 ? 0 : entry.size, base + 1);
    directory.writeUInt8(0, base + 2);
    directory.writeUInt8(0, base + 3);
    directory.writeUInt16LE(1, base + 4);
    directory.writeUInt16LE(32, base + 6);
    directory.writeUInt32LE(entry.png.length, base + 8);
    directory.writeUInt32LE(offset, base + 12);
    offset += entry.png.length;
  });
  return Buffer.concat([header, directory, ...entries.map((entry) => entry.png)]);
}

// Full, uncropped 512 px logo for Organization JSON-LD / Open Graph identity.
await writeFile(
  pub("images/streameast-logo.png"),
  await sharp(logoSource).resize(512, 512, { kernel: "lanczos3", fit: "fill" }).png({ compressionLevel: 9 }).toBuffer()
);

// Header/footer mark (displayed around 38px; 128px source covers high-DPI screens).
await sharp(logoSource)
  .extract(LOGO_CROP)
  .resize(128, 128, { kernel: "lanczos3", fit: "fill" })
  .webp({ quality: 90, alphaQuality: 100 })
  .toFile(pub("images/streameast-mark.webp"));

// Favicons + app icons.
const icon16 = await compactPng(16, true);
const icon32 = await compactPng(32, true);
const icon48 = await compactPng(48, true);
const icon64 = await compactPng(64, true);
await writeFile(pub("favicon-16x16.png"), icon16);
await writeFile(pub("favicon-32x32.png"), icon32);
await writeFile(
  pub("favicon.ico"),
  buildIco([
    { size: 16, png: icon16 },
    { size: 32, png: icon32 },
    { size: 48, png: icon48 },
    { size: 64, png: icon64 }
  ])
);
await writeFile(pub("apple-touch-icon.png"), await compactPng(180));
await writeFile(pub("android-chrome-192x192.png"), await compactPng(192));
await writeFile(pub("android-chrome-512x512.png"), await compactPng(512));

// Golf: red flag, hole and a dimpled ball.
const golfSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <ellipse cx="100" cy="212" rx="62" ry="15" fill="#121417" opacity=".12"/>
  <rect x="118" y="28" width="9" height="184" rx="4.5" fill="#1c2430"/>
  <path d="M127 36h76l-20 27 20 27h-76z" fill="${RED}"/>
  <path d="M127 36h20v54h-20z" fill="${RED_DARK}" opacity=".45"/>
  <ellipse cx="86" cy="204" rx="38" ry="12" fill="#111820"/>
  <circle cx="170" cy="182" r="43" fill="#fff" stroke="#d7dbe0" stroke-width="5"/>
  <g fill="#c9ced5">
    <circle cx="155" cy="160" r="4"/><circle cx="175" cy="155" r="4"/><circle cx="189" cy="170" r="4"/>
    <circle cx="153" cy="180" r="4"/><circle cx="170" cy="176" r="4"/><circle cx="185" cy="193" r="4"/>
    <circle cx="161" cy="198" r="4"/><circle cx="179" cy="207" r="4"/><circle cx="194" cy="186" r="3.4"/>
  </g>
</svg>`;

// Tennis: racket, strings and ball.
const tennisSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <g transform="rotate(-32 128 128)">
    <rect x="116" y="160" width="24" height="82" rx="10" fill="#1c2430"/>
    <rect x="112" y="160" width="32" height="34" rx="9" fill="${RED}"/>
    <ellipse cx="128" cy="96" rx="68" ry="84" fill="#fff" stroke="${RED}" stroke-width="14"/>
    <ellipse cx="128" cy="96" rx="54" ry="69" fill="none" stroke="#e3e6ea" stroke-width="3"/>
    <g stroke="#cfd4da" stroke-width="3">
      <path d="M92 32v128M108 19v154M128 12v168M148 19v154M164 32v128"/>
      <path d="M75 60h106M66 82h124M65 104h126M72 126h112M86 146h84"/>
    </g>
  </g>
  <circle cx="196" cy="66" r="34" fill="#d7ef3a" stroke="#9fbc14" stroke-width="4"/>
  <path d="M172 46c18 8 20 36-2 48M218 42c-8 22-34 40-58 38" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
</svg>`;

// Other sports: four-panel multi-sport tile.
const otherSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect x="18" y="18" width="220" height="220" rx="52" fill="${RED}"/>
  <circle cx="88" cy="88" r="34" fill="#fff"/>
  <path d="M88 54c14 10 14 58 0 68M54 88c10-14 58-14 68 0" fill="none" stroke="${RED}" stroke-width="7"/>
  <rect x="138" y="54" width="68" height="68" rx="18" fill="#fff"/>
  <path d="M172 66c-14 12-14 36 0 44 14-8 14-32 0-44zM154 84h36M172 66v46" fill="none" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>
  <rect x="50" y="138" width="68" height="68" rx="18" fill="#fff"/>
  <path d="M84 150l24 26-24 26-24-26z" fill="none" stroke="${RED}" stroke-width="6" stroke-linejoin="round"/>
  <circle cx="84" cy="176" r="9" fill="${RED}"/>
  <circle cx="172" cy="172" r="34" fill="none" stroke="#fff" stroke-width="9"/>
  <circle cx="172" cy="172" r="9" fill="#fff"/>
  <path d="M172 138v14M172 192v14M138 172h14M192 172h14" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
</svg>`;

for (const [slug, svg] of [
  ["golf", golfSvg],
  ["tennis", tennisSvg],
  ["other", otherSvg]
]) {
  await sharp(Buffer.from(svg)).webp({ quality: 90, alphaQuality: 100 }).toFile(pub(`logos/leagues/${slug}.webp`));
}

// Placeholder OG image (1200 x 600 JPEG). Only created when no OG image exists
// or when --force-og is passed, so a custom OG image is never overwritten.
const ogSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600">
  <defs>
    <linearGradient id="red" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#E11D38"/><stop offset="1" stop-color="#8E0A1E"/>
    </linearGradient>
    <pattern id="lines" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width="12" height="34" fill="#ffffff" opacity=".055"/>
    </pattern>
  </defs>
  <rect width="1200" height="600" fill="#ffffff"/>
  <path d="M0 0h760v600H0z" fill="url(#red)"/>
  <path d="M0 0h760v600H0z" fill="url(#lines)"/>
  <path d="M760 0l84 0-150 600h-84z" fill="#fff" opacity=".14"/>
  <text x="184" y="125" font-family="Arial, Helvetica, sans-serif" font-size="46" font-weight="800" fill="#fff">StreamEast</text>
  <text x="72" y="270" font-family="Arial, Helvetica, sans-serif" font-size="78" font-weight="900" fill="#fff">Live Sports.</text>
  <text x="72" y="354" font-family="Arial, Helvetica, sans-serif" font-size="78" font-weight="900" fill="#fff">One Fast Place.</text>
  <text x="74" y="418" font-family="Arial, Helvetica, sans-serif" font-size="31" font-weight="600" fill="#ffe4e8">Schedules, match pages and stream sources.</text>
  <text x="74" y="454" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="500" fill="#ffc9d0">NFL · NBA · UFC &amp; MMA · Soccer · and more</text>
  <g font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#fff">
    <rect x="74" y="480" width="104" height="48" rx="24" fill="#ffffff" opacity=".16"/><text x="126" y="511" text-anchor="middle">NFL</text>
    <rect x="190" y="480" width="104" height="48" rx="24" fill="#ffffff" opacity=".16"/><text x="242" y="511" text-anchor="middle">NBA</text>
    <rect x="306" y="480" width="128" height="48" rx="24" fill="#ffffff" opacity=".16"/><text x="370" y="511" text-anchor="middle">UFC / MMA</text>
    <rect x="446" y="480" width="120" height="48" rx="24" fill="#ffffff" opacity=".16"/><text x="506" y="511" text-anchor="middle">Soccer</text>
  </g>
  <g transform="translate(830 132)">
    <rect width="304" height="366" rx="30" fill="#f6f7f9" stroke="#e3e6ea" stroke-width="3"/>
    <rect x="24" y="24" width="256" height="58" rx="14" fill="#fff" stroke="#e3e6ea" stroke-width="2"/>
    <circle cx="56" cy="53" r="12" fill="${RED}"/>
    <rect x="80" y="42" width="118" height="10" rx="5" fill="#1c2430"/>
    <rect x="80" y="58" width="72" height="7" rx="3.5" fill="#a7afb9"/>
    <rect x="234" y="42" width="34" height="22" rx="11" fill="#fde3e7"/>
    <rect x="24" y="100" width="256" height="112" rx="18" fill="#121417"/>
    <circle cx="152" cy="156" r="35" fill="#fff"/>
    <path d="M143 138l28 18-28 18z" fill="${RED}"/>
    <rect x="24" y="232" width="120" height="42" rx="12" fill="#fff" stroke="#e3e6ea" stroke-width="2"/>
    <rect x="40" y="248" width="88" height="10" rx="5" fill="#c9ced5"/>
    <rect x="160" y="232" width="120" height="42" rx="12" fill="#fff" stroke="#e3e6ea" stroke-width="2"/>
    <rect x="176" y="248" width="88" height="10" rx="5" fill="#c9ced5"/>
    <rect x="24" y="292" width="256" height="50" rx="14" fill="${RED}"/>
    <rect x="106" y="311" width="92" height="12" rx="6" fill="#fff"/>
  </g>
  <text x="1140" y="572" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#8a919b">${settings.domain}</text>
</svg>`;
const ogTarget = pub("images/og-default.jpg");
if (forceOg || !existsSync(ogTarget)) {
  // Place the new brand logo inside a white rounded tile on the red OG panel.
  const ogLogoMask = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84"><rect width="84" height="84" rx="19" fill="#fff"/></svg>'
  );
  const ogLogo = await sharp(logoSource)
    .extract(LOGO_CROP)
    .resize(84, 84, { kernel: "lanczos3", fit: "fill" })
    .composite([{ input: ogLogoMask, blend: "dest-in" }])
    .png()
    .toBuffer();
  const ogLogoBacking = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><rect x="64" y="60" width="96" height="96" rx="24" fill="#fff"/></svg>'
  );
  const ogComposed = await sharp(Buffer.from(ogSvg))
    .composite([{ input: ogLogoBacking }, { input: ogLogo, left: 70, top: 66 }])
    .png()
    .toBuffer();
  await sharp(ogComposed).jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(ogTarget);
  console.log("Generated images/og-default.jpg (placeholder OG image).");
} else {
  console.log("Keeping existing images/og-default.jpg (use --force-og to regenerate the placeholder).");
}

// Placeholder profile image (800 x 800 WebP) — replace with the real headshot.
const profileTarget = pub("images/camron-pfannerstill.webp");
const profileSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7f8fa"/><stop offset="1" stop-color="#e8ebef"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <circle cx="400" cy="400" r="330" fill="#fff"/>
  <circle cx="400" cy="400" r="330" fill="none" stroke="${RED}" stroke-width="10" opacity=".9"/>
  <circle cx="400" cy="330" r="118" fill="#c9ced5"/>
  <path d="M204 662c22-128 100-190 196-190s174 62 196 190" fill="#c9ced5"/>
  <rect x="252" y="650" width="296" height="58" rx="29" fill="${RED}"/>
  <text x="400" y="686" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="25" font-weight="700" fill="#fff">PROFILE PHOTO</text>
</svg>`;
if (forceProfile || !existsSync(profileTarget)) {
  await sharp(Buffer.from(profileSvg)).webp({ quality: 86 }).toFile(profileTarget);
  console.log("Generated images/camron-pfannerstill.webp (placeholder profile image).");
} else {
  console.log("Keeping existing images/camron-pfannerstill.webp (use --force-profile to regenerate the placeholder).");
}

console.log("Generated brand logo, favicons, app icons and category icons.");
