# Talentio: pstack quality pilot

Implemented locally on 2026-12-06. Starting HEAD: `d1f08731b5569f564c7a49be132cbaefbdc97e05`.

## Scope and preserved work

The working tree already contained extensive staged, unstaged and untracked application work, including package.json, AGENTS.md and Copilot instructions. Existing content was preserved and only the pilot additions were applied to those files. The initial configuration pass changed no application source, dependencies, lockfile, generated client, database or global skill installation. The subsequently authorized hook correction is recorded below. No commits, pushes or deployment were performed.

Added the shared `pnpm check` command, stricter ESLint diagnostics, five executable lint-policy probes, a pull-request Quality workflow, and a shared project policy. The existing pre-commit hook and release workflow now use the same command; the hook retains its build. Claude imports AGENTS.md through CLAUDE.md; Copilot and AGENTS.md point to the same policy.

The ESLint policy ignores generated Prisma code, graft output and installed skills. Comment quality is a semantic diff review with explicit exceptions, not an automatic deletion rule. No complete pstack skill/plugin was installed or executed.

## Verification

All commands ran in `/Users/martinghaoui/Projects/vekt`.

Before changes:
- `pnpm lint`: exit 1; one `react-hooks/set-state-in-effect` error at `hooks/use-mobile.ts:14`.
- `pnpm exec tsc --noEmit`: exit 0.
- `pnpm test`: exit 0; 82 passed, none failed or skipped.

After the initial configuration changes:
- `pnpm exec tsx --test tests/quality.test.ts`: exit 0; five probes pass. They run the real ESLint config against failing and allowed fixtures.
- `pnpm lint`: exit 1; the same pre-existing hook error, no additional diagnostics.
- `pnpm typecheck`: exit 0.
- `pnpm test`: exit 0; 87 passed, none failed or skipped.
- `pnpm check`: exit 1 at lint; later stages stop as designed and were verified independently above.
- In-session working-tree review: compared the pilot against snapshots of pre-existing file content, inspected all added files and checked only pilot paths for whitespace errors. Repository-wide `git diff --check` reports pre-existing whitespace in unrelated app/generated files; those files were preserved.

## Authorized hook correction

The user then authorized the remaining correction. `pnpm exec eslint hooks/use-mobile.ts` reproduced the `react-hooks/set-state-in-effect` failure. Replaced the effect-driven mirrored state with React's `useSyncExternalStore`, a stable media-query subscription and listener cleanup. The mobile breakpoint remains below 768 CSS pixels, with a `false` server/hydration fallback. No rule was disabled.

Added a server-render test that exercises the actual hook without browser APIs. The real lint failure serves as the red-before/green-after check for the original symptom. `pnpm check` now exits 0: lint and typecheck pass and all 88 tests pass, none failed or skipped. `pnpm build` also exits 0: production compilation, lint/type validation and page-data collection complete. The new server-render test covers the fallback; interactive resizing and hydration in a real browser have not been tested.

Reviewed the hook and its sidebar consumer in-session. The correction adds no dependency, global cache, deferred timer or code comment. React's external-store documentation informed the implementation: https://react.dev/reference/react/useSyncExternalStore . Modern Web Guidance was consulted for the form-factor/browser compatibility context; no layout changes were needed.

## Remaining verification

GitHub-hosted CI, a clean installation on Node 22 and instruction loading inside separate coding agents have not been tested. The Quality workflow needs the complete current application changes in its eventual branch, not just this configuration patch. It generates Prisma with a disposable DATABASE_URL; no migration is run. Configure `Quality checks` as a required GitHub status after its first successful remote run. Branch protection was not inspected or changed.

The global Guardian installer remains unchanged. This pilot establishes repo-local checks and policy; packaging the verified setup for other projects remains a separate next phase.
