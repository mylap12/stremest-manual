import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { SITE } from "../src/lib/site";

const root = path.resolve(__dirname, "..");
const pub = (...parts: string[]) => path.join(root, "public", ...parts);

const logoAssets: [string, number, number, string][] = [
  ["images/streameast-logo.png", 512, 512, "png"],
  ["images/streameast-mark.webp", 128, 128, "webp"],
  ["favicon-16x16.png", 16, 16, "png"],
  ["favicon-32x32.png", 32, 32, "png"],
  ["apple-touch-icon.png", 180, 180, "png"],
  ["android-chrome-192x192.png", 192, 192, "png"],
  ["android-chrome-512x512.png", 512, 512, "png"],
  ["images/og-default.jpg", 1200, 600, "jpeg"]
];

describe("brand logo and favicon assets", () => {
  it("ships every logo, favicon, app icon and OG image at the expected size and format", async () => {
    for (const [file, width, height, format] of logoAssets) {
      const full = pub(file);
      expect(existsSync(full), `${file} is missing`).toBe(true);
      const meta = await sharp(full).metadata();
      expect(meta.width, `${file} width`).toBe(width);
      expect(meta.height, `${file} height`).toBe(height);
      expect(meta.format, `${file} format`).toBe(format);
    }
    // App icons / favicons are opaque so iOS never fills transparent areas with black.
    for (const file of ["apple-touch-icon.png", "android-chrome-192x192.png", "android-chrome-512x512.png"]) {
      const meta = await sharp(pub(file)).metadata();
      expect(meta.hasAlpha, `${file} should not have transparency`).toBe(false);
    }
  });

  it("builds a multi-resolution favicon.ico with 16, 32, 48 and 64 px layers", () => {
    const ico = readFileSync(pub("favicon.ico"));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    expect(count).toBe(4);
    const sizes: number[] = [];
    for (let index = 0; index < count; index += 1) {
      const base = 6 + index * 16;
      const width = ico[base] === 0 ? 256 : ico[base];
      const height = ico[base + 1] === 0 ? 256 : ico[base + 1];
      const length = ico.readUInt32LE(base + 8);
      const offset = ico.readUInt32LE(base + 12);
      expect(width).toBe(height);
      // Each layer is a PNG image embedded in the ICO container.
      expect(ico.subarray(offset, offset + 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(offset + length).toBeLessThanOrEqual(ico.length);
      sizes.push(width);
    }
    expect(sizes.sort((a, b) => a - b)).toEqual([16, 32, 48, 64]);
  });

  it("points the site config and web manifest at the new logo files", () => {
    expect(SITE.images.logo).toBe("/images/streameast-logo.png");
    expect(SITE.images.mark).toBe("/images/streameast-mark.webp");
    const manifest = JSON.parse(readFileSync(pub("site.webmanifest"), "utf8")) as {
      icons: { src: string; sizes: string; type: string }[];
    };
    expect(manifest.icons.map((icon) => icon.src)).toEqual([
      "/android-chrome-192x192.png",
      "/android-chrome-512x512.png"
    ]);
    expect(manifest.icons.every((icon) => icon.type === "image/png" && existsSync(pub(icon.src)))).toBe(true);
  });

  it("removes the old generated S mark and leaves no source references to it", () => {
    expect(existsSync(pub("images/streameast-mark.svg"))).toBe(false);
    expect(existsSync(pub("images/streameast-logo-256.png"))).toBe(false);
    const textFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".astro") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(astro|ts|mjs|json|webmanifest|md)$/u.test(entry.name)) textFiles.push(full);
      }
    };
    walk(root);
    for (const file of textFiles) {
      const text = readFileSync(file, "utf8");
      if (text.includes("streameast-mark.svg") || text.includes("streameast-logo-256.png")) {
        // Tests and README may mention the removed filenames as historical/validation references.
        const rel = path.relative(root, file).replace(/\\/gu, "/");
        expect(
          rel.startsWith("tests/") || rel === "README.md" || rel === "scripts/validate-site.mjs",
          `${rel} still references an old logo asset`
        ).toBe(true);
      }
    }
  });
});
