# Development roadmap

## Phase 0 — Planning and Documentation · Complete

- **Deliverables.** Repository instructions, game design, art direction, narrative, architecture, portfolio schema, roadmap, and root README. All four supplied reference boards were reviewed and mapped to visual targets in the art direction. The proposed stack received an upstream compatibility review.
- **Completion criteria.** All eight documents exist and agree on the gameplay order, seven orb identities, state and save behavior, accessibility, scope, and fact verification. No application, dependency manifest, or dependencies are added.

## Phase 1 — Entrance and Cinematic · Complete

- **Depends on.** Completion of Phase 0 and authorization to begin implementation. Verified portfolio data can arrive in parallel. The schema and placeholders are sufficient for foundation work.
- **Delivered.** The React, TypeScript, and Vite shell uses a relative static base and one lazy WebGL 2 canvas. The landing and courtyard share the procedural palace. The entrance camera moves toward the sealed gate, gold streaks and a soft flash cover the handoff, and the courtyard reveals a third-person view, a gold trail, a marker, and the first objective. Visitors can skip the sequence or use a reduced-motion dissolve. The direct portfolio has its own hash entry, shared typed data, a pending résumé status, and no dependency on renderer availability.
- **Save boundary.** The journey snapshot is versioned and commits `courtyard` only at arrival. Continue and restart use that checkpoint. Motion has its own setting. The arrival HUD identifies the scene as a preview with movement scheduled for Phase 2.
- **Build and browser verification.** Typecheck, lint, five automated tests, and the production build passed. Chromium 158 on Windows exercised the development server and the production build under `/the-ascension/`. Checks covered the landing, entry, skip, save and resume, reduced motion by keyboard, emulated touch, direct portfolio loading without a 3D request, and recovery from unavailable or lost WebGL. The DOM accessibility tree exposed the portfolio heading and section navigation. [Browser captures](../README.md#phase-1-browser-captures)
- **Performance observations.** The compressed production shell is about 69 kB and the deferred 3D chunk is about 243 kB. One measured desktop entry on headless SwiftShader reached arrival in about 3.15 seconds against the 2.45-second timeline. The low graphics tier draws the scene on demand at reduced resolution, uses a composited push during the entry, and switches the camera to the arrival pose during the flash. Physical GPU and phone frame budgets are still unverified. The build reports the uncompressed size of the lazy chunk, and Fiber reports a Three.js clock deprecation in the browser.
- **Device baseline.** Use an Intel Iris Xe class Windows laptop with Chrome or Edge for the integrated-GPU baseline and a Pixel 6a with Chrome and iPhone 12 with Safari for physical touch and browser coverage. The actual profiling pass and assistive-technology verification remain Phase 2 and release work.

## Phase 2 — Playable World · Complete

- **Depends on.** Phase 1 shell, state boundaries, and device matrix.
- **Delivered.** A free-roaming third-person player with keyboard, mouse, and touch controls, articulated locomotion, camera obstruction handling, stairs, and spawn recovery. The courtyard adds geometric relief, carved figures, ruined stone boundaries, a votive altar, instanced rubble, animated braziers, and softer contact shadows. The entry composition and cinematic remain the visual starting point. Guidance recomputes from the current location and confirms guardian proximity without adding an interaction action.
- **Physics decision.** The exterior uses static authored boxes, round obstacles, and stepped supports. A fixed-step capsule motor sweeps those shapes, slides along contact normals, and applies gravity. The damped camera uses segment sweeps against the same solid layout. Phase 2 retains the existing package versions and uses the browser’s rendering and timing APIs. [Technical details](TECHNICAL_ARCHITECTURE.md#phase-2-courtyard-runtime)
- **Completion criteria.** Verify free movement, normalized diagonals, sprint, stairs, sealed-gate and exterior collision, camera clearance, invalid-position recovery, the guidance route, mobile controls, and Phase 1 regressions. Capture the playable exterior. Confirm that the guardian destination is reachable and that save and resume restore the defined courtyard spawn.
- **Verification.** Typecheck, lint, 14 automated tests, and the production build passed. Chromium automation exercised keyboard and mouse movement, stair and door traversal limits, statue, rock, and wall contacts, camera clearance, spawn recovery, guidance, emulated touch movement and sprint, resume, reduced motion, and WebGL fallback. The development collider overlay rendered. A separate production smoke test under `/the-ascension/` checked the entrance, real movement, and direct portfolio loading. [Screenshots and recording](../README.md#phase-2-gameplay-captures)
- **Performance and scope.** The compressed shell is about 72 kB and the deferred 3D chunk is about 252 kB. A moving sample at 1100 × 700 used 57 draw calls and about 157,000 triangles. Headless SwiftShader stuttered during active movement, with a p95 frame callback interval of about 750 ms in a short sample. This leaves the integrated-GPU and phone performance budgets unverified. The build still reports the size of the uncompressed lazy chunk, and Fiber emits a Three.js clock deprecation in the console. The reference boards depict denser relief, more complex atmosphere, and populated approaches. Phase 2 focuses on the explorable stone exterior and the guardian destination.

Phase 2.1 was skipped by the owner. Consolidated character, environment, animation, and lighting refinements are tracked in Phase 9.

## Phase 3 — Ancient Guardian · Complete

- **Depends on.** Phase 2 movement, camera ownership, scene scale, and interaction zones.
- **Delivered.** Procedural Ancient Guardian, six approved dialogue lines, keyboard and touch interaction, a short blessing, and explicit door opening. The sealed collider changes to the open-leaf collision layout after the opening completes. The vestibule is walkable and bounded. The trail guides the visitor to the guardian, the gate, and through the opened doorway. E is reserved for interaction and Q/T now turn the camera.
- **Progression.** Version-two saves preserve the completed conversation and granted permission as one milestone, followed by the open gate and palace entry. Continue restores the correct gate state and a safe spawn. Skipping the conversation grants permission. Esc closes the conversation early and revisiting after permission skips the blessing.
- **Verification.** Lint, type checking, 17 automated tests, and the production build passed. A focused Chromium smoke test covered movement, dialogue reveal and continue, skip and repeat dialogue, permission, sealed and open collision, palace entry, saved-state restoration, and direct portfolio access. [Two browser captures](../README.md#phase-3-browser-captures)

## Phase 4 — Sacred Chamber · Complete

- **Delivered.** Circular chamber with collision, seven rising pedestals with distinct orbs and symbols, a dormant altar, and a skippable first-entry reveal with reduced motion. The obstacle-aware trail leads to a nearby orb, and any orb can be approached for a preview. The HUD displays **Essences Awakened: 0/7**.
- **Progression.** Version-three saves record discovery and reveal completion separately. Continuing restores a safe chamber entrance with settled pillars and an open palace gate.
- **Verification.** Lint, TypeScript, 19 automated tests, and the production build passed. The focused Chromium smoke test covered the open doorway, first-entry reveal, seven colors and prompts, navigation, collisions, previews, checkpoint restoration, direct portfolio access, and the WebGL fallback. [Chamber overview](../README.md#phase-4-browser-capture)

## Phase 5 — Orb Awakening and Portfolio Integration · Complete

- **Depends on.** Phase 4 chamber, orb interaction, and reveal checkpoints.
- **Deliverables.** Seven Sacred Archives and individual project details, a shared local content provider, skippable essence transfer, seven independent body accents, save migration, and altar approach after the seventh claim.
- **Completion criteria.** Verify claims in any order, interrupted and skipped transfer, replayable archives, the direct portfolio and WebGL fallback, persistent independent colors, and altar guidance at 7/7.
- **Verification.** Lint, TypeScript, 21 automated tests, and the production build passed. The focused Chromium smoke test exercised the seven archives, project details and links, closing without claiming, a stationary full transfer, skipped and reduced-motion transfers, save recovery, body and altar colors, 7/7 guidance, altar collision, and the direct portfolio without WebGL.

## Phase 6 — Final Ascension and Professional Summary · Owner-approved

- **Delivered.** The seventh claim charges the altar. **Unlock Full Potential** starts a skippable 13.6-second ceremony with a stationary horizontal pose, levitation, seven energy streams, and procedural celestial armor. A reduced-motion path leads to the same completed state.
- **Delivered.** The professional summary includes a 360-degree Master viewer on the live journey canvas. The independent full portfolio opens directly into textured archives with seven animated 2.5D orb links. Both use the shared content provider. **Continue Exploring** preserves the armored Master, and the guardian has a two-line post-Ascension dialogue.
- **Persistence.** Version-five saves commit Ascension when the altar is activated. Resume presents the settled Master from a safe chamber spawn. Confirmed restart resets the journey and preserves motion preferences.
- **Verification.** Lint, TypeScript, 23 automated tests, and the production build passed. Desktop and mobile Chromium checks covered the altar gate, completion and save recovery, Master rotation, reduced motion, the illustrated portfolio cards, and the WebGL fallback. [Professional summary capture](phase-6-previews/portfolio-dashboard.png)

## Phase 7 — Supabase Backend and Creator Dashboard · Hosted schema applied

- **Deliverables.** Secure authentication, server-enforced creator permissions, content CRUD, project management, media and certificate management, résumé management, and draft, preview, and publish workflows.
- **Tracking.** [Backend implementation and acceptance checklist](BACKEND_IMPLEMENTATION.md)

## Phase 8 — Hidden Key of Realms and Hybrid Multiplayer · Locally verified

- **Deliverables.** Preserve the default solo portfolio. A key beneath an ordinary courtyard rock unlocks an optional online mode in the same courtyard. Support visitor registration, authenticated editable professional profiles, real-time online movement, offline visitor NPCs, independent portfolio progression, privacy, moderation, and server-enforced access controls.
- **Release gate.** The private Presence migration is applied. Disable public Realtime access and verify two Seeker accounts before enabling the hosted Realm. [Backend implementation and acceptance checklist](BACKEND_IMPLEMENTATION.md)

## Phase 8.1 — Personalized Realms and AI Onboarding · Hosted migrations applied

- **Deliverables.** Verified Seeker identities, published username routes that reuse the seven-orb journey, owner draft previews, independent browser saves, compact Realm controls, and consent-based résumé autofill.
- **Release gate.** Configure Google and LinkedIn OIDC, disable public Realtime access, configure Gemini and deploy the résumé function, and verify hosted callbacks and multiplayer before activation. [Phase 8.1 architecture and setup](PHASE_8_1.md)

## Phase 8.4 — Seeker Studio and Résumé Autofill · Local refinement

- **Scope.** The authenticated Online Realm HUD opens a full-screen Seeker Studio with section-by-section editing, draft progress, avatar preview, and structured résumé review. Published username journeys stay solo. [Studio implementation and acceptance](PHASE_8_4.md)
- **Release gate.** Apply the Studio migration and deploy the revised Edge Function and frontend only after approval. Keep public Realm entry disabled until the owner approves it.

## Phase 9 — Consolidated Patchwork, Audio, Optimization, Testing and Deployment · Planned

- **Deliverables.** Refine procedural characters and environments, including the guardian, add approved audio, tune rendering budgets, verify browser, keyboard, touch, and screen reader support, and publish the static release.
- **World polish pass.** Added fluted stonework, bronze door fittings, stepped cupolas, valley waterfalls, a vaulted Sacred Chamber, orb reflections and colored lighting, woven costumes, and more detailed character models. The **Sound** control enables procedural courtyard, passage, and chamber ambience and milestone cues.
- **Cinematic restoration.** The entry push runs on new and resumed journeys in full-motion mode. Door motion, the pillar reveal, orb transfer, and final Ascension use bounded rendered-frame progress. Interrupted pillar reveals restart, and a completed Master can replay Ascension from the summary.
- **Verification.** Lint, TypeScript, 24 automated tests, and the production build passed. Chromium 158 on Windows with SwiftShader rendered the intermediate states of all five cinematics at 1152 × 768. A 390 × 844 touch viewport exercised reduced-motion replay. Browser checks also covered sound opt-in, chamber crossfade, mute, and direct portfolio access. Frame pacing on physical GPUs and phones remains unmeasured.

## Open decisions and risks

| Item | Impact and milestone |
| --- | --- |
| Portfolio facts and destinations | Confirm the academic and credential records, team-reported figures, project contributions, and approved résumé and media before release. [Verification checklist](PORTFOLIO_CONTENT.md#verification-before-deployment) |
| Target devices and hosting | The Phase 1 build uses relative assets and hash navigation. The final host and physical device measurements remain open. iOS Safari and low-end GPUs can constrain WASM startup, transparency, and rendering quality. |
| Procedural visual complexity | Stone relief and cloak animation could inflate geometry or CPU cost. Prototype silhouette and stone profiles in Phase 2, with capture review before producing all motifs. Prioritize scale, legibility, and atmosphere within the budgets. |
| Scene and animation tooling | The entrance uses the browser and Three.js animation loop. The exterior uses an authored static collision solver. Revisit Rapier if later scenes require moving collision objects. Consider GSAP when another cinematic benefits from a timeline. |
| Audio performance | Opt-in Web Audio crossfades wind, water, drones, and reverberation by location. The sound preference persists. Hidden tabs suspend their audio context. Voice casting and recording remain open creative decisions. |
| Save portability | Progress belongs to the current browser and origin. Clearing storage or changing browser loses access to the save. Handle denial gracefully and verify the one-active-tab recovery behavior. |

The controlled Phase 8.3 frontend is deployed. Public Online Realm activation and the Phase 8.4 release await owner approval.
