# Starmap 3.5.0 · Feature parity with 2.16

This checklist describes the public build. Its import tests use synthetic charts. Bring your own 2.x vault or JSON export to migrate a campaign.

## Foundation brought forward

- [x] Local launcher, browser UI, multiple campaigns, sample campaign, saving, JSON backup and restore, undo and redo.
- [x] Campaign dashboard, party, missions, fleet, timeline, adjustable Inspector and session notes.
- [x] Physical and gate network views, pan, zoom, search, map layers, star properties, placement and dragging.
- [x] Sector polygons, insertion and removal of corners, dragging, double-click framing, colors, visibility and sector summaries.
- [x] Directional, parallel, closed and GM-only gates with configurable delays and physical endpoints.
- [x] System entry, top-down and 3D orbital views, stellar axis and plane, nested bodies, stations, sites, belts and orbital editing.
- [x] Circular, elliptical and fixed positions, automatic periods, manual placement and three-click ellipses.
- [x] Two-click measurement, free points, search, light time and orbital ranges for supported pairs.
- [x] Independent fleet trips, gate routing, moving intercepts, mid-trip G changes, automatic braking, waiting, coasting, End Trip and Undo Trip for the latest flight.
- [x] Continuous clock, selectable speeds, manual advances, timed stops, monthly calendar, annual events and leap days.
- [x] Vault-backed campaigns, linked Markdown records, external edit detection, conflict review, saved public map on a local second screen.

## 1. Bring the campaign across

- [x] Read 2.16 GM JSON, including the vault copy and separate exported saves.
- [x] Copy the original vault into an independent campaign in the new vault. Preview changes, preserve the original, map IDs and note paths, flag duplicates, unmatched references and unsupported fields.
- [x] Preserve the absolute campaign date and time, orbital phases, movement records, messages, event recurrences, queued travel and trip history. Version 2 counts hours from midnight and version 3 counts minutes from noon.
- [x] Preserve physical coordinates and schematic layout, populations, settlement classifications, affiliations, sectors, overlays, previous outlines, custom labels, GM flags, visibility settings and gate pairings.
- [x] Preserve generated systems, stored seeds and settings, locked survey data, planetary surveys, terrain, climates, pins and all parent relationships.
- [x] Preserve ship berths, crew, passengers, character links and Companion IDs. Report any old trips that cannot be converted exactly.
- [x] Verify imported system, body, sector, overlay, ship, gate and character counts against a generated catalogue.
- [x] Exercise populated, barren and isolated systems, parallel gates and hidden locations on a generated network.
- [x] Reopen the migrated copy, export, restore and compare records, note links, public visibility and positions at several dates.

## 2. Obsidian and working copies

- [x] Extend manual Save and incoming changes with optional automatic outgoing sync, pause, pending state, resume and a persistent local working copy that survives browser restarts.
- [x] Review incoming and outgoing changes separately. Select outgoing changes, retain unchecked edits locally or discard them and restore saved values. Allow the clock to be discarded independently. Validate dependencies.
- [x] Preserve local experiments through reload and separate JSON export. Suspend writes in player preview. Warn about conflicting edits and stale records.
- [x] Read old property names, including Meridian aliases, starmap-id and existing wikilinks. Preserve custom prose, aliases and unrelated properties.
- [x] Extend note handling with optional creation, existing-note selection, custom paths, deferred creation for empty systems, and relinking after renames or moves by stable ID.
- [x] Discover PC and NPC notes made directly in Obsidian. Resolve location, vessel, affiliation and crew changes, including unassignment.
- [x] Generate system connection lists and the editable **Gate network.md** table. Support new rows, parallel links, direction, open/closed/unlink, automatic or explicit delays and GM visibility.
- [x] Restore linked parent, fixed-to, surface-of, satellite and surface-location fields. Add collapsed child lists. Migrate old orbital parameters to the campaign index.
- [x] Create and update organization rosters, holdings, vessel manifests, system surveys, planetary surveys and location notes.
- [x] Link event notes to objects and the timeline. Generate **Timeline.md** with a Chronos block. Keep custom prose outside managed sections.
- [x] Verify that editing, unlinking or removing a record preserves existing note files and unrelated content.

