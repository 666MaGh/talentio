import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import sharp from "sharp";

import { HERO_IMAGE_WIDTHS, heroImageSources } from "../lib/hero-image";
import {
  HeroImageError,
  readHeroVariant,
  removeHeroImage,
  storeHeroImage,
} from "../lib/hero-image.server";

const KEY = "0123456789abcdef0123456789abcdef";
const STORED = `/media/${KEY}`;

async function withRoot(run: (root: string) => Promise<void>) {
  const root = await mkdtemp(path.join(os.tmpdir(), "talentio-hero-"));
  try {
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function pngOf(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 90, b: 40 } },
  })
    .png()
    .toBuffer();
}

test("a stored board image is served at every width, defaulting to the middle one", () => {
  const sources = heroImageSources(STORED);

  assert.equal(sources.src, `${STORED}/1280.webp`);
  assert.equal(
    sources.srcSet,
    HERO_IMAGE_WIDTHS.map((width) => `${STORED}/${width}.webp ${width}w`).join(", "),
  );
});

test("a legacy data URL is passed through without variants", () => {
  const dataUrl = "data:image/png;base64,iVBORw0KGgo=";

  assert.deepEqual(heroImageSources(dataUrl), { src: dataUrl });
});

test("an upload is stored as one WebP per width and the original is not kept", async () => {
  await withRoot(async (root) => {
    const stored = await storeHeroImage(await pngOf(4000, 2500), root);
    const key = stored.slice("/media/".length);

    const files = (await readdir(path.join(root, key))).sort();
    assert.deepEqual(
      files,
      HERO_IMAGE_WIDTHS.map((width) => `${width}.webp`).sort(),
    );

    for (const width of HERO_IMAGE_WIDTHS) {
      const bytes = await readHeroVariant(key, `${width}.webp`, root);
      assert.ok(bytes, `variant ${width} is readable`);
      const meta = await sharp(bytes).metadata();
      assert.equal(meta.format, "webp");
      assert.equal(meta.width, width);
    }
  });
});

test("an image narrower than a variant is not enlarged to it", async () => {
  await withRoot(async (root) => {
    const stored = await storeHeroImage(await pngOf(300, 200), root);
    const key = stored.slice("/media/".length);

    const bytes = await readHeroVariant(key, "2560.webp", root);
    assert.equal((await sharp(bytes!).metadata()).width, 300);
  });
});

test("EXIF orientation is applied before resizing", async () => {
  await withRoot(async (root) => {
    const rotated = await sharp({
      create: { width: 400, height: 200, channels: 3, background: { r: 0, g: 0, b: 0 } },
    })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();

    const stored = await storeHeroImage(rotated, root);
    const key = stored.slice("/media/".length);

    const meta = await sharp((await readHeroVariant(key, "640.webp", root))!).metadata();
    assert.equal(meta.width, 200);
    assert.equal(meta.height, 400);
  });
});

test("bytes that are not an image are rejected", async () => {
  await withRoot(async (root) => {
    await assert.rejects(
      storeHeroImage(Buffer.from("this is not an image"), root),
      HeroImageError,
    );
  });
});

test("removing a stored image deletes its variants and ignores legacy values", async () => {
  await withRoot(async (root) => {
    const stored = await storeHeroImage(await pngOf(800, 600), root);

    await removeHeroImage(stored, root);
    await assert.rejects(stat(path.join(root, stored.slice("/media/".length))));

    await removeHeroImage("data:image/png;base64,AAAA", root);
    await removeHeroImage(null, root);
  });
});

test("variant lookups only accept a known key and a known width", async () => {
  await withRoot(async (root) => {
    const stored = await storeHeroImage(await pngOf(800, 600), root);
    const key = stored.slice("/media/".length);

    assert.ok(await readHeroVariant(key, "1280.webp", root));
    assert.equal(await readHeroVariant(key, "999.webp", root), null);
    assert.equal(await readHeroVariant(key, "../1280.webp", root), null);
    assert.equal(await readHeroVariant("../../etc", "1280.webp", root), null);
    assert.equal(await readHeroVariant(KEY, "1280.webp", root), null);
  });
});
