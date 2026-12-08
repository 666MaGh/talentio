# Talentio: save feedback in Company settings

Started 2026-12-08. Branch `feat/page-widths` at `1f1bbc1`, working tree clean.

Request: Company Profile should show a save button or an indicator that what
you type is saved automatically — also for the Branding fields. The job board
headline field should look like "About the company".

## Interpretation

- Company Profile already saved on every keystroke, but with no visible
  feedback and one PATCH per keystroke. Kept autosave, debounced it to 800 ms
  after the last keystroke, and show the state beside the label:
  `Saving…` → `Saved`, or `Not saved` on failure.
- Branding keeps its "Save branding" button and gains a state text beside it:
  `Unsaved changes` while any field differs from the saved tenant, otherwise
  `All changes saved`. The board image is not part of this state — it saves
  the moment it is uploaded (unchanged behaviour).
- The headline field now renders the same plain textarea classes as
  "About the company" (`w-full min-h-[80px] rounded-md border bg-background
  px-3 py-2 text-sm resize-y`), replacing the ui `Textarea`.

## Changes

- `app/admin/components/AutoSaveTextarea.tsx` (new): debounced self-saving
  textarea with the state beside the label. Skips saving while the value
  equals the server value, so a revert needs no request.
- `app/admin/AdminPanel.tsx`: both Company Profile fields use the component.
- `app/admin/components/BrandingSection.tsx`: headline textarea style; dirty
  tracking over name, colour, logo and headline; state text beside the button.

## Verification

- `rtk pnpm check`: exit 0, lint and typecheck clean, 112 tests pass.
- Browser (Playwright, 1280px), signed in as `admin@vekt.local` against a
  copy of `dev.db` at `/tmp/talentio-verify` (password reset in the copy only;
  the real dev.db was untouched):
  - Headline field class equals the About class, exactly.
  - About field: indicator `Saving…` right after typing, `Saved` after the
    debounce; the copy's `Tenant.companyDescription` holds the typed text.
  - Tone field: same, `Saved`, stored in `Tenant.toneDescription`.
  - Branding: editing the name shows `Unsaved changes` beside the button.
- Screenshot: `/tmp/talentio-verify/admin-top.png`.

Not verified: the failed-save path (`Not saved`) was not triggered; dark
theme and phone width were not checked.

Not committed — awaiting the user's go-ahead.