## 3. Atlas, visibility and navigation

- [x] GM/player preview switch inside the GM application. Default new ships to GM only. Extend visibility to individual people, vessels, locations, bodies, overlays and events.
- [x] Hide private descendants and references in names, counts, search, labels, route details, notes and exports. Keep organizations and holdings private.
- [x] Restore independent overlay outlines, visibility switches, inspection and swapping with the previous outline.
- [x] Extend sector summaries with compact expandable population, settlements, ships, people, locations and connections. Verify positions while ships cross gates.
- [x] Restore clickable PC and linked NPC markers, onboard travel and character location labels. Show ship speed on hover or highlight.
- [x] Separate inspect, center once and follow. Track across gates. Zooming out exits near the same star and ends follow. Preserve camera position after edits, deletion and switching layouts.
- [x] Extend consistent searchable pickers to every location, berth, gate, sector, parent, group and linked-object field. Include distinguishing context, keyboard selection and clear.
- [x] Provide compact editing menus, Escape cancellation, responsive forms, bottom Inspector on phones, persistent actions, readable search and stable map proportions while resizing.
- [x] Restore portable read-only player HTML export with physical and network layouts, star search, pan, zoom, selected-star tracking and public destinations grouped by parent. Test the exported data itself for leaks.

## 4. System viewer and reference data

- [x] Support large moon catalogues and nested imported planetary systems. Preserve catalogue masses, radii, orbital elements and unknown values.
- [x] Default to eight visible Jovian and fourteen Saturnian moons. Search reveals minor moons. Verify frame rate, small-body culling, marker overlap, star colors and Saturn’s rings.
- [x] Toggle the habitable-zone band in system view and Layers. Show heating limits using stellar properties.
- [x] Extend body metadata with physical dimensions, gravity, density, population, affiliation, classification, notes and generated survey summaries.
- [x] Separate satellites from surface locations. Support cities, mines, bases, ports, biodomes and other sites. Enforce valid orbital parents.
- [x] Extend measurement to nested families using the common moving parent. Verify intersecting ellipses return zero geometric minimum, extrema remain distinct from timed encounters and Atlas distances stay physical in network view.
- [x] Preserve unpaired gate endpoints when requested, automatic gate delays, custom clusters and endpoint reuse. Verify crowded parallel lanes remain individually accessible.

## 5. People, groups and ships

- [x] Distinguish PC, NPC, crew, passenger and unplaced states. Add timestamped movement history and restore locations when moving the clock backward or forward.
- [x] Create and edit organizations. Assign people, ships and holdings, browse each roster and find controlled locations. No faction territory layer is required.
- [x] Add ship owner, cargo, group, home berth, configurable default acceleration and visibility. Surface current speed, passengers and crew.
- [x] Search a crew roster by person or group, expand members, add individually or all, board at campaign time and demote removed crew to passengers. Retain imported crew assignments.
- [x] Extend route planning with invitations to eligible ships at the same berth. Check availability and acceleration, preview the shared route and synchronize departures.
- [x] Distinguish a trip-specific G setting from a persistent ship default. Retain earlier burns after edits and account for later scheduled flights.
- [x] Keep multiple trips and rest intervals per ship. Undo only the latest assignment, preserve earlier itineraries and allow historical inspection and replay. Verify End Trip during acceleration, braking, waiting and docking.
- [x] Preserve the newer ability to start a trajectory from a moving coast.

## 6. Time, events and communication

- [x] Extend events with searchable multiple links to people, ships, bodies, systems and locations, GM flags, optional notes enabled by default and reciprocal links.
- [x] Use the campaign date picker throughout. Clearing a date starts from campaign time. Provide Now and default birthdays and holidays to annual recurrence.
- [x] Combine events, character movements, trip milestones, arrivals, outgoing messages and deliveries into one timeline with date jumps, monthly filtering and linked record inspection.
- [x] Rewind across multiple trips and movements without losing historical positions. Verify forward replay stops once at each relevant time, including simultaneous events.
- [x] Restore Send Message with searchable senders and recipients across systems, ships, people, planets and stations. Reject unplaced participants.
- [x] Compute light-speed delivery from positions at transmission. Support local direct, interstellar direct and directional open-gate relays. Include endpoint travel and omit ship queues.
- [x] Track message text, route, sent time, ETA, delivery state and history. Pause the running clock on delivery.

