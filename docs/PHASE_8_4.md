# Seeker Studio and résumé autofill

## Access and editing

- Open **Seeker Studio** in the Online Realm account HUD. A server check confirms the verified account has an active Realm seat. Saving drafts, publishing, uploading photos and uploading résumés require an active seat. Owners can still withdraw public access. Private preview and public username journeys continue to run in solo mode.
- The Studio uses the existing courtyard behind a full-screen dialog. It has a sticky desktop section list, a compact phone picker, and shortcuts to incomplete sections. Completion updates during editing and identifies the saved count separately. Adding a record focuses its title. Returning to the Realm or reloading prompts when edits are unsaved. Optional sections contribute to completion but do not block publication.
- The avatar section uses the multiplayer character model. Drag, use the angle slider, or use the turn buttons to rotate it. Reset restores the front view. The color swatch is available as a fallback. Saving updates the local multiplayer appearance and the server roster supplies it to other players.

## Import and publishing

- PDF.js reads text in the browser. The upload area responds to keyboard input, browsing and file drops. It validates file type and size before processing. PDF.js uses positioned text to detect common two-column layouts. The import accepts up to 10 MB, extracts up to 20 pages and sends up to 12,000 characters only after consent. Image-only, encrypted and unusual layouts can require manual entry.
- The revised Edge Function verifies the account's Studio access before requesting Gemini and retains the existing per-account and project-wide quotas. It keeps the configured Gemini model. The response includes structured education, projects, experience, achievements and leadership, plus individual skills, contact links and supported personal fields. The Edge Function filters unsafe links and strips recognized private contact details. Only the selected city or region may be included as a location.
- Review compares the existing draft and proposed values, marks missing sections, and lets the owner edit or discard individual entries. Import deduplicates matching titles with compatible organizations, roles, degrees and start dates. Existing nonempty values are preserved unless the user enables replacement. Accepted values go to the private draft. Publication still requires a separate confirmation.
- The same saved schema supplies personal landing details, the direct portfolio and the sacred archives. Legacy title-only records remain readable. Dates are stored as written to support year-only, month-and-year and ongoing entries.

## Verification and release

- Lint, TypeScript, the production build and 30 automated tests passed. The isolated Supabase authorization suite confirmed that a Solo account cannot save, publish or upload Studio media. The local Edge handler passed with student and experienced-professional Gemini response fixtures. Automated tests cover multi-column reading order, repeat imports and retention of manual values.
- The Chromium fixture used a synthetic PDF with reduced motion at desktop (1420 × 940) and phone (390 × 844) sizes, with an additional overflow check at 320 pixels. It verified Solo denial, HUD entry, section shortcuts, live progress, focus on new entries, unsaved-exit protection, avatar drag and reset, résumé review, draft persistence, same-position return, private preview and published archive mapping.
- The production release applied `20261209001100_seeker_studio.sql` and deployed `resume-autofill` version 7 before promoting the Vercel build. Production checks verified the new bundle on the root and direct username routes, résumé preflight from the production origin, anonymous denial and public Realm closure. A live Gemini extraction with an authenticated Realm seat is still pending.
