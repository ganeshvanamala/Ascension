# Art direction

## World and composition

The palace belongs to an invented ancient civilization. Its stone should feel cut, stacked, polished by passage, and weathered at exposed edges. Favor tall openings, broad landings, rounded mouldings, deep relief, geometric inscriptions, and deliberate symmetry broken by damage and erosion. Natural wear supplies scale. Silhouettes, strong value separation, and readable paths carry the atmosphere across quality tiers. Keep architectural forms sculptural and avoid cube-built silhouettes or caricatured anatomy.

| Scene | Key composition | Atmosphere and readability |
| --- | --- | --- |
| Landing | Frame the palace doors on a long central axis. Place the small black-cloaked figure toward the lower centre and leave quieter space behind the name, title, and entry control. | A low golden sun cuts across the entrance and foreground stone gives depth. The entry push converges on a composed courtyard frame. The HTML title and actions remain legible with a still background. |
| Courtyard and guardian | Broad approach, recessed alcoves, carved sentinels, layered columns. Position the guardian slightly off the axis so the doors remain a visible destination. | Golden ground light leads past the dark figure. Cool shadows and the guardian’s teal and gold energy distinguish the person from the trail and masonry. |
| Palace doors | Tall paired leaves in a deep arch, each with inset relief bands, heavy bevels, and a continuous central seam. A sliver of chamber light widens as the leaves swing. | Keep the passage readable through fog. Compose one low, stable view that conveys weight and leaves space for the skip control. |
| Sacred chamber | Circular floor with a ring of seven sockets around an inset central altar. Repeated arches and radial floor inlays echo the ring. Each pillar carries a distinct carved motif and open crown around its floating orb. | A pale shaft falls onto the altar. Each orb has a local glow, leaving the central path and adjacent orb identities distinct. Keep the walkable ring visible at the lowest tier. |
| Claim and altar | Show a clear arc from orb to the protagonist’s upper back and cloak. Keep the altar reachable on a wide, lit radial approach. | Shape each transfer as one intelligible gesture. Avoid smoke or brightness that obscures the silhouette or progress UI. |
| Awakening and summary | Hold the silhouette near the centre as thin ribbons gather, then settle into a quiet pose against the altar’s vertical light. Place the professional summary on an opaque layer or calm backdrop. | The head stays black and featureless. Colored seams, rim light, surrounding ribbons, and cloak edges convey combined energy. Bring brightness down as the summary gains focus. |

## Procedural modelling and motion

| Element | Construction and reusable controls |
| --- | --- |
| Architecture | Build stone courses from bevelled profiles, doors and trim from extruded paths, and arches from wedge modules sampled along curves. Use deterministic variation for block depth, surface wear, and chipped silhouette. Seed by scene and element ID so screenshots, seams, and collisions remain reproducible. Keep one set of principal dimensions for layout and collision. |
| Statues and pillars | Shape statues with tapered lofted limbs and draped masses blended at broad joins. Use lathed bases, stepped profiles, and shallow real relief for pillar faces. Distinguish the seven pillar motifs through line, mass, and negative space. Instance repeated ornaments and sockets while reserving geometry for the major silhouettes. |
| Protagonist | Generate one slender humanoid rig with a smooth unmarked head, black matte body, articulated limbs, and tapered shoulder drape. Arc the arms and stride around clear shoulder and hip pivots. Shape the cloak as a tapered, subdivided mesh with pinned shoulders and freer hem. Use a bounded procedural deformation driven by gait, turning, and wind. |
| Guardian | Use the same procedural rig principles with a grounded stance, wider robe silhouette, stone-like trim, and restrained teal and gold energy. Idle breathing, a slight turn toward the visitor, and measured gestures accompany dialogue. Keep gesture meaning redundant with the spoken or written message. |
| Animation | Blend generated idle, walk, run, and turn poses with footfalls matched to travel speed. Give doors a slow weighted acceleration and settle. Raise pillars from sockets with distinct stagger and dust, then settle each orb into a slow hover. Door and pillar geometry arrive at fixed authored end poses. |

## Materials, light, and palette

- Use warm limestone and pale sandstone for major forms, desaturated bronze for inlays and hardware, and slate for recessed surfaces. Generate small tileable value and roughness maps with seeded noise and masks. Use geometry for major carved edges and normals for shallow marks. Keep high-frequency detail subtle enough to survive distance and downsampling.
- Shade the protagonist with black diffuse material and restrained neutral highlights so it reads against deep shadow. The earliest black silhouette depends on background value and edge separation. Reserve saturated color for earned energy, including localized cloak seams or rim accents, and keep the underlying body black. Each claim permanently adds its hue to the visible palette for that run. Give each hue a separate accent zone or ribbon so combinations retain their identity in any acquisition order.
- Favor one dominant shadow-casting light per active scene, soft fill, tinted distance fog, and emissive geometry for magical accents. Use a consistent tone mapping and exposure policy so UI and color comparisons survive scene changes. Approximate shafts with soft geometry or a simple shader. Use decaying ambient particles and local pools of emissive light with tier-specific caps.
- Use gold for navigational cues. Give the amber orb a distinct radial emblem and bounded halo. Make the golden guidance trail a patterned ground ribbon with a route marker and pair each orb color with a symbol and text.
- Give each orb a glossy highlight, a colored rim, and fine energy filaments inside the sphere. Keep the halo close to the orb. Alternate thin colored rings with gold bands, segmented marks, and small cut-metal ornaments.

