import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

/**
 * The control rules (AGENTS.md, "Controls"): buttons, inputs and selects take
 * their height and padding from the `size` prop (or `compact`) and nothing
 * else, so two controls in a row can never end up at different heights.
 */

const ROOT = join(import.meta.dirname, "..");

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (path.endsWith(".tsx")) out.push(path);
  }
  return out;
}

/** Opening tags of the given components, with the line they start on. */
function tags(text: string, names: string[]) {
  const found: { name: string; tag: string; line: number }[] = [];
  const open = new RegExp(`<(${names.join("|")})\\b`, "g");
  for (let m = open.exec(text); m; m = open.exec(text)) {
    let i = m.index + m[0].length;
    let depth = 0;
    let quote: string | null = null;
    for (; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'" || c === "`") quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0 && text[i - 1] !== "=") break;
    }
    found.push({
      name: m[1],
      tag: text.slice(m.index, i + 1),
      line: text.slice(0, m.index).split("\n").length,
    });
  }
  return found;
}

/** Answer tiles in the apply form are choices, not toolbar buttons. */
const EXEMPT = new Set(["app/t/[slug]/jobs/[jobSlug]/ApplyForm.tsx"]);

/** A button takes no height or padding; a field only its height (an icon may need `pl-*`). */
const SIZING: Record<string, RegExp> = {
  Button: /(^|[\s"'`])(h|px|py|p|pl|pr)-(\d|auto|px)|(^|[\s"'`])rounded/,
  Input: /(^|[\s"'`])h-(\d|auto|px)|(^|[\s"'`])rounded/,
  NativeSelect: /(^|[\s"'`])h-(\d|auto|px)|(^|[\s"'`])rounded/,
};

const files = [
  ...sourceFiles(join(ROOT, "app")),
  ...sourceFiles(join(ROOT, "components")),
].filter((f) => !f.includes(`${join("components", "ui")}`));

test("no control sets its own height or padding", () => {
  const offenders: string[] = [];
  for (const file of files) {
    const rel = file.slice(ROOT.length + 1);
    if (EXEMPT.has(rel)) continue;
    for (const { name, tag, line } of tags(readFileSync(file, "utf8"), [
      "Button",
      "Input",
      "NativeSelect",
    ])) {
      const className = tag.match(/className=(?:"([^"]*)"|\{([\s\S]*)\})/);
      const classes = className?.[1] ?? className?.[2] ?? "";
      if (SIZING[name].test(classes)) offenders.push(`${rel}:${line} <${name}> ${classes.trim().slice(0, 60)}`);
      if (name === "Button" && /size="(xs|sm|lg|icon-\w+)"/.test(tag)) offenders.push(`${rel}:${line} <Button> ${tag.match(/size="[^"]*"/)?.[0]}`);
      if (name !== "Button" && /\scompact\b/.test(tag)) offenders.push(`${rel}:${line} <${name}> compact`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("selects come from NativeSelect", () => {
  const offenders = files
    .filter((f) => /<select\b/.test(readFileSync(f, "utf8")))
    .map((f) => f.slice(ROOT.length + 1));
  assert.deepEqual(offenders, []);
});
