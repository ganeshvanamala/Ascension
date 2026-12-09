# The Ascension — From Learner to Master

An interactive 3D portfolio for **Ganesh Vanamala**. The visitor begins as a faceless shadow outside an ancient palace. A guardian opens the way to a sacred chamber, where seven orbs represent different parts of the portfolio.

Visitors can also open the portfolio directly. The same professional content is available in an accessible, non-3D view, and the résumé is accessible without completing the journey once an approved file is supplied.

## Development status

Phase 6, **Final Ascension and Professional Summary**, completes the journey. At 7/7, follow the trail to the central altar and select **Unlock Full Potential**. The ceremony reveals the golden Master and opens the professional summary, where you can rotate the character through 360 degrees. **Continue Exploring** returns to the chamber, and **View Professional Summary** reopens the dashboard. The direct portfolio opens into its own archive with seven animated orb links and the same shared content.

**Replay Ascension** in the professional summary repeats the final ceremony with the current save. Use **Motion** to select full cinematics, a reduced-motion version, or the system preference. **Sound** enables the optional courtyard, passage, and chamber ambience.

Phases 7 and 8 add the Supabase-backed Creator's Sanctum, Seeker profiles, and the optional Online Realm in the existing courtyard. The local fallback remains available without an account. [Backend checklist, schema, and release steps](docs/BACKEND_IMPLEMENTATION.md)

Phase 8.1 adds published Seeker journeys at `/<username>`, private draft previews, and optional résumé autofill. [Phase 8.1 setup and release checks](docs/PHASE_8_1.md)

### Run locally

Use Node.js 22.13 or later in the Node 22 series, or Node 24 LTS. Exact packages are pinned in `package.json` and `package-lock.json`.

```sh
npm ci
npm run dev
```

Open `http://localhost:5173/` or the address printed by Vite. Open `/#portfolio` directly for the illustrated portfolio with CSS 3D effects, which runs independently of WebGL. If PowerShell blocks the `npm.ps1` shim, use `npm.cmd` with the same arguments.

| Input | Controls |
| --- | --- |
| Keyboard | WASD or arrows move relative to the camera. Hold Shift to sprint. Q and T turn the camera, and R and F tilt it. E activates the interaction in view and advances or reveals dialogue. |
| Mouse | Drag the scene to orbit. Click an interaction prompt or a dialogue control. |
| Touch | Move with the joystick, drag the scene to look, and tap **Run** to toggle sprint. Tap the active interaction prompt to speak, open the door, or view an orb archive. **Direction buttons** exposes tap controls for movement and camera. |

The versioned save records guardian permission, door opening, chamber milestones, claimed essence IDs, and Ascension completion. The altar saves completion when its interaction begins. A skipped or interrupted ceremony resumes as the Master with the summary available. **Continue Journey** restores a safe chamber position, and confirmed restart clears journey progress while retaining motion preferences.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

In development, append `?colliders=1` to see the collision shapes. The browser suite runs with `node tests/browser-world.mjs` against the dev server and a headless Chromium session with local DevTools on port 9227. Override the defaults with `ASCENSION_TEST_URL` and `ASCENSION_BROWSER` as needed.

### Portfolio and art status

The direct portfolio and Sacred Archives share a typed content provider. CodeFora and KampusKart use their public project documentation. KampusKart milestones are labeled as team-reported. The résumé, screenshots, and certificate previews become available when approved assets are supplied. [Content verification](docs/PORTFOLIO_CONTENT.md)

The palace and figures are built from procedural stone profiles, layered arches, seeded surface textures, and sculpted forms. The playable exterior adds engraved panels, broken colonnades, a votive altar, rubble, and lit braziers. The reference boards inform the lighting, composition, silhouette, and navigation. The current interpretation uses simpler carvings, garment folds, and mountain silhouettes. Warm local glow, layered haze, and contact shadows give the route depth.

### Phase 4 browser capture

- [Sacred Chamber overview](docs/phase-4-previews/sacred-chamber.png), captured in desktop Chromium at 1380 × 730.

### Phase 3 browser captures

- [Guardian conversation](docs/phase-3-previews/guardian-conversation.png) · [Open palace doorway](docs/phase-3-previews/open-palace-doorway.png)

### Phase 2 gameplay captures

- Desktop at 1100 × 700. [Courtyard approach](docs/phase-2-previews/approach.png) · [Sealed gate](docs/phase-2-previews/sealed-gate.png) · [Western cloister](docs/phase-2-previews/western-cloister.png) · [Landing regression](docs/phase-2-previews/landing-regression.png)
- Emulated mobile at 390 × 844. [Courtyard with touch controls](docs/phase-2-previews/mobile-courtyard.png)
- [Short gameplay recording](docs/phase-2-previews/courtyard-walkthrough.mp4) from headless Chromium. The clip preserves the timing of the software-rendered capture.

### Phase 1 browser captures

- Desktop at 1440 × 900. [Landing](docs/phase-1-previews/phase1-landing.png) · [Palace arrival](docs/phase-1-previews/phase1-arrival.png) · [Direct portfolio](docs/phase-1-previews/phase1-portfolio.png)
- Emulated mobile at 390 × 844. [Landing](docs/phase-1-previews/phase1-mobile-landing.png) · [Palace arrival](docs/phase-1-previews/phase1-mobile-arrival.png)

## Planned stack

React, TypeScript, and Vite provide the static application shell. Three.js and React Three Fiber render procedural scenes and GLSL effects. Zustand and `localStorage` support progression and motion preferences. Phase 2 retains the Phase 1 package versions and implements the courtyard with authored static colliders. The preview runs without a backend. See the [technical architecture](docs/TECHNICAL_ARCHITECTURE.md#phase-2-courtyard-runtime) for the collision and camera design.

## Project documents

| Document | Scope |
| --- | --- |
| [Development instructions](AGENTS.md) | Creative constraints, coding standards, and completion checks |
| [Game design](docs/GAME_DESIGN.md) | Journey, controls, progression, and acceptance criteria |
| [Art direction](docs/ART_DIRECTION.md) | Composition, procedural modelling, materials, characters, and effects |
| [Story and dialogue](docs/STORY_AND_DIALOGUE.md) | Opening, guardian script, seven orb texts, and finale |
| [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md) | Stack, module boundaries, saves, fallback, accessibility, and testing |
| [Portfolio content](docs/PORTFOLIO_CONTENT.md) | Shared schema, named projects, and verification requirements |
| [Development roadmap](docs/DEVELOPMENT_ROADMAP.md) | Phase dependencies, verification, and readiness |
