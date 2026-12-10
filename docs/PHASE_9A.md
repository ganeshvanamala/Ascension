# Phase 9A: Character and animation overhaul

## Implemented

- The learner keeps the faceless black silhouette and existing seven-region essence materials. The procedural rig continues to use sculpted lofts, a recessed hood, layered mantle, pleated cloak and fitted master armor.
- Learner movement retains the authoritative player motor. Visual gait now blends idle breathing, opposing arm and leg swing, elbow and knee articulation, running lean, and cloak deformation from velocity and travel distance.
- Realm avatars reuse the same rig and now use separate arm, elbow, thigh and shin joints for smoother idle, walk and run motion. Remote positions remain interpolated from network packets.
- The master armor and awakening material path remain unchanged, including the seven exact essence colors and final celestial armor reveal.

## Patchwork review

P01 anatomy and silhouette use the existing procedural sculpted rig and layered joins.

P02 cloak motion uses bounded vertex deformation on the learner cloak and restrained mantle movement on Realm avatars. Shared remote geometry is not mutated per avatar.

P03 locomotion uses the existing authoritative pose and velocity. Visual joints do not write player position, collision state, stair traversal or camera state.

## Verification

- `npm run lint` passed after the animation change.
- `npm run test` and `npm run build` are the existing release checks for this workspace and should be run before manual acceptance.
- Full browser capture and manual visual acceptance remain pending. Review the learner from front, side and rear views, then inspect a partial awakening, the fully awakened Master, and a Realm avatar on desktop and mobile.

Phase 9B remains unopened. This phase does not change the backend, authentication, database schema, portfolio content, AI résumé extraction, environment, guardian or audio.
