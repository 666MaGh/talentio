/**
 * Tenant brand colour to CSS custom properties.
 *
 * The theme in globals.css defines --primary as an oklch value. An inline style
 * can override it with any CSS colour, and Tailwind v4 builds its opacity
 * variants with color-mix(), so a plain hex works everywhere --primary is used.
 *
 * --primary-foreground is picked from the colour's luminance so text on a
 * branded button stays readable whatever colour a tenant chooses.
 */

export interface BrandThemeVars {
  "--primary": string;
  "--primary-foreground": string;
  "--ring": string;
}

function parseHex(hex: string): { r: number; g: number; b: number } | null {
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

/** Relative luminance per WCAG, used only to choose black or white text. */
function luminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * Returns the CSS variables for a tenant's colour, or null when the colour is
 * missing or unparseable — callers then leave the default theme untouched.
 */
export function brandThemeVars(hex: string | null | undefined): BrandThemeVars | null {
  if (!hex) return null;
  const rgb = parseHex(hex);
  if (!rgb) return null;

  // WCAG AA wants 4.5:1 for body text; picking the higher-contrast option
  // against a mid-tone colour means one of the two always clears it.
  const dark = "#0a0a0a";
  const light = "#ffffff";
  const darkContrast = (luminance(rgb) + 0.05) / (luminance(parseHex(dark)!) + 0.05);
  const lightContrast = (luminance(parseHex(light)!) + 0.05) / (luminance(rgb) + 0.05);

  return {
    "--primary": hex.trim(),
    "--primary-foreground": darkContrast >= lightContrast ? dark : light,
    "--ring": hex.trim(),
  };
}