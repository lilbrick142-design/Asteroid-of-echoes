# Asteroid of Echoes — Level 1 Revamp Blueprint (Parts A–J)

*Source: lilbrick142-design/Asteroid-of-echoes, branch main, read 8 Dec 2026. Static code reading only. I have not seen the game running, so every finding below comes from code; there are no visual observations. Part K (the Google AI Studio master prompt) is deliberately not written yet: choose your directions in Parts D, E and G first.*

## Coverage

**Read in full:** App.tsx, types.ts, data/songs.ts, index.html, index.css; components/GameCanvas.tsx, HUD.tsx, ExperienceHUD.tsx, IntroOverlay.tsx, LevelBriefOverlay.tsx, TypewriterText.tsx, AlbumJukeboxModal.tsx; experiences/ExperienceSceneController.ts, CelestialGardenExperience.ts; services/qualitySettings.ts; ASSET\_INVENTORY.md. The Level 2 files read in the earlier audit were used to map what is shared.

**Not read, so not claimed:** services/audioEngine.ts, assetManager.ts, SongExperienceManager.ts; the other six experiences (Cosmic Dance, Lavender Dream, Star Tribute, Solar Cycle, Memory Gallery, Beige Dance) and CelestialEnvironmentSystem; experiences/utils/proceduralShapes.ts (rose rig, petal geometry); components/TextureGenerator.ts (starfield, Earth, rock and album-cover textures); CompletionOverlay and VictoryScreen; package.json and vite config; audio and image assets. Findings about those files are marked as needing inspection.

## Part A — Existing game understanding

### A1. Flow and architecture

Vite + React + TypeScript + Tailwind v4 + Three.js (`EffectComposer`, `UnrealBloomPass`, `RoomEnvironment`). `App.tsx` owns the game state (`INTRO_NARRATION → TRANSITION_TO_LEVEL1 → LEVEL1_BRIEF → LEVEL1_GAMEPLAY → LEVEL1_COMPLETION → LEVEL1_FINISHED`), the collected album ids and the touch-control state. `GameCanvas.tsx` (83 KB) is one `useEffect` that builds the whole scene, handles all input, runs the camera choreography and main loop, and also hosts Level 2’s `VerdantHavenManager`. Singletons: `songExperienceManager` (subscribe-based), `audioEngine`, `qualitySettings`, `assetManager`.

### A2. The world

Starfield sphere (r 300, canvas texture); Earth (canvas texture, shader cloud shell, additive atmosphere); moon with PBR textures, halo and corona; ringed lavender-rose gas giant with two moonlets (shader bands and Cassini gap); aqua-gold nebula planet; an aurora ribbon; `CelestialEnvironmentSystem` (not read). The island is a cylinder (r 22→17) displaced by sine/cosine, textured with generated rock then upgraded to CC0 `dark_rock_02` PBR. Around it: a translucent rose-violet ring path, six cyan fissure arcs, 22 instanced crystal clusters, 8 boulders and 12 moss tufts (CC0 GLTF clones), 38 instanced floating rocks (dodecahedra, upgraded to one CC0 rock mesh), 520 drifting stardust points and a 280-point halo ring. A shuttle serves the intro.

The player is a primitive composite: capsule suit, gold metallic sphere helmet (no visor), box backpack, and an octahedron core that glows brighter as albums are collected.

### A3. Controls and camera today

Third-person orbit camera, 20 m from the player. Drag rotates yaw without limit. The “pitch” value (−0.22 to 0.55) only changes the camera’s height (4.5–22 m); there is no look up or down, no pointer lock outside Level 2’s first-person greenhouse, and no sensitivity or invert settings. Movement is camera-relative WASD/arrows with exponential acceleration, plus click-to-walk via raycast. `PlayerControls.joystickVector` exists but nothing writes it; mobile uses a four-button D-pad. There is no jump. Escape closes a memory frame or Level 2 states and otherwise does nothing.

### A4. Albums and song worlds

Seven covers float at fixed positions. Each has a box with a generated cover texture, a glow plane, an open-ended beam cylinder (opacity 0.2) and its own point light. Within 3.6 m an album magnets to the player, shrinks (×0.91 per frame) and is collected with a chime. That calls `startExperience(song)`, which mounts one of seven distinct world classes through `ExperienceSceneController`: Celestial Garden (roses, petals, pollen, wishing comets), Binary Neutron Merger, Death of a Massive Star, Stars Being Born, Midnight Sun, Floating Memory Gallery (photo frames), Starlight Waltz. Every experience snapshots and restores the shared lights, fog, island and path materials through a `baseline` object. The collect moment itself is identical for all seven.

After the seventh: the covers orbit the player for 5 s, dissolve into 280 song-coloured particles, Level 2 unlocks, and the completion overlay appears at 5.8 s.

### A5. UI today

HUD: top-left location, count and a thin cyan bar; top-right quality cycle, Album Collection and mute; a dismissible control hint; a four-button D-pad hidden at the `md` breakpoint and above. The Cosmic Signal Log is the intro panel (13 lines, per-character typewriter at 32 ms, click to finish a line or advance). Level brief overlay with three fade-in lines. ExperienceHUD: collapsible bottom dock with title, pause, return, and a seekable song bar. Jukebox modal: gradient cards, music icon, “Enter World”.