## 7. System generator

- [x] Dedicated generator workspace for new stars, populating empty stars and revising existing systems. Place by map click, preview, cancel and apply as one undoable edit.
- [x] Reproducible seeds, generator versions and saved settings. Edit or reroll the star, class, mass and metallicity. Restore weighted stellar colors and catalogue suitability estimates.
- [x] Model age, luminosity, temperature, disk solids, gas lifetime, ice line, formation history and current habitable zone.
- [x] Restore weighted, sparse rocky, compact chain, mixed small planets, cold giants, migrated giant, scattered giants and variable Sol-like architectures with tooltips.
- [x] Restore eight tuning controls and reset defaults. Include average planet count, count variation, minimum Hill spacing, planet mass, giant odds, eccentricity, moon abundance and dwarfs per belt.
- [x] Allow required, excluded or unrestricted rocky candidates, optional giant exclusion from the habitable zone, circular-only orbits, moons, debris belts, population and independent unpaired gate generation.
- [x] Generate rocky worlds, sub-Neptunes, giants, moons, belts and dwarf planets with plausible spacing and orbital safety checks. Allow unexplored systems, colonies and outposts.
- [x] Lock planets with their moons, optionally lock the star, add extra planets, restore originals, review replacements and protect notes, facilities, saved surveys, travel and assignments.
- [x] Restore linear AU ruler, numbered ticks and subdivisions, muted galaxy background, planet sizes, eccentric spans, belts, habitable band, hover details and compact planet rows with expandable moons.
- [x] Show mass, radius, density, gravity, flux, orbital extremes, period, formation pathway and warnings. Include passage calculator, Markdown survey download and Obsidian publication.

## 8. Planet generator

- [x] Seeded, editable surveys for rocky planets, moons, asteroids, dwarfs, sub-Neptunes, ice giants and gas giants. Support world-type overrides and reference worlds.
- [x] Inherit stellar age, activity, metallicity, luminosity, orbit, eccentricity and formation data. Use the parent’s stellar orbit for moons.
- [x] Calculate absorbed energy, albedo, internal heat, atmospheric pressure and greenhouse warming. Edit gas abundances in percent or ppm, validate totals and support vacuum.
- [x] Model rotation, axial tilt, seasons, atmospheric and water heat storage, water inventory and frozen coverage. Display Celsius and Fahrenheit.
- [x] Generate geology, interior, materials, magnetic field, atmospheric shielding and relative surface radiation.
- [x] Use one-bar atmospheric conditions, hydrogen-rich compositions, deep water and floating facilities on giant worlds.
- [x] Restore automatic life, lifeless, forced life and selectable development stages beyond microbial life.
- [x] Restore compatibility percentages and all eight food outcomes from No through Earth-Like. In the test population, about 72% of living worlds scored below 35% and 0.4% were Earth-Like.
- [x] Score soil for Earth plants independently with correlation and occasional extreme outliers.
- [x] Suggest settlements, research stations and appropriate facilities. Offer optional discoveries inside relic survey overlays. Create sites and notes separately without overwriting existing population.
- [x] Preview, save, undo and reopen surveys. Preserve the original orbit and classification, review changed inputs, protect surveyed families and publish linked notes.

## 9. Surface atlas, climate and weather

