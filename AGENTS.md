# Development instructions for The Ascension

This file applies throughout `ganesh_vanamala_portfolio`. The [development roadmap](docs/DEVELOPMENT_ROADMAP.md) defines the active phase and its completion criteria. Phase 0 permits documentation edits only. Wait for authorization to start Phase 1 before scaffolding, adding application code, or installing dependencies.

## Creative requirements

- Build an original third-person mythical adventure around Ganesh Vanamala’s professional portfolio. Follow the sequence and seven fixed orb identities in the [game design](docs/GAME_DESIGN.md). Discuss any change to the premise, progression, or visual identity with the project owner before implementing it.
- Keep the protagonist a black, faceless shadow humanoid in a flowing cloak. Add earned color through magical energy around the silhouette, including during the final awakening. Give other characters their own colored magical presence.
- Create geometry, materials, textures, and animations programmatically. Use sculptural stone, carved forms, architectural scale, warm cinematic light, fog, and restrained particles. The [art direction](docs/ART_DIRECTION.md) defines composition and visual review. Exclude Blender, Unity, Unreal Engine, paid assets, cartoon or block-built styling, combat, enemies, health bars, and complicated puzzles.
- Keep the seven portfolio sections and résumé available outside the journey. Use [portfolio content](docs/PORTFOLIO_CONTENT.md) as the source for professional facts, publication rules, and placeholders. Publish factual claims and external destinations only after owner verification. Keep fictional dialogue and objective copy in [story and dialogue](docs/STORY_AND_DIALOGUE.md).

## Code and architecture

- Follow the boundaries in the [technical architecture](docs/TECHNICAL_ARCHITECTURE.md). Keep the app shell, journey rules, rendering, input, persistence, and portfolio content independently testable. Serve the initial release as a static browser application with no backend.
- Use strict TypeScript, descriptive domain names, and explicit types at external and persistence boundaries. Keep React components focused. Reuse existing systems and stable IDs before introducing another abstraction or dependency.
- Put progression guards and durable writes behind journey actions. Derive objectives, available interactions, orb colors, and restored scenes from canonical state. Keep frame-driven transforms and input samples out of React state and keep cinematic callbacks out of business rules.
- Review official package support and exact versions, peer dependencies, engines, and browser constraints before installing. Lock a compatible set in the implementation phase. Add an optional package only when its benefit appears in the phase’s acceptance checks.
- Use deterministic procedural seeds, shared materials and geometry where appropriate, and simple collision proxies. Bound scene complexity and dispose of owned GPU resources, listeners, timers, input captures, audio nodes, and animation timelines when their scopes end.
- Use semantic DOM controls for portfolio and interaction UI. Support keyboard and touch, visible focus, captions or equivalent text for spoken content, reduced motion, and a usable non-3D portfolio when the renderer is unavailable.

## Testing and completion

- Once the toolchain exists, run type checking, lint, focused automated tests, and a production build before marking an implementation slice complete. Add or update automated coverage for changed progression guards, save recovery, and accessible interactions where existing tests leave a gap.
- Test the normal entry points on desktop and touch. Cover skipped and interrupted cinematics, refresh at milestone boundaries, repeat interactions, restart, storage failure, WebGL failure, and direct access to portfolio content and the résumé when approved.
- Visually review every major scene and state. Capture representative desktop and mobile views of landing, courtyard, doors, chamber, orb panel, altar, awakening, and summary as they are introduced. Include the lowest supported visual tier and review motion, clipping, contrast, and input prompts in-browser. Record device, browser, viewport, settings, and observed frame times for performance checks.
- Record limitations and trade-offs alongside affected design decisions. Update the related documents when behaviour changes. Mark a feature complete only once its acceptance checks pass, and record any checks still pending.