| Orb section | Color direction | Carved and UI motif |
| --- | --- | --- |
| Education | Blue `#318BFF` | Book |
| Projects | Purple `#A855F7` | Cube |
| Experience | Amber `#FFAA22` | Hourglass |
| Skills | Green `#22C55E` | Code brackets |
| Achievements | Red `#EF4444` | Trophy |
| Leadership | Cyan `#06B6D4` | Crown |
| Vision | Pink `#EC4899` | Star |

## UI and effects

The palace exterior layers carved limestone, basalt cupolas, bronze door fittings, weathered banners, and fluted columns against stream-cut cliffs and cedar stands. The soft violet distance and warm gateway concentrate contrast on the approach. The fictional architecture uses the supplied boards as visual direction.

The Sacred Chamber uses an oculus above concentric coffers and a radial stone floor. Jade shafts, antique metal fittings, individually colored pedestal light, and reflections within the orbs give the chamber a different material palette from the courtyard. Clothing uses woven surfaces, embroidered seams, and contrasting lining. Guardian facial planes, hair, robe ornaments, and the luminous staff remain readable during dialogue.

Use a restrained serif for the title and major headings, such as Cormorant Garamond, with a readable sans serif for body and controls, such as Source Sans 3. Final font choice and licenses are reviewed with actual text. Favor parchment-toned text on near-black opaque surfaces, fine bronze borders, generous line height, and visible focus outlines. The HUD fits at the edges of the frame and uses short objective labels. Orb panels leave room for professional details, wrap cleanly, and offer predictable scrolling. Touch controls and subtitles occupy distinct safe areas. Mark claimed status in text and shape as well as color.

- **Entry** uses a single diffused gold flash and a camera push, with no strobing and no full-field white frame. Reduced motion uses a short fade or direct cut.
- **Guidance** uses a low ribbon with sparse flowing flecks and readable waypoint labels. The reduced-motion version uses a static route and markers.
- **Door opening and pillar rise** use radial dust and controlled light leakage. Reduced motion uses the completed pose with a brief opacity change when useful.
- **Orb claim** sends a limited stream along a curved path and resolves into one persistent accent. Reduced motion applies the accent immediately with a static claimed status.
- **Awakening** introduces the seven hues as distinct ribbons before they settle around the black figure. Reduced motion cuts to the awakened pose and readable summary. Both versions preserve the same final composition and outcome.

## Archive and awakening refinements

Orb names use camera-facing lettering with the matching essence color and a soft dark surround for readability. The learner uses a recessed faceless hood, layered mantle, and a moving pleated cloak. Each acquired region reveals its own stitched or engraved pattern. The transfer follows a curved stream with a bright core, drifting sparks, and a brief light at the point of contact.

The archive uses [a basalt and bronze backdrop](../src/assets/sacred-archive.jpg) made with the built-in ImageGen tool and prepared as a 1200 × 800 JPEG. On narrow screens, the artwork sits in the archive header.

> Create one cinematic environment background for the Sacred Archive panel in The Ascension, an original ancient mythical palace game. 3:2 landscape. Realistic dark basalt and burnished antique bronze, macro-to-wide architectural still life of a circular sunken archive wall. On the left half, show a monumental circular carved stone seal recessed into aged temple relief, with two thin concentric rows of luminous warm-gold abstract geometric chisel marks, a visible crescent of the rim, subtle diagonal shafts of dust-lit amber light, and delicately engraved edges. Put the main detail left of center, leaving the entire right half and most of lower third quiet with deep charcoal shadow and subdued texture so real interface text remains readable. Moody, restrained and credible stone materials, vertical joints, atmospheric depth, minimal highlights. Palette soot-black, umber, antique bronze, muted honey-gold. Keep the entire image dark overall. No people, no decorative props, no words, no typography, no UI, no logos or watermarks. This is an environment plate for a UI, not a screenshot or game mock-up.

## Final portfolio artwork

[The Master environment plate](../src/assets/master-portfolio.jpg) was made with the built-in ImageGen tool as a design reference and summary fallback. The professional summary uses the live procedural Master in a rotatable chamber view. Its dashboard follows the supplied three-column concept with gold framing, color-coded archives, and verified project links. The independent full portfolio uses dark archive stonework and layered orbs as a section index.

