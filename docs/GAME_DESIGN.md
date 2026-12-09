# Game design

*The Ascension — From Learner to Master*

## Experience

Ganesh Vanamala’s portfolio takes the form of a browser-based third-person adventure through an ancient mythical palace. The visitor guides a colorless, faceless shadow from the palace approach to a sacred chamber. Each discovery reveals part of the professional portfolio and leaves a lasting trace of color. The ending gathers those traces into a single awakening. The core loop is **follow a cue → approach → interact → read → claim → see the character change**. The journey has no combat, enemies, health bars, inventory, or puzzle gates. Visitors set the pace of reading and can return to a claimed orb at any time during chamber exploration.

### Visitor paths

| Path | Entry and outcome |
| --- | --- |
| Play the journey | **Enter the Journey** starts a fresh experience. A saved session offers **Continue Journey** and a separate **Restart Journey** action. The ending opens the professional summary. |
| Direct portfolio | **View Portfolio** opens the seven sections and professional summary immediately. **Download Resume** is also available on landing once the approved PDF is supplied. |
| Non-3D fallback | The same semantic portfolio view is available by choice and from renderer failures. It includes an optional text account of the journey and guardian transcript. It can open with no save, and reading it leaves game progression intact. |

## Journey sequence and state transitions

These checkpoints are the durable milestones. Dialogues, panels, and cinematics are temporary modes. A save resumes at a safe authored spawn for its checkpoint. See [save behavior](TECHNICAL_ARCHITECTURE.md#progression-and-persistence).

| Checkpoint | Visitor experience and exit condition |
| --- | --- |
| `new` | The landing shows **Ganesh Vanamala**, **The Ascension**, and **Enter the Journey**. Activation begins a camera push and a single soft magical flash, with a continuous handoff into the courtyard. Commit `courtyard` when the scene is ready to accept control. Show progress feedback if loading takes longer than the transition. |
| `courtyard` | Spawn outside the palace with the doors closed. A golden trail and objective marker lead to the guardian. Within range, **Speak** opens the visitor-paced dialogue. **Finish Dialogue** or **Skip Dialogue** commits `guardian-briefed`. Leaving early keeps the prior checkpoint. Inspecting the sealed door explains that permission is required. |
| `guardian-briefed` | After the blessing, guidance shifts to the gate. **Open Door** appears in its interaction zone. Opening commits `doors-open` when the passage is physically clear. Collision protects the threshold until that point. The reduced-motion variant places the leaves and collision in their open state before returning control. |
| `doors-open` | Crossing the opened doorway from outside commits `palace-entered`. |
| `palace-entered` | The visitor reaches the vestibule with the objective **Discover the Sacred Chamber**. The golden trail continues through the rear arch. |
| `chamber` | First entry lights the floor, raises the pillars, and materializes the orbs. **View Orb** opens one Sacred Archive. **Claim Essence** saves the essence and awakens its designated body region. Visitors can claim in any order and revisit claimed archives. |
| `chamber`, 7 of 7 | When the last transfer ends, the golden trail and marker lead to a charged central altar. The visitor must approach and select **Unlock Full Potential**. |
| `chamber`, Ascension completed | The final cinematic reveals the faceless Master and opens the professional summary. Continue exploring in the armor, revisit archives, or speak with the guardian. Reopening the saved journey restores the settled Master and summary at a safe chamber position. **Replay Ascension** runs the final cinematic again and returns to the summary. |

Only one interaction or cinematic can own input at a time. Opening a panel or starting a cinematic clears held movement input and freezes player movement. Pause or closing a panel restores focus and clears input again so the player resumes from rest. Interactive content and reading time are never timed. Story beats, suggested hints, and subtitles are in [story and dialogue](STORY_AND_DIALOGUE.md).

## Movement, camera, and interactions

| Input | Planned behavior |
| --- | --- |
| Keyboard movement | WASD or arrow keys move relative to camera heading. Shift runs while held. The player walks by default, with normalized diagonals and a forgiving stop. |
| Desktop camera | Drag the world with the mouse to orbit. Q/T rotate and R/F adjust pitch from the keyboard while gameplay has focus. E activates the nearby interaction or reveals and advances dialogue. Use a trailing camera with limited pitch and a wall-clearance probe to prevent clipping where possible. |
| Touch | A left thumb joystick moves, a right-side drag orbits, and a labeled **Run** toggle changes pace. Offer directional movement and camera step buttons through **Controls** for visitors who prefer taps to dragging. Clear touch input on cancellation or loss of focus. |
| Interaction | Use the visible DOM button through click, tap, or Tab then Enter/Space. Typing, reading, and operating controls keep their native behavior when the UI has focus. Escape closes a panel, exits dialogue, or opens the pause menu as appropriate. |
| Pause and settings | Offer **Resume Journey**, **Controls**, **Settings**, **View Portfolio**, and **Restart Journey** with confirmation for an existing save. Include audio, subtitle, and motion preferences. A visible skip action advances each cinematic to its completed pose and world state. |

- Show only the closest eligible interaction in overlapping zones. Use stable scene IDs to break ties and slightly larger exit than entry ranges to prevent prompts flickering at the boundary. Pause proximity changes while a dialogue or panel is open. Return focus to the initiating control if available, otherwise restore it to a stable gameplay control.
- Use one fixed interaction zone per guardian, door approach, orb pedestal, or altar. Closed doors, pillar bases, and walls have collision. Add safe respawns for out-of-bounds states. There is no jumping or falling damage.
- Show the current objective from courtyard spawn and add the seven-orb progress indicator at chamber entry. The golden trail points to the guardian, then doors, then through the chamber threshold. During collection it offers an optional lead to the closest unclaimed orb, with authored paths that stay clear of pillars. Every unclaimed orb remains selectable. The last claim makes the altar the sole guidance destination.
- Show subtle floating markers over actionable world targets with corresponding labels in the HUD. Give hints after roughly 20 seconds without useful movement or interaction, with timing to tune in playtesting. Reset the timer when progress resumes. Pause the timer during reading, dialogue, cinematics, menus, or a hidden tab. Hints never choose an orb or activate an interaction for the visitor.
- Offer a first-time overlay for movement, camera, and interaction matched to the active input. Dismiss it on completion or **Got It**, remember the dismissal, and make it available under **Controls**. Keep touch controls clear of text and system gesture areas.

## The seven orbs

| Stable ID | Section | Essence | Color | Symbol |
| --- | --- | --- | --- | --- |
| `education` | Education | Wisdom | Blue `#318BFF` | Book |
| `projects` | Projects | Creation | Purple `#A855F7` | Cube |
| `experience` | Experience | Experience | Amber `#FFAA22` | Hourglass |
| `technical-skills` | Skills | Knowledge | Green `#22C55E` | Code brackets |
| `achievements` | Achievements | Triumph | Red `#EF4444` | Trophy |
| `leadership` | Leadership | Influence | Cyan `#06B6D4` | Crown |
| `vision` | Vision | Destiny | Pink `#EC4899` | Star |

The orb panel shows its title, section name, short narrative introduction, and the shared content for that section. It is scrollable and keeps its close and claim controls reachable on small screens. Claiming requires an explicit action, with no reading quota. The transfer adds a named progress token and persists the corresponding color even if the browser closes during the effect. Claimed orbs show a stable claimed mark with reduced emissive intensity. Use text and symbols alongside color cues. Refer to [portfolio content](PORTFOLIO_CONTENT.md) for data and placeholders.

## Acceptance criteria

| Area | Pass condition |
| --- | --- |
| Entry and orientation | First-time entry goes from landing to a controllable courtyard without a blank frame under normal loading. Keyboard, mouse, and touch each allow movement, camera aiming, and access to the first interaction. The guide and HUD identify the same target. |
| Guardian and doors | The guardian prompt appears only within reach. Leaving the dialogue early keeps the doors locked. Finishing it enables the door interaction nearby. Movement through the doorway is blocked while closed and possible after standard, skipped, or reduced-motion opening. |
| Chamber and orbs | Crossing the threshold raises exactly seven labeled pillars. Two playthroughs using different claim orders reach the same seven-color state. A dismissed panel leaves progress unchanged. Duplicate activation grants no extra progress. Each claimed panel can be reopened and read. |
| Altar and ending | With six or fewer claims the altar action is unavailable. After seven claims it appears only within reach. Normal, skipped, and reduced-motion sequences all end at the same summary. The character’s face stays featureless in every palette. |
| Persistence | Refresh during each transition yields a playable authored checkpoint. Saved claims survive refresh and resume. Confirmed restart resets journey milestones, claims, and tutorial while retaining preferences. Storage denial leaves a session-only journey with clear feedback. |
| Inclusive access | Every portfolio section and verified professional action is reachable from landing through the keyboard and on touch. Test the direct view with WebGL unavailable and with a screen reader. Subtitles and objective text convey story and actions with audio muted. Reduced motion removes the flash and large camera moves. |
| Visual and performance review | Review all major beats on desktop and touch including the minimum visual tier, using the budgets and capture plan in the [technical architecture](TECHNICAL_ARCHITECTURE.md#performance-budgets). |
