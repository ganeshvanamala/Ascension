# Personalized realms and AI onboarding

## Runtime and data

- `/` and `/ganeshvanamala` open the original portfolio. `/<username>` resolves a Seeker publication and loads the same 3D journey. `/<username>#portfolio` opens its direct portfolio. Unknown and unpublished names show the same unavailable state. The browser resolves a route before mounting the scene. Public requests read only `seeker_publications` with the publishable key.
- `?preview=1` reads a saved private draft through an RPC that checks the verified owner or Admin role. Preview progress is independent. Public progression uses the account UUID in browser storage. The original save key and global motion preference carry forward.
- `20261209000800_seeker_identity.sql` keeps the case-insensitive unique index and introduces authenticated availability and atomic username claims. The database blocks reserved names and changes to an assigned username. `20261209000900_resume_autofill_limits.sql` gives the Edge Function a server-only quota operation. Suspended and unverified accounts cannot consume the quota.
- The shared courtyard retains the existing Presence, movement, moderation, and offline roster. The account HUD counts connected accounts from the live roster and excludes offline NPCs. The entry transition reuses the entrance streaks, animates the camera field of view, and offers a skip control and reduced-motion variant.
- PDF.js extracts up to 20 pages and 12,000 characters on the device. The Edge Function validates the requesting account and quotas before sending text to Gemini. The browser holds the PDF, and the function stores only quota counters. The review keeps existing values unless the owner enables replacement. Accepting a review saves the private draft. The separate résumé attachment control stores a PDF by explicit request. The public portfolio can sign a download link after the attachment is published.

## Hosted setup

Use `mbvdfkjgscfjijdsxhjp` for production. The application uses the existing hosted Supabase project and Vercel build. Docker is for isolated local development and verification.

1. Migrations `20261209000700` through `20261209000900` are applied to the linked project. Keep the Realm closed until the hosted two-user check passes. Hosted Realtime is private-only with Presence enabled. A guest probe could join neither a public channel nor the private Presence channel after the change. [Backend implementation and release checks](BACKEND_IMPLEMENTATION.md)
2. In Supabase **Authentication → URL Configuration**, set the site URL to the production Vercel origin. Allow `http://localhost:5173/?auth=oauth` and the production equivalent, plus the existing `/?auth=verify`, `/?auth=recovery`, and `/?auth=invite` redirects. Add the exact preview origin for each Vercel preview that needs sign-in. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
3. Create a Google OAuth **Web application** in Google Cloud. Under Authorized redirect URIs add `https://mbvdfkjgscfjijdsxhjp.supabase.co/auth/v1/callback`. In Supabase **Authentication → Sign In / Providers → Google**, enable the provider and enter the client ID and client secret. [Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
4. In the LinkedIn Developer Portal, request **Sign In with LinkedIn using OpenID Connect** for the app. In the app's **Auth** settings add the same Supabase callback. Enable **LinkedIn (OIDC)** in Supabase and enter the LinkedIn client ID and secret. Both OAuth providers use the existing Supabase user ID and its verified identity rules. The application leaves account merging to Supabase and does not use LinkedIn career history. [LinkedIn setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-linkedin)
5. Configure `GEMINI_API_KEY` and `RESUME_ALLOWED_ORIGINS` in Supabase Edge Function secrets. Use a comma-separated list of exact frontend origins. `GEMINI_MODEL` is `gemini-3.5-flash-lite`. The deployed `resume-autofill` uses gateway JWT verification and also validates the bearer token against Auth. [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output)
6. Keep only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the frontend environment. Vercel serves username routes through its SPA rewrite. Test production callback URLs, both OAuth providers, the configured Gemini model, a two-account Realm session, and unpublishing before opening registration.

## Limits

- JavaScript updates the title and description per owner. Social crawlers that read only the original HTML receive site-wide metadata. The project uses a single static build.
- PDF text extraction cannot read scanned pages without OCR. Use manual entry for image-only or encrypted documents.
- The editor keeps older text entries compatible and supports optional organization or role, dates, description, and related link for education, projects, experience, and achievements. Hosted provider credentials, Edge deployment, and migration application require the owner’s approval.
- Previously issued signed résumé and photo URLs can remain usable until their five-minute expiry. Unpublishing and suspension remove public snapshot access and prevent new anonymous signed links.

## Verification

- The 27 existing game and Realm tests passed. The production build includes the PDF worker as an on-demand asset.
- A focused Chromium run used two different publication fixtures in an unauthenticated browser. It confirmed both owner names, content in all seven sections, independent saved progress, the unknown/private route, and the Google and LinkedIn entry choices.
- Local Supabase authorization assertions verified reserved and duplicate usernames, owner and Admin draft boundaries, structured archive publication, résumé visibility, and moderation. Live OAuth exchanges, Gemini processing, and hosted multiplayer acceptance remain pending.

## Hosted integration status

- The linked reference and dry run matched the owner's authorization. Migration history confirms all nine migrations, including the Presence gate, Seeker identity, and résumé authorization and storage changes.
- The hosted catalog confirms the unique username index, RLS on public account and publication tables, Storage objects and Realtime messages, and the expected Presence and résumé policies. The private quota table has no guest or Seeker read privilege. Only the server role can consume the quota.
- The Storage API confirms three private buckets. `ascension-seeker-resumes` accepts only PDF uploads up to 10 MB. Guest API requests could read published snapshots and were denied private profiles, draft preview, and quota access.
- Hosted email/password authentication is enabled with email confirmation. The existing owner is verified, active, and the sole Admin. A password is configured, and the Creator draft RPC accepted the owner's authenticated role in a read-only database check. Google and LinkedIn OIDC are enabled and both reached their provider sign-in screens with the correct Supabase callback. User consent and session completion are pending.
- `online_enabled` remains `false`. A valid test Seeker was denied a Realm seat. Hosted movement between two admitted accounts requires a gated test environment or approved tester-only access.
- The Vercel production domain is `https://ascension-indol-alpha.vercel.app`. Supabase Auth allows the OAuth, invitation, verification, and recovery redirects on this domain and on localhost ports 5173 and 3000. The résumé function allows the same origins. The active Vercel deployment returns 404 on username routes, and the authenticated CLI lists no Production environment variables. The backend and local build work independently of local Docker.
- Two authenticated synthetic Seekers verified username assignment, duplicate rejection, privilege isolation, private owner preview, publishing, and removal of public access after unpublishing. Only the QA records created for these tests were affected. The live résumé request verified authentication and explicit consent handling. Gemini 2.5 Flash returned 404. Gemini 3.5 Flash-Lite extracted the synthetic education, project, and skills. The returned fields were reviewed and saved as a private draft, and the production CORS origin was verified.
- A local Chromium run loaded the hosted synthetic username and rendered its landing and direct portfolio from the published record. The QA record returned to private visibility after the check. Lint, the 27 automated tests, TypeScript, and the production build passed.
