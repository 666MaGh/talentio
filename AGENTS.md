# Talentio

A multi-tenant applicant tracking system for small businesses. Next.js 15 App Router, React, TypeScript, Prisma + SQLite, Tailwind CSS v4.

## Browser support

**Baseline 2024** — Chrome/Edge 111+, Firefox 111+, Safari 16.4+.

Features that reached Baseline in 2024 or earlier are safe to use without fallbacks. For anything newer, feature-detect and provide a graceful fallback. Do not add polyfills for Baseline 2024 features.

## Modern web guidance

This project uses the [`modern-web-guidance`](https://developer.chrome.com/docs/modern-web-guidance) skill. Follow its guides for web platform decisions, and prefer its recommended modern patterns over ad-hoc solutions.

## Controls

Buttons, inputs and selects have one height: **40px** (16px side padding). There
is no small or large variant, so no two controls on a page can differ in size.
Never set `h-*`, `px-*`, `py-*` or `p-*` on a control, and never pass `size="sm"`,
`size="lg"` or `compact` (`tests/controls.test.ts` fails if you do).

- Text buttons: `<Button>`. Icon-only buttons: `<Button size="icon">` (40×40). Never `size-*` on a Button.
- Fields: `<Input>` and `<NativeSelect>`; there is no bare `<select>`.
- Space between neighbouring controls: `gap-2` (8px) at least.
- A button never fills its container unless it is the only action in a narrow form (login, signup, apply).

## Corners

Corners are concentric: a box inside a box has the outer radius minus the
padding minus the border, never below 0 (`app/globals.css`, "Concentric corners").

- Surfaces (cards, panels, tables, columns): `box`, 24px radius, 16px padding, 1px border, so 7px inside. `<Card size="sm">` is 20px / 12px, also 7px inside.
- A box inside a box (a panel in a card, a kanban card in a column): `box-in`, or `<Card nested>`.
- Buttons, inputs, selects and textareas share one radius, the card radius (`--box-radius`, 24px). A 40px control renders as a pill. Never set `rounded-*` on them, and never let a control take its own radius from the box it sits in.
- If a box's padding is not 16px, set it: `[--padding:1.25rem]`. Keep the number equal to the real padding.
- Do not use `rounded-lg`, `rounded-xl` or `rounded-[var(--radius)]` on a surface; pills, avatars and tiny badges are the only exceptions.

## Quality workflow

Before changing code or reviewing a diff, read [Guardian quality policy](docs/agents/guardian.md). Run `pnpm check` before reporting completion and report any failed or unavailable check.