- [x] Rotatable zoomable globe and flat map with coordinates, 30° grid, point inspection, independent terrain seed, preview, reroll and save.
- [x] Continental drift with 5–28 plates and 0–250 million years of evolution. Show collision, spreading and shear boundaries, plate identity, terrain elevation and basin depth.
- [x] Restore terrain, climate, relief, plates and rivers layers. Include gas-giant atmospheric maps with seven cloud palettes.
- [x] Edit mean temperature and equivalent water depth from the atlas. Preserve ocean basins below freezing and distinguish open water, sea ice, land ice and seasonal snow.
- [x] Generate drainage, tributaries, rainfall and melt runoff, river paths and seasonal freezing. Distinguish hot and cold deserts and other moisture and temperature biomes.
- [x] Restore host-star, atmosphere and biosphere dependent alien pigments, manual palettes and color locks across rerolls.
- [x] Simulate regional climate by latitude and season with the original 24 orbital samples and 64 × 32 regional grid or equivalent results. Include elevation, ocean currents, coastal moderation, clouds, ice feedback and seasonal lag.
- [x] Compare annual equatorial and polar means. Show local annual and seasonal means, elevation, region and seven-day weather forecast collapsed by default.
- [x] Show local solar day, daylight and darkness, sunrise, sunset and polar conditions. Toggle day/night shading off by default. Preview equinoxes and solstices without advancing campaign time.
- [x] Create locations by clicking, pin existing sites, move, locate and unpin without deleting the site. Preserve coordinates across rerolls and link optional notes.
- [x] Measure multi-point great-circle paths with segment and total distances, pin snapping, undo point, hide, resume and clear.
- [x] Export the active layer as a 1280 × 640 equirectangular PNG without UI or labels. Persist generation inputs and pins in campaign data.

## 10. System Studio exchange

- [x] Retain a versioned, standalone offline player tool without GM data, vault or server. Match the system viewer, planet editor, globe and generation results.
- [x] Create, revise, add moons, pin sites, reopen and export a single .system.json. Test existing 2.16 submissions.
- [x] Import into the GM chart with validation, preview, unique naming, fresh internal IDs, remapped parents, GM-only choice and click placement. Leave external gate connections for the GM.
- [x] Generate linked notes by default for the system and every imported object, including moons, gates, surveys and pinned sites. Respect sync review and allow opting out. Undo as one operation.

## 11. Player Companion and party management

The Companion and party host share locations with the GM chart. Character sheets and Starfinder rules live in the separate party store.

- [x] Host and stop a local HTTPS table, invite and pair devices, support offline reopening and later synchronization, show connection state and preserve character backups.
- [x] Match roster members to existing map characters or create private records. Support automatic hosted roster loading and manual clipboard transfer. Unlink without deleting history.
- [x] Publish character locations to party cards. Keep party visibility independent of GM map visibility. Preserve shared portraits, class, level, HP and AC.
- [x] Create and edit PCs and GM-controlled NPCs. Hide, show, revoke, replace devices, approve access requests, disconnect, soft-delete and restore. Distinguish duplicates by ID.
- [x] Open the same sheet from the GM dashboard while a player is offline. Merge independent edits, review conflicts and preserve revisions, history and recovery exports.
- [x] Retain Starfinder 2e sheets, guided level-one Human builds for Envoy, Mechanic, Operative and Soldier, resumable drafts, heritage, background, class paths, boosts, skills, feats, review and manual overrides.
- [x] Preserve campaign skill and proficiency rules including Proficiency Without Level, feat browsing, prerequisite guidance, Hephaistos JSON import and Companion JSON round trips.
- [x] Preserve inventory, starting credits, equipment catalogue visibility, purchases, GM-issued and custom gear, quantities, equipping, armor effects, Bulk, carrying limits, undo and GM notifications.
- [x] Test offline edits, reconnection, replacement devices, restored characters, backup import and party location updates during travel.

## 12. Ship management and paired controls in 3.3

- [x] Open a dashboard for any ship, keep legacy ratings optional and supply editable defaults for missing values.
- [x] Track damage, shield points, component status, stock limits, cargo mass, crew assignments, berths, service reminders, portraits and deck plans.
- [x] Reflect specifications and condition in Obsidian Properties. Generate ship summaries and preserve the detailed lists and images in campaign backups.
- [x] Grant access by linked sheet and crew status. Preview filtered views, limit individual controls, exclude private entries and keep ship data out of offline sheets and player map exports.
- [x] Check fresh permissions for every update and image. Handle concurrent item changes, stale clients, paused sync, hidden sheets and revoked devices.

