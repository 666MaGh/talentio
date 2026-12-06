import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const eslint = new ESLint({ cwd: fileURLToPath(new URL("..", import.meta.url)) });

async function violations(source: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(source, { filePath: "lib/quality-probe.ts" });
  assert.equal(result.fatalErrorCount, 0);
  return result.messages.map((message) => message.ruleId);
}

test("quality gate rejects unused TypeScript variables", async () => {
  assert.ok((await violations("const abandoned = 1; export {};"))
    .includes("@typescript-eslint/no-unused-vars"));
});

test("quality gate rejects explicit any", async () => {
  assert.ok((await violations("export const input: any = 1;"))
    .includes("@typescript-eslint/no-explicit-any"));
});

test("quality gate rejects silent TypeScript suppression", async () => {
  for (const directive of ["@ts-ignore", "@ts-nocheck", "@ts-expect-error"]) {
    assert.ok((await violations(`// ${directive}\nexport const value: string = 1;`))
      .includes("@typescript-eslint/ban-ts-comment"), directive);
  }
});

test("quality gate allows explained negative type tests and constraint comments", async () => {
  assert.deepEqual(await violations([
    "// @ts-expect-error: Negative type test verifies string-only assignment.",
    "export const value: string = 1;",
    "// External protocol requires preserving this exact wire value.",
    'export const wireValue = "READY";',
  ].join("\n")), []);
});

test("quality gate rejects stale lint suppressions", async () => {
  const [result] = await eslint.lintText(
    "// eslint-disable-next-line no-debugger\nexport const value = 1;",
    { filePath: "lib/quality-probe.ts" },
  );
  assert.ok(result.messages.some((message) =>
    message.severity === 2 && message.message.includes("Unused eslint-disable directive")));
});
