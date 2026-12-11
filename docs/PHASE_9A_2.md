# Phase 9A.2 — Portfolio Privacy and Friends

## Implementation status

The client and pending Supabase migration are implemented locally. Hosted Supabase has not been changed; apply `20261211000100_portfolio_privacy_and_friends.sql` only after migration authorization and review.

## Visibility model

- `public`: readable by anonymous visitors and authenticated users.
- `friends`: readable only by the owner and an accepted, unblocked friendship.
- `private`: readable only by the owner.
- `hidden`: moderation state; it cannot be published by the owner.

Existing `published` profiles migrate to `public`. New profiles remain `private` until publication. `seeker_publications`, résumé objects and portfolio media use the same server-side access predicate; the public route uses `no-store` fetching and an `A Sealed Journey` screen for denied access.

## Friends

The migration adds `friend_requests`, `friendships` and `friend_blocks`, with security-definer lifecycle functions for search, requests, acceptance, cancellation, removal and blocking. Search returns only username, display name, relationship state and online status. Removing or blocking a friend immediately fails the friendship predicate used for portfolio and media reads.

## Known limitations

- Existing downloaded or browser-cached media cannot be revoked retroactively; new reads are authorization-checked and signed for a short lifetime.
- This phase is not deployed and has not completed manual owner testing with four separate account states.