### A6. Visual identity today

The 3D world is already violet, rose and cyan (fog 0x110a2e, ambient 0x3a2066, cyan and pink point lights, rose-violet path). The UI is the mismatch: stock Tailwind slate-950 panels with cyan-400 buttons and a cyan→indigo→rose hairline. Fonts: Cormorant Garamond (display, titles only), Plus Jakarta Sans (body), JetBrains Mono.

### A7. What Level 2 shares with Level 1 (this decides how we stay safe)

- `HUD.tsx` is rendered during Level 2 too (location title, quality, collection, mute, skip button). Restyling it restyles Level 2 unless gated.
- `AlbumJukeboxModal`, `qualitySettings`, `audioEngine` and `PlayerControls` are shared.
- The third-person camera and movement branch in `GameCanvas` also drives the pathway and the Verdant Haven exterior; only the greenhouse (first-person) and airlock bypass it.
- Rule for the whole revamp: nothing in `src/level2/*` changes, and every Level 1 change is gated on “player is in the Level 1 zone” (z > −17.4, not on the pathway, not on the Haven exterior, not first-person) or on a theme prop that Level 2 never receives.

## Part B — Technical audit

### B1. Confirmed from code

| # | Finding | Where | Why it matters |
| --- | --- | --- | --- |
| 1 | No vertical look; “pitch” only changes camera height; no pointer lock, sensitivity or invert | GameCanvas pointer handlers and camera block | Your top requirement |
| 2 | Landscape phones get no controls: the D-pad uses `md:hidden`, which hides it at widths ≥ 768 px (most phones in landscape) | HUD.tsx | Mobile is currently unplayable in landscape |
| 3 | No orientation, fullscreen, safe-area or `100dvh` handling; viewport meta lacks `viewport-fit=cover`; canvas container sets no `touch-action: none`; root uses `h-screen` | index.html, App.tsx, GameCanvas | Touch drag can become browser panning or `pointercancel`; mobile browser bars overlap |
| 4 | Touch input goes through React state (`setPlayerControls`) | HUD.tsx, App.tsx | Re-renders per touch; no multi-touch zoning |
| 5 | Default quality is High everywhere; only software GL auto-downgrades; presets are High/Balanced/Performance and control only pixel ratio, bloom, shadows and particle density | qualitySettings.ts | Phones start at pixel ratio 2 with shadows and bloom |
| 6 | About ten always-on dynamic lights: sun (2048 shadow map), cyan, pink, plus one point light per uncollected album | GameCanvas | Light cost applies to every material |
| 7 | “Selective bloom” is a global `UnrealBloomPass` (threshold 0.78) | GameCanvas | Any new glow competes with it |
| 8 | All 38 floating rocks share one geometry; island relief is a sine/cosine lattice; boulders and moss are separate clones | GameCanvas §9–11 | Repetitive silhouettes |
| 9 | Collect animation is frame-rate dependent (`scale.multiplyScalar(0.91)` per frame) and identical for all albums; no camera focus | GameCanvas collectibles loop | Albums don’t feel special |
| 10 | Completion builds a second set of seven album textures for the orbit covers | GameCanvas completion block | Duplicate texture memory |
| 11 | Player avatar is a primitive composite with no visor, arms, hands or boots; nothing is persisted anywhere (no localStorage use in the files read) | GameCanvas §13, App.tsx | Customization needs a model and a store |
| 12 | A “Skip to Level 2” dev button is visible to every player | HUD.tsx | Should be gated |
| 13 | The intro cannot be skipped as a whole: 13 lines, \~40 s, click per line; each character is a React `setState` | TypewriterText.tsx, IntroOverlay.tsx | Slow and wasteful |
| 14 | Jukebox shows gradient cards instead of the generated cover art; no Esc or backdrop close | AlbumJukeboxModal.tsx | Weak album presentation |
| 15 | WebGL context restore only calls `setSize`; composer targets are not rebuilt | GameCanvas | Risk of a blank scene after a mobile context loss |
| 16 | Celestial Garden builds 44 ground + 28 sky + 9 island full rose rigs (each many meshes); 81 rigs with per-frame `setBloomProgress` | CelestialGardenExperience.ts | Likely the heaviest scene (rig size lives in unread proceduralShapes; measure) |
| 17 | Experiences mutate shared lights and restore from `baseline`; new global lighting must be added to `baseline` or it will be wiped on exit | ExperienceSceneController.ts | Constrains the art-direction grade |

### B2. Working well, preserve

The `ISongExperience` contract and the controller’s mount, baseline-restore and camera-override pattern; per-song colours in `songs.ts`; the staged rose rig, staggered bloom waves, proximity opening, petals, pollen and comets in Celestial Garden; asset caching through `assetManager`; zero-allocation loop helpers; instanced crystals; the collection and completion logic; the baseline restore.

### B3. Needs runtime testing

Actual draw calls and frame time per scene and device; how the touch drag behaves on iOS and Android today; text legibility of HUD over bright experiences; Celestial Garden frame rate; context-loss recovery; whether the cyan beams overdraw badly on phones.

