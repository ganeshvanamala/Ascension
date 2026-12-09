# Backend and Online Realm implementation

Phases 0–6 are owner-approved. Phase 7 and 8 work stays on the local workspace until final manual acceptance. The original static content is the default when there is no readable Supabase publication.

| Subphase | Work | Status |
| --- | --- | --- |
| 7A | Supabase configuration, schema, migrations, database types and tests | Six migrations applied to the linked project |
| 7B | Email authentication, Seeker default role and verified owner bootstrap | Verified sole Admin, password configured, and Creator draft permission checked on the hosted database |
| 7C | Creator's Sanctum, draft editing, media and settings | Browser fixture and local Storage checks passed |
| 7D | Shared public portfolio and publishing | Local publication checks passed. The hosted seed remains a private draft |
| 8A | Hidden Key of Realms, entry and role-specific account menu | Implemented locally |
| 8B | Private Seeker profile and avatar editor | Implemented locally |
| 8C | Authenticated private presence and movement | Local two-peer check passed. Hosted Presence migration applied. Hosted session verification pending |
| 8D | Offline Seekers and profile interaction | Implemented locally |
| 8E | Moderation and cross-account integration checks | Local SQL and integration checks passed. Hosted verification pending |

The owner approved the first six migrations and invitation separately from release. The three follow-up migrations through `20261209000900_resume_autofill_limits.sql` subsequently applied under Phase 8.1 authorization. The hosted Online Realm remains disabled, and Vercel deployment awaits owner acceptance. [Hosted integration status](PHASE_8_1.md#hosted-integration-status)

## Schema and access

| Records | Purpose and public boundary |
| --- | --- |
| `profiles`, `user_roles`, `avatars` | Account draft, verified role, moderation status and appearance. New accounts receive Seeker. The account API returns the caller's records. |
| `portfolios`, `education`, `projects`, `experience`, `skills`, `achievements`, `leadership`, `vision` | Owner draft and archive rows, including display order and visibility. Draft saves use optimistic revisions. Admin RPCs enforce the database role. |
| `portfolio_publications`, `seeker_publications` | Public snapshots. A draft edit does not update either snapshot. Seeker snapshots exclude account email and credentials. |
| `media_assets` and private Storage buckets | File metadata, ownership and publication. Approved JPG, PNG, WebP and PDFs use size and content-type limits. The photo bucket accepts images up to 2 MB. Portfolio media accepts approved images and PDFs up to 8 MB. The browser checks common file signatures before upload. |
| `reports`, `audit_logs`, `account_deletion_requests` | Account moderation, bounded reporting, Admin audit and account deletion requests. Auth account deletion is handled by the owner through Supabase after reviewing the request. |
| `platform_settings`, `realm_memberships` | Online availability, announcement, registration, capacity and expiring seats. The database does not store movement samples. |

The browser uses an unauthenticated published snapshot with local content on failure. It refreshes on focus and every 45 seconds while visible. Private Storage links expire after five minutes. A link already issued can remain usable until it expires after unpublishing.

The private Presence channel signals changes to the Realm roster. The browser gets verified member IDs, sessions, display names and avatar presets from the database roster. Each private Broadcast channel authorizes sending for its own authenticated account only. Receivers verify the lease session, update sequence, world bounds, collision clearance and update rate before interpolation. Roster refresh and seat expiry remove departed or suspended accounts. Supabase caches Realtime policies per connection, so keep Auth token lifetime short and disable public Realtime channels on the hosted project. Honest clients stop rendering invalidated seats on the next roster refresh. [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)

Realtime checks Broadcast read permission at private channel join. The follow-up migration grants that read permission on the Presence topic only to active Realm members. Broadcast writes to that topic remain denied. [Realtime channel authorization](https://github.com/supabase/realtime/blob/v2.73.2/lib/realtime_web/channels/realtime_channel.ex#L705-L714)

## Acceptance and deployment

1. All nine migrations through Phase 8.1 are applied to the linked project. For future changes, run `supabase migration list --linked` and `supabase db push --linked --dry-run` to verify the target and pending migrations before applying them.
2. In hosted Supabase, set **Authentication → URL Configuration → Site URL** to the existing Vercel site. Add exact URLs ending in `/?auth=verify`, `/?auth=recovery` and `/?auth=invite` for that origin and the local preview origin. Enable email confirmation and configure the production mail sender and authentication limits before opening registration. [Supabase email and password flow](https://supabase.com/docs/guides/auth/passwords)
3. In Supabase **Realtime → Settings**, disable **Allow public access** so joins require private-channel authorization. Keep the Online Realm disabled until two verified test accounts complete movement, publication and moderation checks. [Realtime settings](https://supabase.com/docs/guides/realtime/settings)
4. Open the staged Supabase invitation and set the owner password in the app. For an additional environment, `node scripts/invite-owner.mjs <project-ref> <owner-email> <allowlisted-invite-url>` sends and stages the invite using the authorized CLI or a server credential from the process environment. Verification grants the sole Admin role. If the email already has a verified password account, the project owner can stage its verified UUID through `public.stage_owner_invite` with the server role and use password recovery. [Supabase Auth invitations](https://supabase.com/docs/guides/auth/users)
5. In the **existing** Vercel project's **Settings → Environment Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with the project's public values to the intended Preview and Production environments. Select **Vite**, build `npm run build` and output `dist`. The app uses the root URL for Auth callbacks and fragment routes for sections. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
6. With Admin and two separate Seeker accounts, verify draft visibility, publishing, media access, profile visibility, live movement, offline replacement, report review, suspension and switching back to solo. Publish only after checking the Creator's Sanctum draft. Wait for owner approval before the production branch push or Vercel deployment.

## Local checks

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` cover the frontend and game. The 27 Node tests include movement packet validation, offline placement and safe media links. The production dependency audit reported zero advisories.
- All seven migrations and `supabase/tests/authorization.sql` passed on isolated Supabase. The SQL assertions cover the owner invitation, default Seeker role, unauthorized operations, draft privacy, publication, movement and Presence permissions, media ownership, suspension and closed registration. Run them with `psql -X -v ON_ERROR_STOP=1 -f supabase/tests/authorization.sql` after migrating an isolated Supabase database.
- Chromium verified the direct fallback portfolio, keyboard discovery, local persistence, solo return and mobile account entry. A separate browser test with a Supabase response fixture exercised Creator sign-in, draft editing, preview, publication and refresh of the shared portfolio content. These browser checks did not modify the hosted project.
- `src/lib/database.types.ts` was generated from the isolated PostgreSQL catalog after applying the migrations. For a running Supabase stack, `supabase gen types typescript --local --schema public` can regenerate the types.
- A focused run against local Supabase verified Admin staging, separate Auth sessions, private drafts, publication, Storage upload and signed URL permissions, two-way movement Broadcast, private Presence, offline roster, reporting and suspension. The default application configuration points at the linked hosted project and uses the local portfolio until a hosted publication exists.