> Use the attached original The Ascension portfolio concept only as visual reference for the center character and temple atmosphere. Generate a new standalone 3:2 cinematic environment illustration for the background of Ganesh Vanamala’s original portfolio, with absolutely no interface, text, frame, logo, icons, project cards, or screenshots. Full-length tall adult faceless shadow humanoid standing at the center, occupying the central third only, feet visible on a circular glowing stone altar. Ancient sculpted blackened metal and layered antique celestial gold armor, elegantly curved pauldrons, engraved gauntlets and shin plates. Deep matte-black completely blank hood interior with no eyes, mouth, face, or skin. Sweeping dark silk and burgundy cloak fanned to the left. A gold celestial astrolabe halo behind the shoulders. Seven thin separate ribbons of blue, purple, amber, green, red, cyan and pink energy threading the fabrics and arches. Wide dark ancient temple arches framing a dusky mountain landscape, violet-gold sky, dramatic gold on black, shadows and stones softened towards the edges for readable HTML panels. Premium realistic sculptural fantasy, atmospheric depth, controlled bloom, highly legible silhouette. Position the head at 25 percent image height and boots at 79 percent. No border or typography.

The full portfolio uses a single [relic artwork sheet](../src/assets/portfolio-relics.jpg) generated with ImageGen. Seven illustrations distinguish the archives, and three depict the featured projects through symbolic objects. Layered orb lighting, perspective tilt, and three-sided project ornaments add depth to the cards.

> A precisely aligned 4 columns by 3 rows atlas of twelve square background illustrations, full-bleed from edge to edge, equal cell sizes with boundaries at exactly 25/50/75 percent width and 33.33/66.67 percent height. One cohesive collection for a sophisticated ancient mythic dark-obsidian portfolio. No panel gaps, margins, labels, words, typography, UI, numbers, logos, people, or mock screenshots. Photoreal sculptural 3D materials, chiaroscuro, dark charcoal with carved texture; the articulated object in each square is slightly right of its center with a subtle colored rim. Row 1 left to right: cool sapphire old open stone manuscript on a carved stand; amethyst floating carved cube among broken black blocks; amber hourglass on dark stone; emerald paired angular obsidian bracket shapes. Row 2 left to right: ruby bronze trophy and laurel relief; cyan patinated crown with carved spikes; pink eight-point celestial star over engraved basalt; violet and indigo interlocking angular rings of a developer forge, entirely abstract. Row 3 left to right: verdigris green stacked old workbooks and parcel on a dark market shelf; ultramarine circular automaton instrument with delicate violet wiring, on a midnight workbench; neutral gilded compass rose in slate; dark bronze ornamental stone relief. Consistent low-key lighting. Each square must be a separate illustration with clean straight aligned boundaries and the objects wholly inside their own square.

## Reference and visual review

The four supplied boards establish visual targets. Use the sculptural board as the primary material and architecture reference, the gameplay board for camera sequencing, and the guidance board for how the objective, trail, and world markers work together. Build the rendered world with procedural assets.

| Reference | Cues to carry into the design |
| --- | --- |
| [Original concept](reference-images/01-original-concept.png.png) | Long palace approach, warm backlight against cool rock, and a distinct color for each discovery. Carry the sense of scale into the chamber and the energy handoff from orb to cloak. |
| [Sculptural style](reference-images/02-sculptural-style.png.png) | Set the landing title against dark stone with a monumental carved profile to one side. Use repeated arches, flanking statues, recessed bronze relief, and an amber-lit central threshold. Favor broad draped forms for the cloak and architectural statues. |
| [Gameplay flow](reference-images/03-gameplay-flow.png.png) | Keep the palace aligned across the entry push and playable approach. Use the opening door seam as a visual transition, frame the seven pillars in one establishing shot, and leave calm space beside the subject for portfolio panels. |
| [Navigation guidance](reference-images/04-navigation-guidance.png.png) | Pair a patterned gold ground trail with a floating destination marker and short objective text. Use named checkmarks and a seven-part indicator to make claim state legible. |
| [Ancient Guardian](reference-images/05-ancient-guardian.png) | Recognizable ivory robes, silver beard and topknot, gold shoulder ornaments, prayer beads, and a staff with a luminous core and celestial rings. Phase 9 addresses finer facial planes, fabric folds, and ornamental engraving. |
| [Sacred Chamber and Seven Pillars](reference-images/06-sacred-chamber-and-pillars.png) | Circular dark stone hall, repeated columns, concentric gold inscriptions, seven distinct lights, and space around the dormant altar. |

The [game design](GAME_DESIGN.md) governs interaction labels, inputs, and progression. Keep the protagonist an unmarked black silhouette through the finale. Use the [verified content rules](PORTFOLIO_CONTENT.md#verification-and-rendering) for every portfolio panel and the professional summary, including details depicted as sample copy in the boards.

Prototype the protagonist silhouette, a carved arch and door bay, and the chamber’s orb read before producing all seven variations. Capture before-and-after imagery for artistic decisions. Review landing, courtyard, doors closed and clear, chamber before and after reveal, a readable orb panel, altar, awakening, and summary on desktop and mobile. Inspect the low tier and reduced-motion variants for silhouette separation, waypoint legibility, camera clearance, and readable colors. Record the device, viewport, scene, and quality setting with each capture.
