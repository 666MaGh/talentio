/** Client-safe rules for the job board image. The processing lives in hero-image.server.ts. */

export const HERO_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

export const HERO_IMAGE_WIDTHS = [640, 1280, 1920, 2560] as const;
export type HeroImageWidth = (typeof HERO_IMAGE_WIDTHS)[number];

export const HERO_IMAGE_DEFAULT_WIDTH: HeroImageWidth = 1280;

export const HERO_IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/avif";

/** A stored board image is `/media/<32 hex characters>`; each width is a file below it. */
export const HERO_MEDIA_PATH = /^\/media\/([a-f0-9]{32})$/;

export function isHeroWidth(value: number): value is HeroImageWidth {
  return (HERO_IMAGE_WIDTHS as readonly number[]).includes(value);
}

/**
 * The `src` and `srcset` for a stored board image. A legacy `data:` URL has no
 * variants, so it is returned as it is.
 */
export function heroImageSources(value: string): { src: string; srcSet?: string } {
  if (!HERO_MEDIA_PATH.test(value)) return { src: value };
  return {
    src: `${value}/${HERO_IMAGE_DEFAULT_WIDTH}.webp`,
    srcSet: HERO_IMAGE_WIDTHS.map((width) => `${value}/${width}.webp ${width}w`).join(", "),
  };
}
