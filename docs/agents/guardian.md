# Guardian quality policy

## Scope

Talentio lives in this repository (`vekt`). These project rules apply to every coding agent. Guardian coordinates work when invoked; this policy does not require the full pstack plugin or poteto-mode.

## Implementation and review

Record the starting revision and dirty files. Preserve unrelated work. Review the delivered diff, including staged, unstaged and relevant new files, rather than only committed changes.

Express intent through names, types and structure. Remove narrative comments, decorative section banners and commented-out code in the changed scope. If a comment explains difficult code, consider simplifying that code first. Review doubtful comments before deleting them.

Keep license notices, public API contracts, necessary tool directives and explanations of external platform, dependency or protocol constraints. Preserve information the code cannot express. Give suppressions a specific reason and narrow scope; prefer fixing the cause. Negative type tests may use `@ts-expect-error` with a meaningful explanation. Generated and vendor files are outside manual cleanup.

For recurring defects, prefer a structural fix, then types, lint/CI or a behavior test as appropriate. Demonstrate a new check failing on the defect and passing after correction. Use the existing stack and avoid parallel competing rules. Lint cannot judge whether a comment or suppression explanation is true; review that separately.

## Verification

Run `pnpm check` from the repository root. Read its scripts in package.json for the actual checks. A failed stage stops the command; run later stages separately when collecting a complete diagnosis. Report failed and skipped checks explicitly. Use additional behavior tests or a build when the change requires them. The existing pre-commit hook also runs the build.

The Quality workflow runs this command for pull requests and pushes to main/master. The Docker release workflow uses the same command before building images. Workflow files alone do not enforce merge protection: the repository owner must require the `Quality checks` status in GitHub rules. Remote enforcement has not been verified.

## Provenance

Policy adapted from pstack at revision `ab87fbc2134ca71833bfb23e44ac4cb398960053`:
- [no-comments](https://github.com/cursor/plugins/blob/ab87fbc2134ca71833bfb23e44ac4cb398960053/pstack/skills/no-comments/SKILL.md)
- [correct](https://github.com/cursor/plugins/blob/ab87fbc2134ca71833bfb23e44ac4cb398960053/pstack/skills/correct/SKILL.md)
- [encode lessons in structure](https://github.com/cursor/plugins/blob/ab87fbc2134ca71833bfb23e44ac4cb398960053/pstack/skills/principle-encode-lessons-in-structure/SKILL.md)

This is an adapted project policy, not a claim that upstream workflows ran. No upstream plugin, model routing or automatic comment deletion is installed.

## Guardian provider binding

On 2026-12-06 the global Guardian was bound to `michael-denyer/pstack-claude` 0.9.177, revision `12c312016126ccb7243fb2e8103580ffbb1e0dde`, in `guardian-adapted` source-only mode. Its integration policy is `~/.claude/skills/guardian/references/pstack.md` (also reachable through `~/.agents/skills/guardian`). This project retains `pnpm check` and the existing conservative comment policy. No native pstack plugin or session hook was registered. Filesystem resolution was verified from the Codex session; discovery in fresh Claude/Codex sessions remains to be confirmed.
