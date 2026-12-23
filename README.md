# Starmap 3.5.0

![A spacecraft passing a sunlit planet](public/hero.jpg)

Starmap is a local campaign manager for science fiction tabletop games. Build a star system, survey a planet, plot a voyage and track what happens along the way. Missions, session notes, ship movements and the atlas share a campaign clock. The map works with any ruleset. Obsidian and the Starfinder 2e Player Companion are optional.

## Get started

1. [Download Starmap 3.5.0](https://github.com/CaptianSwift11/Starmap/archive/refs/tags/v3.5.0.zip) and extract the ZIP to a writable folder.
2. Install [Node.js](https://nodejs.org/) 18 or newer. Open a terminal in the folder containing `server.mjs` and run `node server.mjs`.
3. Open the private address printed in the terminal. Choose **New campaign** for a blank chart or **Sample campaign** to explore *The Lantern Route*.

**For players** · Open [System Studio](Starmap%20System%20Studio.html) or [Player Companion](Starmap%20Player%20Companion.html) from the extracted folder. Both HTML tools work offline without Node.js. See the [player quick start](Player%20quick%20start.md).

**New in 3.5** · [Sessions](#run-a-session) opens directly for editing. Keep a main note and separate pages for encounters, clues or rulings in each session folder. Prepare undiscovered missions under **Inactive** and [rewind campaign time](#clock-messages-and-events) by a custom interval. On a phone, use **More** to reach Missions and Sessions.

## Start and stop

On Linux Mint, double-click **Start Starmap 3.sh** and choose **Run**. From a terminal in this folder, run `sh "Start Starmap 3.sh"` or `node server.mjs --open`. Use Node.js 18 or later and a recent desktop browser. The GM app needs no Python, npm install, internet connection or Obsidian plugin. The optional Companion LAN service uses OpenSSL.

To use an existing external campaign after installing to a different folder, choose **Campaigns → Open v3 folder** and select its campaign directory. The release ZIP omits live campaign data, server credentials and saved sheets.

The launcher reopens the same build if it is running. It tries 127.0.0.1 on port 8745, then a free local port if occupied. An older build can still be running on another port. Use one GM editing tab per campaign.

Save your changes and select **Campaigns → Shut down server** when done. Closing a tab leaves the host running. Shut down from the matching GM tab to stop its player displays and Companion tables too.

## Choose a starting point

| In Campaigns | Result |
| --- | --- |
| A campaign name | Reopens its saved chart and any private draft |
| New campaign | Empty chart at noon on 17 March 2342 |
| Sample campaign | Independent copy of The Lantern Route for trying the tools |
| Import 2.x vault | Preview an existing folder containing Starmap/Starmap.json and bring its Markdown into a new campaign |
| Import | Restore a GM JSON export into a separate campaign or convert a 2.x GM JSON file |
| Open v3 folder | Register an existing campaign in place using the folder that contains Starmap/Index.json |
| Save as | Copy the current working chart and its notes into another campaign |
| Export JSON | Download a private backup including unsaved map changes and queued note text |

If a migrated campaign is already listed, open it by name. Importing again creates another independent copy. A 2.x vault import reads the saved disk version. Export any changes still confined to an old browser first. Check the counts, warnings and proposed name before committing. Travel and movement times use the nearest campaign minute. The importer preserves the original epoch, 2.x automatic orbital periods, physical and schematic coordinates, gate pairings, surveys and IDs where possible. Shared note paths get separate records. The original stays in place.

### First five minutes

1. Open **Sample campaign**. Drag the Inspector's left edge to widen it. Wider layouts show more columns. Double-click the divider to reset it.
2. Press **/** and search for Vale. Open its system from the Inspector. Try **Measure**, then click two bodies or free points. Search in the lower left to pick a distant target.
3. Open **Fleet** and choose a docked ship or add one in Arden. Select **Schedule trip**, choose a berth and target, then review the requested G setting and ETA.
4. Click the date. Add an event with **+ Event or holiday** and mark it as an interruption. Run the clock and watch the stop.
5. Use **Campaigns → Preview player view** before sharing. Return to the GM view and save with **Ctrl+S**.

## Obsidian and backups

Use **Choose folder** to select a vault that already contains a `.obsidian` directory. Starmap creates a new campaign subfolder. Leave the path blank for a self-contained folder under `Campaigns/` that you can open as its own vault. The vault control shows the campaign's actual location. **Copy to vault** creates a new copy.

The desktop app owns the connection. Edit the Markdown in Obsidian, then wait for an idle check or use **Check now**. Write YAML properties at the top of each note. You can collapse Properties in Obsidian. Freeform text belongs outside the Starmap 3 start and end comments. Generated sections contain collapsible child lists, rosters, connections and survey data. Saving refreshes them.

Use **Pause sync** in the footer before experimenting. The same control becomes **Review & push**. On smaller screens, open **More → Obsidian vault**.

### Choose how changes travel

| Mode | Incoming Obsidian edits | Outgoing map edits |
| --- | --- | --- |
| Manual | Checked while idle, normally every five seconds | Save explicitly. The Markdown editor saves text separately. |
| Live sync | Checked while idle | Publishes after editing stops, including after the clock pauses |
| Pause | Held until an explicit check or review | Keeps a private working copy, including queued Markdown. No automatic push. |

For a trial run, pause sync before advancing time. Wait for the pending state, reopen the campaign if needed, then choose **Review & push**. Uncheck **Campaign clock** to leave time out. Select **Discard unchecked edits and restore saved values** to rewind the chart to the saved time while keeping the selected edits. Leave that box empty to retain unchecked changes privately. Push or discard all pending changes before resuming live sync. Keep dependent records together, for example a new system and its planets.

If you keep a character move and leave the clock unchecked, **At the saved time** applies that character's final placement immediately. It drops intermediate trial stops and keeps existing history. Choose **Keep their recorded dates** to preserve the moves as scheduled. Mission deadlines, session dates and trips keep their own campaign times.

If the same field changed on both sides, **Review edits** asks which value to keep. Independent fields merge. Applying a merge resets chart undo history. Review overlapping Markdown in the note editor. A missing linked note, invalid reference or malformed property stops publication until corrected. The GM preview suspends vault activity. The live table reads public data from disk, so direct edits to your vault can appear there.

### Where data lives

- **Locations** groups system notes by sector. For example, a sample world is under `Locations/Unassigned Sector/Arden System/Planet/Vale/`. The original sector assignment takes priority over border geometry. Systems with neither go in **Unassigned Sector**. Existing custom note paths stay in place.
- **Markdown** owns names, editable properties and prose. Preserve `starmap-id` and `starmap-record`. Renaming or moving a linked note inside the campaign keeps its identity. Edit `starmap-name` to rename a record on the map.
- **Starmap/Index.json** stores the clock, membership and paths, unlinked records, borders, orbital elements, surveys, pins, movements, voyages, messages and other simulation data. Leave it to the app.
- **Missions/** contains mission notes. Each session has a folder under **Sessions/** with a main note and any supporting pages. **Notes** still opens the original **Session notes.md** notebook. **Starmap/Timeline.md** includes a Chronos block plus links to events, dated missions and sessions. Inactive missions stay off the timeline. The built-in timeline works on its own.
- **Lore/** holds supporting Markdown copied from older vaults, including templates. Keep a separate backup of attachments, plugins and vault settings.
- **Campaigns/&lt;ID&gt;/** stores the local campaign or a private Link.json pointing to the external folder. Live and paused modes store the synchronization choice and any outstanding local edits in `.working.json`. Use Export JSON to include those edits when moving computers.
- **Campaigns/.parties/&lt;ID&gt;/** stores Companion sheets, history, device credentials and local hosting data. Back it up separately. Keep it private even if the chart is public.

The GM JSON includes managed notes and imported supporting Markdown. For a full backup, also copy the complete vault and the entire Campaigns directory, including hidden files. A JSON restore gets a new campaign ID. Use **Open v3 folder** to reopen the original identity. An interrupted write can leave `Starmap/Pending.json` with before and after text. Preserve a copy of the folder and compare the journal to the files before attempting recovery. Starmap stops writes while that journal exists.

### Editing records from Obsidian

Inside a campaign, use **Obsidian note** on a record form to enable publication, select an existing note or choose a path ending in .md. An empty star can stay in the index until it needs a note. Systems and locations use nested folders. Unlinking or removing a record leaves its existing Markdown on disk.

The table shows common editable properties. Each property in the right column has the prefix `starmap-`. Use a quoted wikilink when a reference has a note. Otherwise keep the stable ID.

| Record | Properties |
| --- | --- |
| All records | name |
| System | star, mass-solar, x-ly, y-ly, population, settlement, habitable, authority, staffed, group, gm-only |
| Body or location | kind, parent, orbits, fixed-to, surface-of, population, radius-km, description, site-type, group, gm-only |
| Surface pin | latitude and longitude in degrees on a saved surface. Clear both values to unpin. |
| Sector or overlay | color, gm-only |
| Gate | source, target, source-port, target-port, direction, open, delay-minutes, auto, gm-only |
| Person | role, character-type, class, hp, max-hp, location, crew, group, gm-only |
| Organization | description. Change individual group links to update membership and holdings. |
| Ship | owner, cargo, group, g, gm-only, registry, ship-class, builder, length-m, dry-kg, capacity-kg, bunks, bays, hull, hull-max, shield, shield-max. Enter current and maximum points together. Use the voyage planner for movement. |
| Event | date, category, annual, interrupt, detail, links, gm-only |
| Mission | goal, detail, status, deadline, interrupt, links, reward, consequences, share, player-brief, share-objectives. Original missions retain progress from 0 to 4. |
| Session | date, ended, status, summary, links. Edit the preparation checklist and private notes in the body. |
| Session note | session links to the main note. Use the body for private Markdown. |

To add a person in Obsidian, create a Markdown note inside the campaign with a top section like this. Replace the sample vessel with a unique existing ship or leave location blank and set crew to false.

```yaml
---
type: npc
starmap-name: Port engineer
starmap-class: Engineer
starmap-location: "[[Sunward]]"
starmap-crew: true
starmap-gm-only: true
---
```

After discovery, save the chart to assign stable properties. Use `type: pc` for a player character. Set crew to false for a passenger. People can also be unplaced or placed at systems, surface sites, planets, moons and stations. Movement is recorded at the current campaign time.

**Starmap/Gate network.md** has an editable table. Keep existing IDs and endpoint columns. Add a row with ID `new` and two system IDs or unique names to add a lane. Valid directions are `both`, `ab` and `ba`. Use `open`, `closed` or `unlink` for status, `auto` or hours for the delay, and `yes` or `no` for GM only. Deleting a row alone leaves the link intact. Use Check now, review and save to regenerate the directory.

## Atlas and systems

- Use **Physical** for placement and **Gate network** to inspect connectivity. The schematic has its own coordinates. The ruler always reports physical distance, including in network view. Use two systems in the schematic. Choose **Physical view for free points** to measure between arbitrary coordinates.
- Drag to pan, use the wheel or zoom controls, and double-click to focus. Select a system, choose **Enter system**, then zoom back out to return near the same star. Selecting a ship in search opens its Inspector. **View in system** centers once and **Follow** tracks it.
- Double-click a star or zoom in over it to enter a system. Positive Y points up. Parallel gate lanes share a line on the chart. Select either system to inspect individual lanes.
- **Layers** controls the galaxy, grid, labels, gate links, outposts, unconnected stars, ships, characters, sectors, overlays and habitable zones. Each overlay has its own outline and visibility. A layer switch affects display. Use **GM only** for secrets.
- Use **Add system**, click a point and enter the system properties. **Drag to move** lets you adjust it. In **Sectors & borders**, draw vertices, click an edge to insert a point or drag a corner. Double-click a sector to frame it. Expand the Inspector lists for population, settlements, ships, occupants, locations and connections. On a narrow map, editing actions sit under **Edit** or **Tools**.
- Select a star to manage gates. A new lane gets orbiting endpoints. Edit a gate to reuse available markers, switch direction, apply a manual or automatic delay, close it or hide it. Parallel lanes keep their own settings. Unlink an individual lane to retain both markers for later use. Reassign occupants and check travel history before retiring a referenced marker.
- **Measure** takes two clicks. Click a marker to follow its changing position or empty space for a fixed point. Search is available on the map. Readouts include light travel time. Orbital minimum and maximum describe possible geometric separations along the paths. They do not predict synchronized encounters. Complex nested or inclined cases use numerical estimates.

### Orbits and reference bodies

**Top down** is the default. In **3D**, drag to rotate and Shift-drag to pan. The amber axis indicates stellar north. The faint grid lies in the reference plane. **Grid & north** controls both.

Use **+ Body** in a system or **Add satellite** on an orbiting parent. Choose a circle, ellipse or fixed offset. In three-click ellipse placement, set the nearest point, then the farthest distance, then the current bearing. The farthest point lies opposite the nearest point. **Edit & manage** contains orbit and position controls. Press Escape to cancel.

Native periods in days use `365.2569 × sqrt(a³ / M)` with semimajor axis in AU and combined mass in solar masses. Imported automatic orbits use the original `365.25 × sqrt(a³ / parent mass)` convention to retain orbital phase. A manual period overrides either calculation. Phase is mean anomaly at noon on 17 March 2342. Gates orbit by default. A fixed object keeps a constant offset from its parent.

A belt is an annulus. Place dwarfs around the star at belt distances. Surface sites, including bases on moons, appear separately from orbiting children. Add satellites to the parent body of a surface installation. When importing a Sol catalogue, Starmap keeps minor moons searchable. Eight Jovian and fourteen Saturnian moons are eligible by default, with overlap and scale checks. **Minor moons** reveals the rest.

## People, organizations and navigation

Use **Party** for PCs, NPCs and groups. A character can board as a passenger or join the crew. From **Fleet**, select a ship and use **Manage crew** to search for a person or expand a group and add members. Removing a crew assignment leaves the character on board. Adjust Location to disembark. Crew and passengers travel with the ship. **Groups & holdings** lists members, ships and controlled places.

Use **Party** to find a PC or NPC, select the person and choose **Move character** in the Inspector. Search for a location or vessel and choose whether they join the crew.

**Fleet → Choose party vessel** sets the dashboard focus and default Atlas marker. Use **Edit & manage → Edit ship** to pin another ship and choose its color. Use **Change berth** to relocate an idle ship immediately, including docking it aboard a carrier. End active travel and remove onward bookings first. Docked ships follow their carrier across gates. A ship berthed inside another ship shares its carrier’s marker unless pinned or designated as the party vessel. Inspect the carrier’s **Berthed ships** list or use Fleet to select it. A new ship starts GM only. Set its owner, cargo, organization, berth and normal G setting in the editor.

1. Select **Schedule trip**. Choose a departure berth if one is needed. An unberthed ship can start in a 1 AU parking orbit. A coasting ship starts from its current trajectory.
2. Search reachable destination systems and choose a gate, mapped destination or another ship. If a target changes systems before interception, try another departure time. Select a lane per hop, or use **Stops, traffic & departure** to optimize approaches, add intermediate stops, set layovers or delay departure.
3. Select the requested acceleration from 0.001 to 10 G. Eligible ships at the same berth can join the departure. Each needs sufficient acceleration and availability. Review the projected burns, waits and ETA before starting.
4. **Adjust Gs** replans the remaining burns from the current position and velocity. Stronger braking can override a reduced setting to make a safe rendezvous. Choose whether to update the ship default and later bookings. Earlier burns remain in the record.
5. **End trip** cancels the remaining itinerary. In flight the vessel coasts from its current state. During a wait it stays at the gate or stop. **Undo trip** removes the latest booking or restores the previous departure state. When undoing an active or completed trip you can also rewind the whole campaign to departure. Use Travel history to revisit earlier journeys.

The flight model uses moving Keplerian targets and three-dimensional constant-acceleration segments. It leaves out powered-flight gravity, collisions, fuel and relativistic effects. Older timed crossings without recorded burns finish on their existing schedule.

## Ship management

Open **Fleet → Ship dashboard** beside any ship, or open the party vessel from the main dashboard. Existing ships keep their voyages, occupants, notes and berths. **Quick setup** offers optional starting values for missing ratings and empty lists. You can skip it and fill in **Specifications** yourself. The values are campaign choices and use no particular RPG rules.

- **Overview** shows the current voyage, arrival, capacity, damage, shortages and upcoming work. Select an alert to jump to the relevant section. The GM log keeps up to 120 changes with campaign times and names.
- **Systems** tracks hull, shields and individual components. Click the current points to adjust them. A component can also be manually offline.
- **Stores** tracks fuel, ammunition, consumables and low-stock thresholds. The cargo total uses the quantity and unit mass of each manifest entry. Supplies, people and docked vessels are excluded from that total. Stock use is manual. Warnings leave the GM in control of travel and capacity.
- **Crew & hangar** uses the existing passenger list and berths. Use **Manage crew** first, then edit a duty station to assign someone. A person who leaves the crew is shown as away. Berthing an available ship here moves it immediately with its occupants.
- **Service** schedules one-time or recurring work. A job can pause the clock when due. Open its timeline or calendar entry to return to the ship. Completing a recurring job schedules the next service from completion. Rewinding campaign time keeps recorded repairs, damage and stock edits.
- **Images** accepts a portrait and deck plans. The campaign stores resized JPEG copies, up to ten images per ship and 12 MB of encoded images across the campaign. New images are GM only by default.
- **Sharing** starts off. Pair a device through **Party → Player Companion**, match its sheet in **Party links**, then choose **Edit permissions**. Choose the viewers, visible sections and any controls to allow. Preview as a linked character and **Save** to publish. A GM-only Atlas ship can be shared here. That reveals its identity and specifications to the chosen viewers. See the [Companion guide](<Player Companion guide.md#share-a-ship>) for the full workflow.

When a ship has an Obsidian note, its specifications and point totals can be edited in Properties. Collapsible lists summarize the crew, stations, supplies, cargo, components, maintenance and activity. Edit these lists in Starmap. Their records, permissions and images live in the campaign data and travel with a GM export. Keep the vault private.

## Missions and sessions

### Set up a mission

Preparing a hook for later? Set **Status → Inactive**. The mission stays in **Missions → Inactive** and **All**, out of the dashboard, clock reminders, timeline and player log. Select **Activate mission** when the party finds it. Activation keeps the mission private until you enable sharing. Making a shared mission inactive turns sharing off.

1. Choose **Missions → New mission**. Give it a name and a goal. Press **Enter** in an objective to add another. Use the arrows to reorder them. With no named objectives, the goal becomes one checkable objective.
2. Search **Connections** for people, organizations, ships, systems, places, sectors, gates or events. Pick more than one. Their Inspectors and linked Obsidian notes point back to the mission.
3. Set an optional deadline with the campaign calendar. By default, advancing time stops there while the mission is active. Turn off **Pause the clock at the deadline** for a reminder. A deadline leaves the outcome up to you.
4. Choose **Apply mission**. Check objectives in the detail pane. The last check completes the mission. **Resolve…** also lets you record a failed or abandoned outcome and edit the reward and consequences. Those fields are GM reminders. The app leaves inventory and funds alone.
5. Find closed missions under **Completed**, **Failed** or **Abandoned**. **Reopen** keeps prior checks and clears the final one if all were checked. A completed four-step mission reopens at 3/4. To replace an old counter, edit the mission, add names, and mark the matching tasks complete.

**Player visibility** starts off. **Share in the player mission log** publishes the title, status, progress count, deadline and separate player briefing to the player atlas. **Also show objective names and checks** includes the full checklist, including unfinished objectives. Review those names for spoilers. The goal, GM briefing, rewards, consequences, connections and sessions stay private. Check **Campaigns → Preview player view → Missions** before sharing. Save to update the live display. An already distributed HTML snapshot stays as exported.

### Run a session

1. Choose **Sessions → New session**. A blank planned session appears with its title selected. Type over the title or keep the number. Edit the summary, status and prep tasks in place. Press **Enter** in **Add a prep task** to add it. **Link record** finds missions, people, vessels, places and events.
2. Select the date in the session header, choose a campaign date and time, then **Set dates**. Planned sessions appear on the timeline without pausing the clock. Choose **Start session** to use the current campaign time as the actual start. One session can be in progress at a time.
3. **Write notes** takes you to the selected page. Use **Add note** for another private page. Edit its title directly. **Read** shows headings and links, **Edit** returns to Markdown, and **Expand** gives the page the width of the workspace. A unique link such as `[[Redhook|the yard]]` opens the location in the Inspector. Search Sessions by page title or text, or use the campaign search to open a page by title.
4. In live mode your changes save when you stop typing. In manual mode use **Save** or **Ctrl+S**. In paused mode use **Review & push**. When pushing new pages, include their session too. **Open in Obsidian** opens the selected page once saved. **Detach** removes a supporting page from Starmap and leaves any saved file on disk.
5. Choose **Wrap up** to mark the session finished and enter a recap. The end defaults to the current campaign time. If you've rewound past the start, set a valid end date in the header. **Plan next session** brings forward unfinished prep and linked active missions. All prose and completed work stay in the previous session.

**Session notes** on the dashboard opens the session in progress. **Notes** on the navigation bar always opens your general notebook.

### Edit the journal in Obsidian

Create a mission or session in Starmap first. Open its note after saving. Use normal Markdown checkboxes under **Objectives** or **Preparation**. Add, reorder or tick tasks between the Starmap task comments. Leave one objective on a named mission. Put prose outside the generated and task sections. The session body is the same Markdown you edit in **Write notes**.

For a session called **Session 1**, the vault layout looks like this.

```text
Sessions/
  Session 1/
    Session 1 main note.md
    Clues.md
    Encounter notes.md
    Rulings.md
```

The first save in 3.5 moves older flat session files into their own folders and refreshes Starmap's links. Live sync does this automatically. Renaming a session in Starmap moves its managed notes together. Existing names are protected with a numeric suffix when needed. Handwritten links that use a full old path may need updating.

Create a plain Markdown file in a saved session folder to add a page from Obsidian. Starmap picks it up on refresh and assigns its identity on save. Its `starmap-session` property links to the main note. Keep supporting pages directly alongside the main file.

Use **Properties** for the fields listed above. Dates use `YYYY-MM-DDTHH:mm` in campaign time. Mission statuses are `Inactive`, `Active`, `Completed`, `Failed` and `Abandoned`. Session statuses are `Planned`, `In progress` and `Finished`. Changing a mission status in Properties takes priority over simultaneous checkbox changes. Otherwise, checking and unchecking tasks updates completion. The next save refreshes generated summaries, backlinks and the timeline. Live sync does this automatically when idle.

## Clock, messages and events

To rewind, click the clock and choose **More…**. Use a **Rewind** shortcut or enter a negative number of minutes, hours, days or weeks. Choose **Preview** and confirm. Ships and characters follow their recorded histories. Notes, mission outcomes, inventory and other edits stay as you left them. Interrupts can fire again as you move forward.

Click the date in any view for the campaign calendar. The hour and day shortcuts step from the current campaign time. **Next** previews the next timeline entry, and **More…** opens custom intervals. Click a timestamp under **This month** to select its date and time, then **Go to** to move the clock. Click the entry name to inspect it. Use **Space** or the play button to run and pause. The adjacent rate is campaign time per real second. Editing, leaving the tab, an interrupting event, a final arrival or a message delivery can pause the clock. A manual advance previews the first stop and includes simultaneous events.

Select **Timeline → Schedule event** or a calendar day to create a reminder, birthday or holiday. Search and select multiple linked records. Choose whether to interrupt the clock or generate a note. Birthdays and holidays default to annual recurrence. A February 29 recurrence skips years without that date.

**Send message** finds placed people, vessels, systems and mapped destinations. Direct transmission uses light travel time. Gate relay uses open directional lanes, the in-system light paths and no ship queues. The estimate uses positions at transmission, with delivery rounded up to a campaign minute. Transmission text stays in the GM campaign. Move backward with the calendar to review recorded journeys and character locations. Other campaign edits remain in place.

## Survey workspace

**Generator → System generator** starts a new system. To revise a system, open it in the Inspector and choose **System generator**. Configure the star, architecture, candidate worlds, exploration status, gates, population, belts and moons. Under **Generation settings**, tune planet count, count spread, spacing, mass, giant frequency, eccentricity, moons and dwarf planets. Lock families before rerolling. Linked or occupied families are protected. Inspect the linear AU ruler, expand planet details, and review any warnings. Build the system, choose its map position if new and apply the changes. One chart undo reverses the application.

Select a planet, moon, dwarf or asteroid and choose **Planet generator**. The survey uses the host star, formation model and stellar orbit. Edit atmosphere, greenhouse gases, water, heat, rotation, tilt, magnetic field and life. Giant worlds use one-bar conditions. Food compatibility, soil, radiation and facilities are fictional campaign estimates. To enable optional GM discoveries, draw an independent overlay with the word **Relics** in its name. Planets inside that area gain a relic survey option.

**Water in 3.2.0.** Under **Rocky world in the habitable zone**, choose **Any outcome** for the standard distribution or **Require a candidate** for the colony distribution. Neither guarantees water. These settings change the odds of retaining water and a warming atmosphere. For generated rocky planets in the zone, about 35% and 65% respectively reach an estimated 1% open water coverage. The percentages are campaign targets. They do not represent measured exoplanet frequencies.

**Estimated open water** considers latitude, tilt, pressure and temperature. **Water and ice basins** also includes frozen water. A cold planet may have ice at the poles and seas near the equator. Preview the globe for regional temperatures, coastlines and seasonal open water. Existing surveys retain their climate model until you change the planet seed and save. Use the current System Studio and GM app together when exchanging new surveys.

1. Choose **Preview globe**. Inspect the globe or flat projection. Adjust terrain seed, water, average temperature, tectonic plates and elapsed geological time. Use the terrain, climate, relief, plate and river layers. Giant worlds use cloud bands and palettes.
2. Select a point to inspect latitude, climate, daylight and a collapsed seven-day forecast. Preview seasons or toggle daylight shading without advancing the campaign.
3. Pin a new or existing site. Unpinning leaves the site record in place. Measure a path with multiple points. Export the active layer as a 1280 × 640 PNG.
4. Choose **Use in survey**, **Save survey**, then **Apply to campaign**. Save the campaign or review pending changes to publish the notes.

On a linked world, **Include survey details in linked note** controls the generated survey section. Turning it off on save keeps the model in the campaign index and preserves the note's properties, relationships and your own prose. The setting takes effect on the next push. The import option to create notes for all objects enables these summaries too.

The application reports version 3.5.0. Older generator model and interchange version tags are intentional. They keep seeded worlds and files compatible with 2.16.

## Sharing with players

| Give players | What they can do |
| --- | --- |
| Starmap System Studio.html | Build a system offline, survey worlds, place sites and return a single .system.json file |
| Starmap Player Companion.html | Build or edit an offline Starfinder 2e sheet and export character JSON |
| Campaigns → Export player HTML | Explore the public snapshot of your working map offline |
| An individual Companion invitation | Pair their sheet on the local network and use any ship controls the GM grants |

**Generator → Import player system** previews a player file. Give it a unique name, choose visibility, check the note option and click the physical Atlas to place it. Notes are enabled by default for the imported system and its contents. Object IDs are replaced and internal links and pins are remapped. Gates arrive unpaired so the GM can decide where they lead.

**Preview player view** shows your working chart. **Live player map** is a separate read-only display on the GM computer that refreshes from the saved chart. **Events** includes public events when every linked object is public, including visible gates and sectors. **Missions** shows the mission briefings you chose to share. The selected panel stays open across saves. Use **Stop sharing** to invalidate the link. Check the names and text you made public before sharing.

Keep your GM address, vault, campaign JSON exports and Companion backups private. Only the sample campaign ships with this repository. Use the player HTML export to share your own map. For party hosting, recovery and the optional character builder, see the [Player Companion guide](Player%20Companion%20guide.md).

## Maintenance

- `node --test` runs the core and generator regression tests in temporary campaigns.
- `node studio.mjs` rebuilds the offline Studio from its shared source. The tests check it matches the downloadable file.
- `node companion/suite.cjs` runs the local HTTPS tests. With jsdom available, use `DOM_TEST=1 node companion/suite.cjs` for the simulated device workflows.
- With Playwright available, run `node checks/browser.cjs` to exercise the GM and player screens. Set `STARMAP_CHROMIUM` for a specific Chromium executable and `STARMAP_SHOTS` for an existing screenshot folder.
- Run `node checks/ships.cjs` with the same browser setup to pair a phone-sized client with a temporary campaign and check ship access, concurrent edits, private records and revocation.
- Run `node checks/journal.cjs` to build a temporary campaign, run a session, edit Markdown, review changes, check player visibility and restore a backup.
- With Firefox installed, run `node checks/firefox.mjs` to test a temporary profile and campaign. Set `STARMAP_FIREFOX` for a specific executable.
- `node checks/package.mjs` builds and checks separate GM and player ZIPs in a private temporary directory. Building packages requires the system zip and unzip utilities. Normal use needs neither.
- `STARMAP_HOME` can point to a separate campaign directory and `PORT` sets the preferred GM port. Leave both unset for normal use.

See the [feature comparison and verification record](Feature%20parity.md) for coverage and scope.
