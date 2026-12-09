# Technical architecture

## Runtime and compatibility

Serve an original, static client application. Keep the HTML shell and direct portfolio independent of the 3D and physics bundles. Use one WebGL 2 canvas for the journey. Keep all initial-version data, portfolio content, and optional résumé on the static origin. External professional links and contact actions use verified destinations. The journey requires no backend.

This is a pre-install compatibility review as of 8 December 2026. Versions below identify a candidate family and its constraints. Phase 1 selects exact releases and verifies the resolved graph. No package installation or runtime compatibility testing took place in Phase 0.

| Technology | Decision and compatibility |
| --- | --- |
| React, React DOM, TypeScript, Vite | Use React and React DOM at a matching React 19 version accepted by the selected renderer. Start from Vite’s React TypeScript template in Phase 1. The machine has Node `22.20.0`, above the Vite guide’s `22.12+` minimum for Node 22. Choose a maintained Node LTS patch that meets the selected Vite and React plugin engines. Run the TypeScript compiler separately because Vite transpiles without checking types. [Vite getting started](https://vite.dev/guide/), [Vite TypeScript notes](https://vite.dev/guide/features.html#typescript), [Node release schedule](https://nodejs.org/en/about/previous-releases) |
| Three.js and React Three Fiber | Use Fiber 9 with React 19, checking its narrower peer constraints. For example, Fiber 9.8.0 declares `>=19 <19.4` for React and React DOM and `>=0.156` for Three. Select one Three build across the graph and a corresponding `@types/three` release. Current `WebGLRenderer` uses WebGL 2. [Fiber installation](https://r3f.docs.pmnd.rs/getting-started/installation), [Fiber 9.8.0 manifest](https://github.com/pmndrs/react-three-fiber/blob/v9.8.0/packages/fiber/package.json), [Three.js renderer documentation](https://threejs.org/docs/pages/WebGLRenderer) |
| Drei | Optional. The 10.7.6 tag declares Fiber 9, React 19, React DOM 19, and Three `>=0.159`, which overlaps the candidate renderer. Adopt selected helpers only if they remove meaningful scene code and keep the chunk budget. [Drei 10.7.6 manifest](https://github.com/pmndrs/drei/blob/v10.7.6/package.json) |
| Rapier | Prototype the movement adapter with simple colliders in Phase 2. Rapier’s React integration v2 targets React 19 and Fiber 9. Project metadata lists Fiber `^9.0.4` and Three `>=0.159.0`. Verify the actual published version, WASM startup on the static host, and Safari/mobile behavior before adoption. If simple collision handles the authored spaces, retain it. [Rapier integration documentation](https://github.com/pmndrs/react-three-rapier/tree/main/packages/react-three-rapier), [Rapier package manifest](https://github.com/pmndrs/react-three-rapier/blob/main/packages/react-three-rapier/package.json) |
| Zustand and `localStorage` | Use Zustand 5 for discrete journey and settings state. Its persist middleware supports versioning and migration. Use a storage adapter to catch access and write failures, normalize loaded data, and limit serialized fields. [Zustand persist documentation](https://zustand.docs.pmnd.rs/reference/middlewares/persist) |
| GSAP and GLSL | Use small CSS or browser animation APIs for simple DOM effects. Consider GSAP core when a multi-object cinematic benefits from a timeline, including cancellation and motion preference handling. Use small GLSL effects inside Three’s material system where they outperform or materially improve built-in materials. Keep a standard material or simpler effect available per tier. [GSAP matchMedia documentation](https://gsap.com/docs/v3/GSAP/gsap.matchMedia%28%29/) |

Before each installation phase, compare the exact registry `engines` and `peerDependencies` for the version candidates, including the Vite React plugin, TypeScript and type definitions, and any added tools. Verify a single React, React DOM, and Three version in the resulting dependency tree, preserve the lockfile, and run typecheck, production build, and a browser smoke test against the intended static base path. Add the optional packages at the phase that exercises them. Before accepting any 3D change, smoke test WebGL 2 on the baseline laptop and on the baseline mobile browsers.

## Module and scene boundaries

| Proposed module | Responsibility |
| --- | --- |
| `app/` | `AppShell`, `Landing`, the portfolio view entry, settings, and error recovery. Selects views and owns top-level focus. The static landing and a shareable `#portfolio` entry are available without requesting 3D chunks. |
| `portfolio/` | Typed records and content validators, `PortfolioSection`, `PortfolioSummary`, and professional links. Supplies the direct view, journey summary, and `OrbPanel` from the same content. |
| `journey/` | Checkpoints, action guards, objective selection, interaction rules, store selectors, and the save adapter. Keep domain rules independent of React and the renderer. |
| `world/` | `JourneyCanvas`, `SceneDirector`, courtyard and chamber scene groups, optional landing stage, camera rig, scene layout, colliders, and interaction volume definitions. Scene groups are created or warmed as needed and disposed when no longer reachable during the current run. |
| `controls/` | A shared movement and look intent from keyboard, pointer, or touch. The player motor owns transform updates and collision response. Only the controller consumes continuous input. |
| `presentation/` | `JourneyHUD`, `GuardianDialog`, `OrbPanel`, tutorial, motion variants, cinematic director, procedural builders, and original audio cues. Shared seeds and presets let the world reuse resources. Portfolio and objective text live in the DOM. |

The landing’s DOM shell paints first and can offer a stylized CSS still before an optional procedural establishing view. Automatic preview, if retained, starts after the shell is interactive and stays unloaded for direct portfolio entry and reduced-motion by default. On **Enter the Journey**, reuse a ready canvas or load the minimum journey scene. The director holds an intentional transition frame until the camera, controls, and walkable courtyard are ready. Prepare the chamber near the door sequence and keep a visible loading state if preparation takes longer. Within a journey, retain one canvas and one camera rig with explicit handoffs between player and cinematic ownership. The camera director discards stale callbacks on unmount or skip. A failed chunk, scene initialization, or persistent WebGL context loss returns the visitor to the non-3D view with **Try 3D Again** available on demand.

Scene definitions supply a spawn and camera pose per checkpoint, simple walk surfaces and collision proxies, and persistent IDs for interaction targets. Use a kinematic capsule with a fixed-step motor for grounded controls. Derive interactable candidates from volume membership and current journey state. A camera clearance probe can use the same collision geometry. Keep input samples, frame transforms, and animation progress in refs or engine objects. Publish discrete interaction target changes and progress through narrow store selectors. Pause the simulation when the page is hidden and clear held inputs on blur, cancellation, and UI handoffs.

## Progression and persistence

Phase 8.1 resolves the published owner before the journey mounts. Public Seeker progress uses `ascension.journey.<owner-id>`. Private preview has a separate key, and the original portfolio retains the legacy key. [Personalized realm architecture](PHASE_8_1.md)

The store maintains one canonical, versioned journey snapshot with `checkpoint`, `claimedOrbIds`, and `tutorialCompleted`. Store preferences separately with `audioEnabled`, `subtitlesEnabled`, and `motionPreference` (`system`, `reduced`, or `full`). Default to audio off, subtitles on, and system motion. Use separate namespaced storage keys such as `ascension.journey` and `ascension.settings` and persist only validated snapshots. Keep current dialogue line, modal, active target, camera pose, computed orb palette, and animation time in memory.

| Transition | Commit and recovery contract |
| --- | --- |
| Entry | Commit `courtyard` only when the world is ready. An interrupted initial load leaves `new`. |
| Guardian dialogue | Commit `guardian-briefed` on the first **Finish Dialogue** or **Skip Dialogue** and play the blessing once. An early exit keeps the prior checkpoint. Reload during the blessing preserves permission with the gate closed. |
| Doors | Commit `doors-open` after the doorway is passable. Closing the page earlier retains `guardian-briefed`. Resume sets door geometry and colliders directly from the checkpoint. |
| Vestibule | Commit `palace-entered` on crossing the open gate from outside. Resume at a safe vestibule spawn. |
| Chamber | Commit `chamber` at the inner threshold and save `chamberRevealed` when the cinematic finishes or is skipped. Continue from a safe chamber spawn with settled pillars after completion. An interrupted reveal restarts from that spawn. |
| Orb claim | Accept only an unclaimed, canonical ID from the currently open eligible panel. Save the new collection before playing the transfer. A second activation is a no-op. Resume reconstructs every earned accent. |
| Altar | Accept only in the altar zone with seven unique IDs and no active blocking sequence. Commit `ascensionCompleted` on activation and open the summary after the cinematic, skip, or reload. The summary can replay the same cinematic without touching the save. |
| Restart | After confirmation, close transient UI and cancel scene work, reset the entire journey snapshot to `new`, and retain the independent preferences. Return to landing with **Enter the Journey**. |

Hydrate and validate before offering **Continue Journey**. Normalize duplicate and unknown orb IDs, discard claims before `chamber`, and restore an `awakened` save missing any claim to `chamber`. Migrate supported older versions explicitly. For unsupported or corrupt saves show a recovery message and use a fresh in-memory state. Preserve an unfamiliar newer save until the visitor chooses to replace it. Catch disabled storage or quota errors, keep the session working in memory, and tell the visitor when this run cannot be resumed after closing. Write only at milestone or preference changes. Treat the browser and origin as the save boundary, with a single active journey tab as the supported model. Detect a changed journey snapshot from another tab and ask the stale tab to reload before making further durable changes. Simultaneous writes remain subject to browser last-write behavior.

Cinematic finish, skip, and reduced-motion paths use the same idempotent completion action. The action checks the current phase and pending transition token so a late callback cannot advance a restarted or switched session. On renderer failure, preserve the durable snapshot and cancel transient work. The direct portfolio can be opened without modifying the snapshot. Resume from its world checkpoint when the visitor returns.

## Phase 2 courtyard runtime

- **Motor and physics.** `src/world/courtyard.ts` defines static collision shapes and raised surfaces. The motor uses a 120 Hz fixed step with bounded catch-up. It sweeps the horizontal cross-section of a standing capsule against expanded boxes and round obstacles, removes inward components to slide along surfaces, resolves individual treads and walkable kerbs using a maximum step height, and applies gravity before grounding on the next support. Boxes have conservative corner clearances. The reachable world is enclosed by the palace, terrain, ruined walls, and a few perimeter safety shapes. Invalid positions recover to the courtyard spawn. Version-one saves retain the checkpoint and an optional movement-tutorial flag. Transforms and guardian proximity are session state.
- **Dependency selection.** Rapier’s kinematic character controller offers capsule sweeps, autostep, and ground snapping. The courtyard uses static authored shapes and no dynamic rigid bodies, so the lightweight solver also serves the camera and guidance without a WASM startup or an additional package. Reassess the choice if a later phase introduces moving physics objects. [Rapier reference](https://rapier.rs/docs/user_guides/javascript/character_controller/)
- **Camera and input.** Camera-relative intent combines keyboard state, pointer orbit, and the analog touch stick. Collision shortens the boom toward its follow anchor immediately and restores distance with damping. The cinematic owns the camera through arrival, then hands it to the follow rig. Input clears on blur, tab hiding, and control changes. Positions and procedural poses remain outside React state.
- **Guidance.** A cached grid routes back to the guardian through connected walkable cells. A direct line is used when clear and route segments are pruned with the same occupancy and step rules as the motor. The trail is redrawn when the visitor moves far enough to change its starting segment. The HUD reports arrival and displays an inactivity hint. `?colliders=1` draws collision proxies in development.

## Phase 4 chamber runtime

- `src/world/chamber.ts` defines the room, angled wall segments, solid columns, pedestal approaches, and the dormant altar. Player sweeps, camera clearance, and grid navigation use the same layout. The trail updates as the visitor explores and can route around the altar.
- `src/scenes/SacredChamber.tsx` renders that layout and uses the reveal timeline for the floor light, rising pedestals, and staggered orbs. The seven section names, colors, and symbols live in `src/content/essences.ts`.
- `src/scenes/SacredOrb.tsx` uses a shared ring mesh and a procedural surface shader for reflections and colored energy filaments. Reduced motion keeps the surface and rings still.
- Journey save version 3 adds the chamber checkpoint and reveal completion flag. Version 1 and 2 saves remain readable. The restore position derives from the checkpoint.

## Phase 5 archives and essence claims

- `src/content/portfolio.ts` supplies a typed local provider for the archives and the non-3D portfolio. `src/ui/PortfolioSection.tsx` renders the same content in both entry points. It exposes a project detail state within the Projects section and shows approved media only when provided.
- Journey save version 4 stores canonical `claimedOrbIds` after an eligible claim and before the transfer. Version 1–3 snapshots still load. On restore, the claim set supplies the body accents, pedestal completion, altar glyphs, and guidance destination. The active archive and transfer timeline live in memory. A confirmed restart clears the claim set.
- `src/world/awakening.ts` maps each essence to one body region. The animation uses the existing rig pose as the transfer target. The actor’s world position remains locked, and camera moves use the room colliders. The avatar materials use local surface coordinates for persistent region effects, including separate torso and waist masks and a dark face.
- The route skips claimed orbs and points to the altar when the complete set is acquired. The altar core and activation belong to Phase 6.

## Phase 6 Ascension and dashboard

- Version five saves `ascensionCompleted` alongside the seven validated IDs when the completed altar interaction begins. Normal completion and skip share the same summary transition. A reload restores the settled Master and opens the summary at the safe altar approach.
- The entrance uses a composited push on the software graphics tier and a live camera move on standard graphics. Interactive cinematics advance from rendered frames and cap progress across a stalled frame. Hidden tabs pause the clocks. The final title, lighting, and animation share the render timeline.
- The cinematic applies lift only to the rendered avatar. The movement motor and collision capsule stay grounded. The scene reuses the camera and the existing articulated rig for the layered procedural armor. Seven bounded ribbon meshes handle the altar charge and summoning.
- The summary displays the live journey canvas. On narrow layouts the canvas follows the bounds of the preview panel. The preview rotates the rendered Master without changing the player pose or creating another WebGL context. The direct portfolio uses CSS miniature orbs, and both views reuse the same portfolio renderer and provider.

## Accessibility and fallbacks

- Use a semantic heading structure, native links and buttons, visible focus, keyboard-operable settings and dialogue, and labeled dialogs with managed entry and return focus. Offer **View Portfolio** from the landing and pause menu and surface the résumé independently of game progress when a PDF is approved. The canvas carries decorative presentation while the DOM conveys actionable information and state.
- Target WCAG 2.2 AA for the DOM portfolio and controls. Verify keyboard access, 200% zoom and narrow-view reflow, contrast, focus visibility, and usable tap targets. Use a 44 CSS px design target for primary touch controls. Provide text and symbols for all seven colors, visible objectives, and a polite live region for major progress changes. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Use the OS reduced-motion preference by default and make the setting reachable from landing. Replace large camera moves, flash, ribbons, and staggered world motion with static targets and short fades or cuts. Keep outcomes, button names, and reading order consistent. Test switching the setting during a run.
- Play procedural ambient sound and event cues only after an opt-in user gesture. Suspend audio when the tab is hidden and preserve captions, user-paced guardian lines, and the transcript. Any future voice performance must use the same line IDs. No reading or navigation step depends on an audio cue.
- Handle unsupported WebGL, context loss, and renderer initialization or chunk errors at the shell boundary. Present the direct portfolio and transcript with a short status and optional retry. Non-3D visitors can access all published portfolio entries and verified professional links irrespective of save state.

## Performance budgets

Treat these as provisional phase targets. Establish exact device models and browser versions in Phase 1, then validate them with real hardware in Phase 2. Start with an ordinary integrated-GPU Windows laptop and a mid-range mobile device. Test touch and WebGL on Android Chrome and iOS Safari as well as desktop Chrome/Edge, Firefox, and Safari when available.

| Metric | Target and measurement |
| --- | --- |
| Initial shell | Up to 200 KiB compressed first-load transfer for shell JS, CSS, portfolio data, and initial fonts. Measure a cold load of the landing and direct portfolio in the production build. The direct entry requests no journey or physics chunks. |
| Initial 3D entry | Up to 1.25 MiB compressed additional transfer through controllable courtyard, including WASM if adopted. Target control within 4 seconds of entry on the baseline laptop at 10 Mbps and 80 ms latency, with visible loading feedback when needed. Measure cold and repeat entries separately. |
| Sustained play | On the baseline laptop target median frame time ≤16.7 ms and p95 ≤22.2 ms. On the baseline phone at low quality target p95 ≤33.3 ms. Capture walking, turning, door opening, and the chamber at 7 of 7 across representative 30-second samples. Record viewport, device pixel ratio, and quality tier. |
| Scene starting limits | At low quality start near 120 draw calls, 200k visible triangles, one directional shadow map up to 1024 px, and DPR capped at 1.25. Measure the busiest frame, including relevant render passes, before raising a limit. |

Keep generated surfaces compact and reuse geometry and material instances. Warm the next scene or shader before each reveal when it fits the loading budget. Use seeded instancing for repeated ornaments, distance culling, simple colliders, bounded particles, and a limited number of additive layers. Lower DPR and expensive effects before reducing silhouette or guidance clarity. Change tiers with hysteresis and keep a manual low-quality option. Compare resource counts across repeated entry and exit to diagnose leaks, then inspect heap or GPU instrumentation where supported.

## Testing strategy

| Level | Scope |
| --- | --- |
| Pure domain and storage | Check legal and illegal transitions, all-seven set membership, duplicate claims, ordered milestones, corrupt and migrated saves, storage denial, restart, interrupted transitions, and protection from stale callbacks. |
| UI integration | Check dialog focus and keyboard behavior, settings changes, touch intent reset, verified and missing links, and journey-independent accessibility of the portfolio. |
| Browser end to end | Run the entire standard journey, two orb orders, resume checkpoints, skipped and reduced-motion transitions, no WebGL, and context loss. Test keyboard and representative real-device touch. Verify direct portfolio remains loaded independently of the 3D dependency graph. |
| Visual and manual | Capture every major beat named in [art direction](ART_DIRECTION.md#reference-and-visual-review) and check low-tier composition, clipping, motion, captions, screen reader announcements, zoom, and device performance. Browser automation complements real GPU and assistive-technology checks. |

Select the smallest testing toolchain that supports these checks during implementation. Keep a production build, strict typecheck, lint, and focused regression tests in the implementation phase gates. Record observed browser and hardware limitations in the release documentation.