## Part C — Creative direction: “Letters from the Moon”

A cinematic space adventure written as an intimate correspondence. The Moon Operation is the story; the interface is a transmission arriving from far away; the world warms toward rose-gold as you recover the songs.

**Palette (tokens, not decoration)**

| Role | Value |
| --- | --- |
| Midnight (base) | #0B0A1F |
| Deep plum (panels) | #1B1033 / #2A1745 |
| Dusk violet (borders, secondary) | #6B4E9B |
| Lavender (accent, focus) | #B9A7E6 |
| Moon pearl (text, highlights) | #F3EEF8 |
| Rose-gold (primary action, completion) | #E3B29C |
| Champagne (hairlines, stars) | #F1DFB4 |
| Signal teal (rare, only for “incoming signal” glyphs) | #7FD6DC |

No flat pink and no hearts. Rose is a metal here, not a colour wash. Check text contrast at 4.5:1 or better on plum.

**Typography.** Cormorant Garamond for titles, transmissions and numerals of note (add the 400 and 600 italics to the font link); Plus Jakarta Sans for controls and labels at small sizes with wide tracking; JetBrains Mono only for timers. No new font dependencies.

**Materials and world.** Rock with fine rose-gold mineral veins instead of the current cyan fissures; crystals in lavender and pearl; glass-like UI with a fine champagne hairline and a faint inner glow; every album frame in brushed rose-gold.

**Lighting arc.** Start cool lavender-blue moonlight; as albums are recovered, lerp sun colour, fog and path emissive toward warm rose-gold (seven steps, one per album). It must be written into the shared `baseline` so experiences still restore correctly.

**Motion language.** One easing (`cubic-bezier(0.16, 1, 0.3, 1)`, already used), durations 120 / 220 / 420 / 900 ms, never delaying the action itself; everything reduced-motion aware.

**Atmosphere rules.** Restraint: a few drifting motes, one shooting star every 40–90 s, soft glints on rock. Brightness stays inside the current exposure (0.98) so bloom doesn’t wash out.

## Part D — UI/UX concepts (your choice needed)

### D1. Three directions

1. **Moonlit Correspondence.** Stationery: vellum-like glass panels, champagne hairlines, serif-led type, small wax-seal marks, transmissions set as letters. Strongest emotional voice; best for the Signal Log and album collection. Risk: serif-heavy HUDs read slowly in motion and can feel costume-like.
2. **Observatory Glass.** An astronomer’s instrument: thin ring gauges, star-chart linework, small-caps labels, mono timers. Reads as a game, compact for landscape phones. Risk: colder and closer to generic sci-fi.
3. **Constellation Diary.** Nearly diegetic: almost no panels; progress is a constellation; text floats on a soft vignette. Cleanest screen, most cinematic. Risk: weak button affordance on touch and harder accessibility.

**My recommendation (a hybrid):** Observatory Glass structure and gauges for the always-on HUD, Moonlit Correspondence typography and panels for transmissions and menus, and the Constellation as the main progress device. If you prefer one pure direction, say which and Part K will follow it.

### D2. HUD (desktop and landscape phone)

- **Top-left constellation chip:** a seven-star glyph, the location title (Cormorant, small caps, tracked), and a tabular count. Collapses to the glyph alone during song worlds.
- **Top-right:** a cluster of 44 px icon buttons: Album Collection, Menu (Pause, Settings and Avatar live inside), Mute. The quality button moves into Settings. No text labels on phones.
- **Bottom-centre:** one contextual prompt line (key or tap hint), only when an interaction exists; 220 ms fade.
- **Touch:** joystick bottom-left, one contextual button bottom-right, all inside safe-area insets.
- **Optional H key** hides the HUD for screenshots.
- **Level 2 stays untouched:** the new `Level1HUD` renders only in the Level 1 zone; everywhere else today’s `HUD` renders unchanged. The dev “Skip to Level 2” button is hidden unless `?dev` is in the URL.

### D3. Progress indicators

| Use | Recommended indicator | Why |
| --- | --- | --- |
| Album collection and objective | Constellation of seven stars, each in its album’s accent colour. Each recovered star ignites and a champagne hairline draws to the previous one; the seventh closes the shape into a crescent in rose-gold | Ties directly to the Moon Operation |
| Compact chip alternative | Moon phase, new → full across seven steps | Tiny, readable, meaningful |
| Loading and transitions | One star travelling along a hairline with a faint stardust trail; show a percentage only after 3 s | Elegant, cheap |
| Song progress (ExperienceHUD) | Hairline filled with stardust; star thumb; seek by tap or drag with a 44 px hit area | Keeps today’s seek feature |
| Settings sliders | Luminous line and dot | Consistent |

Animate with `transform: scaleX` or SVG `stroke-dashoffset`, never `transition-all` on width.

### D4. Buttons