## 13. Missions and sessions

- [x] Track named objectives, deadlines, rewards, consequences and outcomes. Keep existing four-step missions and exclude completed work from the dashboard.
- [x] Search linked records and open mission and session details from the Inspector, campaign calendar or timeline.
- [x] Plan a session, check preparation tasks, write GM notes, wrap up with a summary and carry unfinished work into the next session.
- [x] Keep individual Markdown notes, editable checkboxes, links and the original general notebook through a backup and restore.
- [x] Share selected player briefings and optionally their objectives. Keep the live player's chosen panel open as time advances and filter events by visible sectors and gates.
- [x] Show named moves during review and choose whether to move at the saved time or keep dated moves when leaving the clock unchecked.
- [x] Prepare inactive missions privately, then activate them without automatically sharing their details or exposing deadlines early.
- [x] Create and edit sessions in place. Search and expand individual pages, keep one folder per session, and preserve the caret and scroll position during autosave.
- [x] Migrate older main notes and refresh links. Keep additional pages in sync through Obsidian edits, renames, paused publishing, conflict review and GM export.
- [x] Show week grids in date pickers, align mission and time controls, preview negative clock intervals and place docked ship pins closer to their stars.

## Compatibility decisions

- The GM runs the application locally. Node.js serves the interface and manages local files. Player Studio, player atlas exports and individual character sheets still work as standalone HTML.
- The interstellar atlas remains 2D. The orbital viewer adds an optional 3D projection to the original top-down view. The campaign map is independent of the Starfinder-specific Companion.
- Imported dates keep the 2.x epoch. Timed actions round to campaign minutes. Travel uses planned acceleration and braking, with moving Keplerian endpoints. Complex orbital distance ranges are estimates of geometry. Surface climate and biology are worldbuilding models.
- Restoring a chart does not pair devices. The private Companion directory, vault attachments and Obsidian configuration need separate backups. Existing 2.x sheets can be copied into a party as hidden, disconnected records.
- Autonomous economies, combat, interactive ship models, full gravitational simulation and player requests for GM approval were outside the 2.16 feature set.

## Verification record

The tests cover representative workflows, including failures and recovery.

| Evidence | What was checked |
| --- | --- |
| Migration and restore | Synthetic network topology and dates, positions at four times, saved trips, notes, crew and exported campaign recovery |
| Vault and sync tests | Nested paths, moved files, aliases, prose and property edits, reciprocal links, concurrent edits, opt-out, paused restarts and selective pushes |
| Journal checks | New campaign through wrap-up, inactive missions, deadline interrupts, rewinds, Markdown checkboxes, notebook folders, stale writes, duplicate names, search, live editing, player privacy and export recovery |
| Atlas and flight tests | Projection against Kepler positions, ruler extrema, visibility filtering, convoy scheduling, changing thrust over multiple trips, interrupted travel, multi-hop navigation and replay |
| Survey comparisons | Seeded planet and system models, offline generation, import and export |
| Science tests | 150 export and import cases, 25,000 biosphere trials, gas mixtures, seasonal changes, polar gradients, ice, rivers, forecasts and surface measurement |
| Chromium workflows | GM tools, phone-sized layouts, live and paused saves, synthetic chart, group search, trips, player tools, orbital map, offline exports, pinned site import, timelines and local party dashboard |
| Firefox desktop checks | Headless chart import, ship dashboard, mission editing, inline session fields, notebook tabs, date grid, Jovian and Saturnian moon views, 3D zoom, measurement, calendar, event save, player preview and generator |
| Companion suite | Local HTTPS, roster, pairing, offline queue, edits, approvals, replacement devices, NPC management and recovery with simulated clients |

Screen checks use headless browsers. Phone sizes are emulated. A physical phone pairing, certificate setup on a player's own device and a full game on the table's Wi-Fi remain untested. The tests also do not cover every hand-edited vault, third-party plugin or possible seed.

See the [GM guide](README.md) for setup, sharing boundaries and test commands, the [Companion guide](Player%20Companion%20guide.md) for hosting, and the [player quick start](Player%20quick%20start.md) for the offline tools.
