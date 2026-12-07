/**
 * Tenant brand colour to CSS custom properties, for both themes.
 *
 * A tenant picks one colour. A light page needs it dark enough to read on
 * white, and a dark page needs it light enough to read on near-black. Both
 * themes keep the picked hue and chroma and only move the lightness, so the
 * colour stays recognisably the same. A colour that already works in a theme
 * is kept as picked there.
 *
 * --primary-foreground follows from the lightness of each variant, so text on
 * a branded button stays readable in both themes.
 */

export interface BrandThemeVars {
  "--primary": string;
  "--primary-foreground": string;
  "--ring": string;
}

export interface BrandThemes {
  light: BrandThemeVars;
  dark: BrandThemeVars;
}

type Rgb = { r: number; g: number; b: number };
type Oklch = { l: number; c: number; h: number };

const LIGHT_MAX_LIGHTNESS = 0.62;
const LIGHT_TARGET_LIGHTNESS = 0.5;
const DARK_MIN_LIGHTNESS = 0.7;
const DARK_TARGET_LIGHTNESS = 0.76;

// The theme's own text colours on a branded surface, see app/globals.css.
const LIGHT_ON_BRAND = "oklch(98% 0.005 250)";
const DARK_ON_BRAND = "oklch(17% 0.04 262)";

/** The rule that scopes a tenant's colours. Keep in step with components/tenant-theme.tsx. */
export const TENANT_BRAND_SELECTOR = ".tenant-brand";

function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;

  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");

  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function srgbToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** sRGB to OKLCH, using the OKLab matrices from Björn Ottosson's definition. */
function toOklch({ r, g, b }: Rgb): Oklch {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bAxis = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const hue = (Math.atan2(bAxis, a) * 180) / Math.PI;
  return { l: lightness, c: Math.hypot(a, bAxis), h: hue < 0 ? hue + 360 : hue };
}

function oklchCss({ l, c, h }: Oklch): string {
  return `oklch(${(l * 100).toFixed(2)}% ${c.toFixed(4)} ${h.toFixed(2)})`;
}

function lightVariant(base: Oklch): Oklch {
  return base.l > LIGHT_MAX_LIGHTNESS ? { ...base, l: LIGHT_TARGET_LIGHTNESS } : base;
}

function darkVariant(base: Oklch): Oklch {
  return base.l < DARK_MIN_LIGHTNESS ? { ...base, l: DARK_TARGET_LIGHTNESS } : base;
}

function themeVars(color: Oklch, foreground: string): BrandThemeVars {
  const value = oklchCss(color);
  return {
    "--primary": value,
    "--primary-foreground": foreground,
    "--ring": value,
  };
}

/**
 * The light and dark values for a tenant's colour, or null when the colour is
 * missing or unparseable. Callers then leave the default theme untouched.
 */
export function brandThemes(hex: string | null | undefined): BrandThemes | null {
  if (!hex) return null;
  const rgb = parseHex(hex);
  if (!rgb) return null;

  const base = toOklch(rgb);
  return {
    // Darker than the page: white text is on the brand colour.
    light: themeVars(lightVariant(base), LIGHT_ON_BRAND),
    // Lighter than the page: dark text is on the brand colour.
    dark: themeVars(darkVariant(base), DARK_ON_BRAND),
  };
}

function declarations(vars: BrandThemeVars): string {
  return Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
}

/**
 * A stylesheet that gives the element with the brand class its light values,
 * and its dark values under the `.dark` class on the document.
 */
export function brandThemeCss(hex: string | null | undefined): string | null {
  const themes = brandThemes(hex);
  if (!themes) return null;

  return [
    `${TENANT_BRAND_SELECTOR}{${declarations(themes.light)}}`,
    `.dark ${TENANT_BRAND_SELECTOR}{${declarations(themes.dark)}}`,
  ].join("\n");
}
