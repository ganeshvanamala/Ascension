# Controlled production release

The release targets `ganeshvanamalas-projects/ascension` at `https://ascension-indol-alpha.vercel.app/` and Supabase project `mbvdfkjgscfjijdsxhjp`. The frontend needs the two public Vercel Production variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Restricted Realm acceptance

Public Realm availability remains off. A database-only tester grant permits one active, verified account to enter until its expiry. Maintenance takes precedence. Grants expire within four hours, are invisible to clients, and use Auth UUIDs. The account UI reads only its own entry decision. Existing Realtime row policies still require a valid seat and limit movement Broadcast writes to the sender's own topic. Server-side leases cannot outlast a tester grant. The roster excludes expired or revoked access.

An authorized database operator grants access only after verifying the account's identity and sets a short expiry. After acceptance, the operator revokes the grants and removes their Realm leases. Realtime authorization can be cached for an open connection. The browser also retires players when they disappear from the authorized roster. Keep public Realtime channels disabled.

## Owner consent

Use a separate browser profile for each provider and open `https://ascension-indol-alpha.vercel.app/?auth=oauth`. Select **Continue with Google** or **Continue with LinkedIn** and complete that provider's sign-in and consent. The app should return to the production origin. A verified account without a username should see **Create Your Seeker Identity**. Choose a unique username and continue. Returning accounts should skip identity creation. Completing either provider with the same verified email may link to the same Supabase account, so it does not count as two distinct multiplayer identities.