| Type | Treatment |
| --- | --- |
| Primary | Rose-gold gradient (#E3B29C → #D99A86), midnight text; light sweep on hover (desktop only); press scale 0.97 over 120 ms; soft glow on activation |
| Secondary | Glass fill, champagne hairline; border brightens on hover |
| Destructive | Muted wine outline (#8E3B52); press-and-hold 600 ms or a confirm step, used only for Replay Level 1 or Reset settings |
| Toggle | 44×26 pill with a moon knob; on = lavender |
| Disabled | 40% opacity, no hover, `aria-disabled`, short reason on focus |
| Touch controls | Translucent glass circles 64–88 px, no labels, active ring; size and opacity are settings |

Rules: the action fires on `click` or `pointerdown` immediately and never waits for an animation; only transform and opacity are animated; `:focus-visible` ring 2 px lavender with offset; every target at least 44 px; reduced motion removes sweeps and sparks. Special actions (Begin Mission, Enter World) get a small spark burst drawn by one pooled canvas, not per-button DOM nodes.

### D5. Cosmic Signal Log

- **Placement:** bottom-centre on desktop (max 640 px); on landscape phones a bottom-left sheet, at most 40 vh, so the world stays visible.
- **Surface:** plum glass at \~78% with a 12 px backdrop blur (blur off on Low), champagne hairline, and a short “signal sweep” along the top edge when a new line arrives.
- **Header:** a small pulsing star with three concentric arcs (signal teal), the label “Incoming transmission”, and progress as dots instead of “Line 3 of 13”.
- **Text:** Cormorant 22–26 px (clamped), pearl. Reveal **by word** with CSS stagger (40 ms), so each line is one React update instead of one per character.
- **Interaction:** first Tap/Click/Space/Enter reveals the whole current line instantly; the next advances. A visible **Skip transmission** (Esc) jumps to the last line and shows Begin Mission. Auto-advance is a setting, off by default. After a first play, the skip is offered immediately.
- **Accessibility:** `aria-live="polite"`; reduced motion shows lines instantly.
- The lines stay in one editable constant, including the personal greeting.

### D6. Menus and transitions

- **Title (new state before the intro):** Play, Settings, Avatar. No “Continue”, because progress is not persisted today (tell me if you want it).
- **Pause (Esc or menu icon):** Resume, Album Collection, Avatar, Settings, Replay Level 1 (destructive). Freezes player input and releases pointer lock; audio ducks.
- **Settings tabs:** Controls (sensitivity, invert Y, touch size and opacity, left-handed swap), Graphics (Low / Balanced / High / Ultra plus Auto, reduced motion, bloom, particles), Audio (master, music, effects), Accessibility (text size, high-contrast panels, reduced motion).
- **Transitions:** a moonlit iris or ink-wash of 500–800 ms, skippable, never over active gameplay input.

### D7. Notifications

Toasts top-centre (desktop) or top-left (phone), 2.8 s, champagne hairline, serif title plus one line, queue of at most two, never blocking input. Used for “Album recovered”, setting changes, memory-frame focus and optional discoveries.

### D8. Album collection (Jukebox)

Show the real generated cover art (render `TextureGenerator.createAlbumTexture` once to a cached data URL) instead of gradients. Collected cards glow in the song’s accent colour; uncollected cards show a silhouetted frame and a dim constellation star. The constellation heads the screen. Esc and backdrop click close; focus is trapped; “Enter World” is the primary button; on landscape phones the grid becomes a snap-scrolling carousel. It receives a `theme` prop so Level 2’s use of the modal can keep today’s look.

## Part E — Controls and mobile experience

### E1. Camera

**Option 1 (recommended): a free-orbit third-person camera.** Spherical coordinates around the player: yaw unlimited, pitch from −30° (camera below the horizon, so you can look up at the planets) to +75°, distance 12–26 m (default 18, wheel or pinch to zoom). Mouse look with optional pointer lock (click to capture, Esc to release; drag fallback where lock is unavailable). Raw mouse deltas with no rotational inertia; only the follow position is smoothed. Sensitivity slider (0.3×–2.5×; default equals today’s 0.0055 rad/px) and an invert-Y toggle. A spring arm raycasts from the target to the desired camera position against the island and path (`asteroid1Walkables`), crystals and boulders (bounding spheres), shortens when blocked, and keeps the camera at least 1.2 m above the ground. `getCameraOverride` from song worlds keeps priority.

**Option 2: an optional first-person look mode.** Only worthwhile if the avatar gets hands, and Level 2’s hand rig is off limits, so it would need new Level 1 hands. Not recommended now.

**Level 2 isolation:** the same camera block drives the pathway and Haven exterior, so the new rig runs only in the Level 1 zone (player z > −17.4, not first-person); the pathway and exterior keep today’s camera.

### E2. Desktop controls

WASD or arrows to move; mouse to look; **E** for contextual interaction (existing behaviour); **Esc** pauses and releases pointer lock; mouse wheel zooms; **H** hides the HUD; click-to-walk stays (short click with no drag). **Space/jump: not recommended**; there is no gameplay need and the ground and movement code is shared with Level 2.

### E3. Input architecture

New `services/inputController.ts` owns keyboard, mouse, pointer lock and touch zones and exposes a mutable `PlayerInputState` that the loop reads; touch buttons write to it through refs, not React state. `PlayerControls` stays for compatibility with Level 2 until migrated.

### E4. Touch controls (landscape)

- **Left:** floating joystick that appears under the thumb in the left 40% of the screen; 12% dead zone; writes the existing `joystickVector`.
- **Right:** camera-look zone (right 60%, excluding buttons) with its own touch sensitivity; optional pinch zoom.
- **Buttons:** one contextual button (72 px) only when a prompt exists, plus a pause icon.
- **Settings:** control size 80–130%, opacity 30–90%, left-handed swap.
- **Conflict handling:** track `pointerId` per zone, `setPointerCapture`, `touch-action: none` on the canvas and control layer, UI buttons stop propagation, look touches that begin on UI are ignored.

### E5. Device flow (no promises the browser can’t keep)

1. Detect a touch-first device: `matchMedia('(pointer: coarse)')`, `navigator.maxTouchPoints > 0`, and a short screen side under \~500 px.
2. In portrait, show a full-screen “Rotate your device” card; re-check on `resize` and `orientationchange`.
3. In landscape, show **Play**. On that tap, each in its own try/catch and feature-detected: `document.documentElement.requestFullscreen({ navigationUI: 'hide' })`, then `screen.orientation.lock('landscape')`, then `navigator.wakeLock.request('screen')`.
4. If an API is missing or rejected (iPhone Safari has no element fullscreen; many browsers allow orientation lock only in fullscreen), do nothing dramatic: play in landscape with `100dvh`, safe-area padding and a one-line hint (on iOS: “Add to Home Screen for a larger view”).
5. On `fullscreenchange` out, open the pause menu instead of ending anything.
6. Never auto-request fullscreen.

Layout: `viewport-fit=cover`, `100dvh`, `env(safe-area-inset-*)`, HUD sizes via `clamp()`.

### E6. Settings and persistence

A `settingsStore` backed by localStorage in try/catch with an in-memory fallback (sandboxed iframes can block storage): sensitivity, invert-Y, touch size, opacity and handedness, quality, reduced motion, volumes, avatar. Game progress is not persisted unless you ask for it.

## Part F — 3D world and animation improvements

### F1. Island and rocks

- **Island (`GameCanvas` §9):** replace the sine/cosine displacement with seeded fractal noise written in code (no dependency): domain-warped fbm for the large forms, ridged noise for ridges, five to seven craters (bowl, raised rim, fracture lines). Raise segments to about 72×12 (one-time cost). Add vertex colours for mineral banding and a rose-gold vein mask that feeds emissive through vertex alpha, with no extra textures. Keep the CC0 `dark_rock_02` PBR upgrade. Keep the walkable area gentle (relief within ±0.6 m) and re-verify `sampleAsteroid1GroundY` after deforming.
- **Floating rocks:** three geometry variants (noise-deformed icosahedron, CC0 `moon_rock_02`, CC0 `moon_rock_03`), each its own `InstancedMesh`, with per-instance non-uniform scale (0.6–1.4) and varied rotation axes. Size classes: about 4 large (2.5–4 m), 14 medium, 20 small, plus a 120-pebble debris instance. Far rocks use a low-detail variant assigned statically by radius, so there is no per-frame LOD cost. Roughly five draw calls in total.
- **Perimeter boulders and moss:** replace the 20 separate clones with two instanced meshes built from `assetManager.loadFirstMeshData`, which already exists.
- **Crystals:** lavender and pearl with a faint rose-gold base glow, replacing the cyan/pink alternation.

### F2. Planets and sky composition

- **Earth:** night-side city lights through an emissive mask, a terminator driven by a sun-direction uniform, a lavender limb tint; the cloud shell stays.
- **Moon (the mission destination):** terminator and earthshine, placed so it is always in the hero view; a faint rose-gold rim appears at completion.
- **Gas giant:** a storm vortex, ring shadow on the planet computed analytically in the fragment shader, ring dust sparkle; moonlets stay.
- **Aqua planet:** a continent and ocean mask plus cloud swirl; corona stays.
- **Composition:** the planets sit at fixed world coordinates, so they swing behind the player as the camera orbits. Define a hero vista from the default heading (Moon, Earth and gas giant in a pleasing overlap, aurora behind) and let the new look-up range reveal the nebula layer.

### F3. Stars and nebula

First inspect `CelestialEnvironmentSystem` and `TextureGenerator.createStarfieldTexture` and extend them rather than duplicating. Target layers: (1) the equirect sky at 4096×2048 on desktop and 2048×1024 on phones with a Milky Way band; (2) instanced twinkling star points with per-star size, phase and colour temperature (3,000 / 1,800 / 1,000 by preset); (3) three or four large additive nebula sprites in lavender, rose and teal at different depths with slow drift; (4) one pooled shooting-star streak every 40–90 s. Nothing except star cores exceeds the bloom threshold.

### F4. Flowers and the bloom event

The staged rose rig (`createAnimatedRoseRig`, `setBloomProgress`) and Celestial Garden’s choreography already do much of this and must be preserved. Inspect `proceduralShapes.ts` first.

- **Stage the bloom** in distinct windows: sprout → stem and leaves → bud swell → sepals part → petals unfurl outer to inner, with a 1–2% anticipation contraction and a soft overshoot settle; leaves sway slightly as it opens.
- **Lighting and particles:** one shared warm point light that follows the most recent bloom (never one per flower); a pooled pollen burst reusing the existing pollen points; a soft chime through `audioEngine`, throttled to two per second.
- **LOD for the 44 ground roses:** full rigs for the nearest \~12 (re-evaluated every 0.5 s with hysteresis); the rest become an `InstancedMesh` of simplified roses driven by an instance `bloom` attribute. The 28 sky roses can use the lighter version only.
- **Wind:** keep the proximity push; add one shared low-frequency wind uniform rather than per-flower trigonometry.
- **The other six worlds** keep their identities. They receive only palette and baseline updates, never new generic effects.

### F5. Album presentation

Replace the seven per-album point lights and the open, double-sided 9 m beam cylinders with:

- **One shared focus spotlight** (no shadows) that moves to the nearest uncollected album within \~12 m and fades with distance. Disabled while a song world is active so it never fights the baseline.
- **A beam cone** with an additive fresnel shader (soft edges, depth write off); off on Low.
- **A floor pool of light** under each album in the song’s accent colour.
- **A better object:** a rounded rose-gold frame (extruded rounded rectangle, high metalness, using the existing environment map), the generated cover in front, a slow float and a gentle turn toward the player when near.
- **A per-album motif** (optional data field in `songs.ts`, one pooled particle system): Mitski, a few orbiting petals; Avenoir, two tiny orbiting lights; Conan Gray, a slow lavender pulse; Daniel Caesar, soft star glints; Zara Larsson, a faint ray fan; Come Over and Love Me, photo-corner motes; Yoke Lore, a pair of lights.
- **The collection moment** (about 1.4 s, frame-rate independent, skippable by moving): magnet lift, a title card in Cormorant, a short camera dolly through the existing camera-override path, the motif bursts, the cover flies into the backpack core (its glow steps up), then `onCollectSong` fires. The collection logic and `canCollectAlbum` gating are unchanged.

### F6. Environmental life

A few dust motes near the player, rose-gold glints on veined rock (shader), slow breathing of crystal emissive, and the lighting arc from Part C. All instanced or shader-driven.

## Part G — Player customization

**What is actually visible:** the astronaut is seen from 18–20 m, so it is small on screen, and first-person hands exist only in Level 2 (off limits). Customization therefore needs a close-up moment and a better silhouette; there is no Level 1 glove customization unless you later opt in.

**Recommended system**

- **Model upgrade (`level1/PlayerAvatar.ts`):** extract the avatar block from `GameCanvas` §13; add a real visor, arms, gloves, boots, a chest light and a refined backpack; about 2,000 triangles merged by material (three or four draw calls). `applyAppearance(config)` only recolours materials, with no rebuilds.
- **Options:** suit colour; helmet shell colour and finish (satin, pearl, brushed rose-gold); visor tint; glove and trim colour; core glow colour (shared with the collection glow). Presets: Pearl, Rose-gold, Lavender, Midnight, Silver, plus six trim accents. Optional accessories: a moon pin, a small flower sprig on the helmet, a short scarf ribbon with a vertex-shader wave (the scarf is the optional one).
- **Preview:** a wardrobe moment instead of a second renderer. Opening Avatar from the title or pause menu moves the camera to a close three-quarter view of the player on the island with a side panel of swatches; changes apply instantly; leaving restores the camera.
- **Persistence:** `services/avatarSettings.ts`, key `aoe.avatar.v1`, try/catch, defaults if absent.
- **Files:** new `PlayerAvatar.ts`, `avatarSettings.ts`, `AvatarCustomizer.tsx`; in `GameCanvas`, replace the inline avatar block with `createPlayerAvatar()` and keep `containerCoreMat` addressable.
- **Level 2:** untouched. Sharing the palette with Level 2’s gloves would be a separate, opt-in change.

## Part H — Performance and quality assurance

### H1. Start by measuring

No baseline numbers exist yet. Add a dev-only `?perf` overlay (fps, p95 frame ms, `renderer.info.render.calls`, triangles, geometries, textures, active lights, JS heap where available) and record it on: the idle island, Celestial Garden, Binary Neutron Merger, and a mid-range Android phone, before changing anything.

### H2. Quality presets (they must change real cost)

| Setting | Low | Balanced | High | Ultra (desktop only) |
| --- | --- | --- | --- | --- |
| Pixel ratio cap | 1.0 | 1.25 (phones 1.5) | 1.75 | 2.0 |
| Adaptive resolution | on | on | on | off |
| Sun shadow map | off | 1024 | 2048 | 2048 + softer filter |
| Bloom | off | half-res | full | full + extra mip |
| Composer MSAA samples | 0 | 2 | 4 | 4 |
| Particle density | 0.35 | 0.6 | 1.0 | 1.3 |
| Stars | 1,000 | 1,800 | 3,000 | 4,000 |
| Floating rocks | 20 | 30 | 38 | 50 |
| Full rose rigs near player | 4 | 8 | 12 | 16 |
| Nebula sprites | 2 | 3 | 4 | 4 + drift |
| Planet cloud noise octaves | 1 | 2 | 2 | 3 |
| Album beam and fake volumetrics | off | on | on | on |
| Anisotropy / sky texture | 1 / 2048 | 2 / 2048 | 4 / 4096 | 8 / 4096 |
| UI backdrop blur | off | desktop only | on | on |

Defaults: software GL → Low; touch-first small screen → Balanced; desktop → High; “Auto” enables the adaptive scaler (step the pixel ratio down 0.25 when p95 exceeds \~20 ms, back up after 5 s under \~12 ms). `VisualQualityLevel` gains `low` and `ultra`; the existing `performance` value stays as an alias of Low so nothing shared breaks.

### H3. Rules

- **Draw calls and geometry:** instance rocks, boulders, moss, pebbles, far roses, motes; merge static avatar and frame parts by material; share materials; one texture per cover, cached.
- **Lights:** at most four dynamic lights in the Level 1 zone (sun, cyan, pink, one focus spotlight). The seven album point lights go away.
- **Particles:** pooled, instanced, density by preset; no per-frame allocation (keep the pre-allocated helper pattern).
- **React:** memoise HUD components; keep per-frame data (touch, song progress) in refs and publish to React at about 10 Hz or via `useSyncExternalStore`; never put touch state in `useState`.
- **Cleanup:** every new module exposes `dispose()` that removes listeners and disposes geometries, materials and textures; rebuild the composer on `webglcontextrestored`.
- **Reduced motion and effect toggles:** honour `prefers-reduced-motion` plus a setting that removes camera drift, sweeps, sparks and text reveals and shortens transitions to fades.

### H4. Acceptance criteria

- Idle island: at least 60 fps on High at 1080p on a mid-range GPU (p95 under 20 ms); Celestial Garden at least 50 fps.
- Phones, Balanced: at least 45 fps (p95 under 28 ms).
- Draw calls: idle island at most 120; any song world at most 450. Triangles: at most 1.5 M desktop, 600 K phones.
- JS heap growth under 10 MB after ten world enter/exit cycles; no console errors or warnings.
- Input to action in one frame; no animation ever delays a button’s effect.
- **Level 2 regression:** `git diff` on `src/level2/**` is empty; unlock → pathway → Haven exterior → greenhouse behaves and looks as before, including the legacy HUD, camera and Jukebox.
- **Test matrix:** desktop Chrome, Firefox, Safari; Android Chrome (mid-range); iPhone Safari; iPad; full playthrough; each of the seven worlds; pause/resume; rotate and fullscreen on/off; simulated context loss via `WEBGL_lose_context`; settings persistence in a sandboxed iframe.

## Part I — Additional ideas, ranked

**Essential**

| Idea | What and how | Fit and cost | Risk |
| --- | --- | --- | --- |
| Free-orbit camera with spring arm | Part E | New `CameraRig`; low cost | Medium: shared camera block, zone-gated |
| Touch controls and landscape/fullscreen flow | Part E | New input and device modules; low cost | Browser limits, handled by fallbacks |
| Pause, Settings, persistence | Part D | New UI plus `settingsStore`; low cost | Low |
| Signal Log reveal and skip | Part D | Replaces per-character React updates | Low |
| Quality infrastructure | Four presets, adaptive scaler, `?perf` overlay | Extends `qualitySettings`; saves cost | Medium: shared service, additive only |
| Gate the dev skip button | `?dev` only | Trivial | None |
| Collapse album lights | One focus spotlight | Removes six lights | Low |

**High impact**

| Idea | What and how | Fit and cost | Risk |
| --- | --- | --- | --- |
| Album collection moment | Part F5 | Camera-override path exists; low cost | Medium: keep `canCollectAlbum` gating |
| Constellation and moon-phase progress | Part D3 | SVG or canvas; negligible cost | Low |
| Lighting arc toward rose-gold | Seven steps through `baseline` | Extends baseline snapshot | Medium: every experience restores it |
| Island, rock and sky rebuild | Part F1–F3 | Mostly one-time generation; instancing cuts cost | Low |
| Wardrobe moment and avatar | Part G | Camera dolly, material recolour | Low |
| Bloom event polish and rose LOD | Part F4 | Cuts cost in Celestial Garden | Medium: inspect rig first |
| Jukebox with real cover art | Part D8 | Cached data URLs | Low |

**Optional creative**

| Idea | What and how | Fit and cost | Risk |
| --- | --- | --- | --- |
| Proximity hum | The nearest uncollected album emits a faint panned hum built from its `synthNotes`, so you can find it by ear (the “echo” of the title) | Needs `audioEngine` inspected; cheap | Must not clash with the ambient pad; cap at one hum |
| Light sigils | Each recovered album leaves a glowing sigil on the island; the seven form the constellation shape | Seven decals | Low |
| Moon letters | Three inscription crystals with short in-world lines (editable JSON) | E to read; cheap | Tone must match the existing voice |
| Photo mode | H hides the HUD and slows the camera; capture button | `toBlob` right after render | Medium: canvas capture quirks on mobile |
| Android haptics | `navigator.vibrate` on collection | Trivial | None |
| Loading dedications | One personal line per transition | Cheap | Needs your wording |

**Experimental:** a slow 12-minute moonlight phase cycle (needs the baseline arc working first).

**Avoid:** hearts or a pink wash; inventory, crafting or XP; a minimap; multiplayer; ray-marched volumetrics; a new physics engine or UI framework; forced fullscreen; a free-form avatar editor; a jump (no gameplay need, and ground code is shared with Level 2).

## Part J — File-by-file implementation plan

**Isolation rules:** `src/level2/**` is not edited (verify with `git diff`). Shared files change additively. Every Level 1 behaviour is gated on the Level 1 zone (player z > −17.4, not on the pathway, not on the Haven exterior, not first-person) or on a `theme` prop Level 2 never passes. Commit in small steps and smoke-test Level 2 after each `GameCanvas` change.

### Existing files

| File | Action | Detail | Level 2 risk |
| --- | --- | --- | --- |
| index.html | Modify | `viewport-fit=cover`; `theme-color`; Cormorant italics 400 and 600 | Low |
| src/index.css | Modify | Scoped tokens under `.theme-l1` (palette, easing, radii, glass utility, reduced-motion rules); no changes to existing selectors | Low |
| src/types.ts | Modify | `VisualQualityLevel` adds `low` and `ultra` (keep `performance` alias); add `AppearanceConfig`, `SettingsState`, a `TITLE` stage; `PlayerControls` unchanged | Low (types) |
| services/qualitySettings.ts | Modify | Four presets, adaptive scaler, new preset fields; existing fields keep their meaning | Medium (shared): additive only |
| App.tsx | Modify | Title and Pause states; render `Level1HUD` in the Level 1 zone, legacy `HUD` otherwise; rotate/fullscreen gate; settings provider; memoised children | Medium: guard on `verdantSnapshot` |
| components/GameCanvas.tsx | Modify in steps | First extract with no behaviour change (camera rig, avatar, island, rocks, sky layers, planets, album presentation) into `src/level1/*`; then swap pointer and key handlers for `inputController`; then add the collect camera and the lighting arc (via `baseline`). Level 2 calls and the first-person bypass stay as they are | High: smallest possible steps |
| components/HUD.tsx | Leave | Remains Level 2’s HUD | None |
| components/ExperienceHUD.tsx | Restyle | Behind `theme`; stardust seek line | Low |
| components/IntroOverlay.tsx, LevelBriefOverlay.tsx | Modify | Use `SignalLog`; keep the lines | Low |
| components/TypewriterText.tsx | Leave | Check whether Level 2 imports it before any change | Low |
| components/AlbumJukeboxModal.tsx | Modify | `theme` prop, cover art, Esc and focus trap | Low–medium (shared) |
| components/CompletionOverlay.tsx, VictoryScreen.tsx | Restyle | Not yet read: inspect first | Low |
| components/TextureGenerator.ts | Extend | Cover-art cache; sky resolution by preset | Low |
| data/songs.ts | Modify | Optional `motif` field per song | Low |
| experiences/\*.ts | Minimal | Only palette hooks through `baseline`; Celestial Garden gets rose LOD | Low |
| experiences/CelestialEnvironmentSystem.ts | Extend after inspection | Stars and nebula layers | Low |
| experiences/utils/proceduralShapes.ts | Inspect, extend | Instanced simplified rose for far LOD | Low |

### New files

- `src/styles/level1-theme.css`; `src/ui/` primitives: `Button`, `GlassPanel`, `Toggle`, `Slider`, `Toast`.
- `components/Level1HUD.tsx`, `ConstellationProgress.tsx`, `SignalLog.tsx`, `TitleScreen.tsx`, `PauseMenu.tsx`, `SettingsPanel.tsx`, `AvatarCustomizer.tsx`, `TouchControls.tsx`, `RotateDevicePrompt.tsx`.
- `services/inputController.ts`, `deviceProfile.ts`, `settingsStore.ts`, `avatarSettings.ts`.
- `src/level1/CameraRig.ts`, `PlayerAvatar.ts`, `IslandTerrain.ts`, `RockField.ts`, `StarfieldLayers.ts`, `PlanetShaders.ts`, `AlbumPresentation.ts`, `LightingArc.ts`.

### Order and dependencies

0. Perf overlay and baseline numbers; extraction with no visual change.
1. Input, camera, touch and device flow.
2. UI system: tokens, primitives, HUD, Signal Log, menus (needs 1 for touch).
3. Performance foundation: presets, light consolidation, instancing (needs 0; gates 4–6).
4. World rebuild: island, rocks, sky.
5. Albums and the collection moment (needs 3).
6. Flower LOD and bloom polish.
7. Avatar and wardrobe.
8. Lighting arc (needs the baseline extension before any experience is touched), then polish and QA.

## Decisions I need from you before Part K

1. UI direction: the recommended hybrid, or one pure direction (D1)?
2. Camera: Option 1 free-orbit (recommended), or something else (E1)?
3. Add a Title screen before the intro, and should progress persist between sessions (it does not today)?
4. Avatar accessories: moon pin, flower sprig, scarf: which to include?
5. Mobile scope: landscape phones only, or tablets too?
6. Keep the personal greeting and Level 1 copy exactly as written?
7. Optional ideas from Part I: which, if any, to include in Part K?
