# Starmap Player Companion 3.5.0

Keep one active sheet per browser profile. The GM can read and export every paired sheet. Builder previews stay local until you choose **Use this character** and confirm. Export your previous sheet before replacing it.

## Managing the party

In the GM app, open your campaign and choose **Party → Player Companion → Open GM dashboard**. The party belongs to that campaign. Check the six-character ID on each card before deleting a duplicate. **Delete** disconnects that device and moves the backup to **Deleted characters**. Restored sheets start hidden and disconnected. Use **Pair replacement** for a returning PC. Deleting a party record leaves its atlas character and local device copy intact.

Use **+ NPC** to create a GM-controlled character. Edit the sheet and choose **Show to party** when ready. **Hide from party** removes a character from the shared roster and ordinary invite choices. A paired owner retains access. Atlas **GM only** controls map visibility separately.

Connected players see other visible members' names, portraits, class, level, HP and AC on the next sync. Use **Identity → Portrait** on the player or GM sheet to attach a JPEG, PNG or WebP up to 12 MB. The sheet stores a resized JPEG, including in JSON backups.

## Rejoining after a lost invite

A paired player can normally reopen the bookmarked player address in the same browser without an invite. If the player needs a new link, the GM can use **Invite player**. A regular invite shows visible, non-revoked PCs by name, class, level and a short ID. It does not expose private sheet contents.

1. Choose the existing character. Match the short ID with the GM party card if names repeat. **Create a new character** intentionally starts a separate blank record. **Pair local sheet** creates a record for a character that only exists in this browser.
2. On a new device, tap **Request access** and show the six-digit code to the GM. Keep this screen open. The GM checks the code under **Character access requests** and selects **Approve takeover** or **Decline**. If the player chose the wrong sheet, use **Cancel request** and choose again.
3. The new device loads the existing character after approval. Its previous device loses future access. An already paired browser can reconnect to its own character directly. Existing history, inventory and edits stay on the original record.

A dedicated **Pair replacement** link issued from a party card still skips the approval step. Treat this link as private. To avoid selecting an older duplicate, compare IDs and last-save times. Existing duplicates are not merged. Only use **Revoke** on a record you have verified should no longer be accessible.

## GM dashboard and notifications

Open the GM dashboard from **Party → Player Companion**. Each party card with a saved sheet has **Edit character**. This opens the same sheet and inventory controls in a separate GM tab. A player can be offline. Select **Save to party** to publish changes. **Reload** discards your unsaved edits after confirmation. The editor leaves character creation, pairing and file replacement on the player side. Unsaved GM edits only live in the open tab.

If another revision arrives while you edit, the editor shows the changes. Independent fields combine automatically when you choose **Combine and review**. Choose which values to keep for overlapping changes. HP and its maximum stay together, as do gear, credits and linked statistics. Review and save again. A player returning with unsynced local edits still gets their existing two-version choice. Coordinate with them before replacing either copy.

**Notifications** shows a count of unread gear reports. Open the dropdown for character, player, quantity, item, origin, revision and GM receipt time. Choose **Unread only** to filter or **Mark all read** to clear the badge without removing history. The last 200 reports per character survive restarts. Each entry links to the character editor.

Paired players report **GM issued**, custom gear and undo actions on successful sync. Offline changes wait on the device. A GM issuing gear directly creates a GM entry on save. Ordinary purchases, edited credit fields, imported sheets and unpaired standalone files do not create gear reports. Reports are informational and do not require GM approval. Reload connected players after an update to use reporting.

## Equipment and inventory

Open **Inventory** from Identity after applying a character. New level 1 builds receive 150 credits. Existing characters keep their balance. Edit the credits box for rewards or corrections. Search **Browse equipment** by name or purpose, choose a category or limit results to affordable items. The starter shop contains 23 nonmagical entries. Prices and Bulk are based on the [Starfinder Player Core equipment chapter](https://downloads.paizo.com/PZO22000E.pdf#page=159) and individual listings including [Comm Unit](https://www.narrative.sh/compendium/starfinder-2e/item/comm-unit), [Medkit](https://www.narrative.sh/compendium/starfinder-2e/item/medkit-commercial) and [Climbing Kit](https://www.narrative.sh/compendium/starfinder-2e/item/climbing-kit-commercial).

- **Buy** deducts the total shown. **GM issued** adds equipment at no cost after confirmation. **Custom item** records other gear, including a description and unit value. It does not debit the balance. **Sell** returns half the stack value rounded down to whole credits. **Remove** discards without a refund. **Use** consumes a medpatch. Resolve healing manually. Undo is available until another edit or reload.
- **Equip** applies the armor bonus, Dexterity cap, proficiency and Strength-based Speed adjustment. Equipping a different suit swaps it in one step. Unequipping restores the AC and Speed recorded before the first suit was equipped. Check your base values after changing abilities or importing gear. Adjust armor ranks under **Armor training & base values**. Conditional skill penalties, armor traits, augmentations and encumbrance effects are manual.
- Bulk includes all tracked gear, worn or carried. Ten light items count as one Bulk. Limits are 5 + STR and 10 + STR, plus 2 for Hefty Hauler. Overload warnings allow corrections. Text-only equipment and containers do not modify the count.
- Hephaistos imports match supported commercial equipment and armor by name. Other labels remain in **Other equipment & campaign notes**. Imported armor starts unequipped. Check the imported base AC, Speed and currency. Keep the original export for detailed item information.
- In **Party → Equipment availability**, clear checkboxes and save to hide items for paired players. The last synced list stays in effect offline. This controls catalogue visibility only. It does not remove possessions, moderate free text, prevent manual edits or affect unpaired standalone copies.
- After an upgrade, reload each player app while connected. If the GM dashboard says the server needs a restart, wait until the session ends and all saves have synced. Stop LAN, stop the previous launcher process and reopen Player. A PC reboot also clears a background launcher. Opening Player while the previous process is running reuses it.

## Guided creation

Choose **New character** and follow Identity, Background, Class, Boosts, Feats, Skills and Review. Jump between steps to compare choices. Circles mark outstanding calculations or required fields. Check marks indicate that the automated checks passed. Check the manual choices on Review before applying a character.

A new build saves one unfinished draft in this browser. **Save & close** returns to your sheet. **Resume draft** restores the same step, even after reloading. Drafts are separate from GM backups and exported sheets. Starting another draft asks before replacing the current one. Hephaistos import previews are temporary.

The Boosts suggestion replaces ancestry and final boosts. Skill suggestions keep your current choices up to the limit. Locked skills are granted by earlier choices. The number beside each skill is the current check modifier.

The [Human heritage list](https://2e.aonsrd.com/ancestries/9-human/heritages) includes Skilled, Versatile, Pioneer, Hylki and Cataclyst options in this builder. Versatile offers Fleet, Toughness, Canny Acumen, Diehard and Incredible Initiative. Speed, maximum HP and Canny Acumen proficiency changes appear in the preview. Track situational effects during play.

## Finding a feat

In **Feats**, choose **Browse…** beside a slot. Versatile Humans can also browse from Identity. Search by name, effect, class or skill. Each list shows the relevant feat types for that slot. Turn on **Available only** to hide locked choices. The slot menu lets you compare options, even for a slot you have not unlocked yet.

For example, choose Operative and Skirmisher to see Acrobatics options in the specialization slot. A Versatile Human can select Battle Medicine after training Medicine. If you later remove training or change your specialization, the builder flags the invalid choice. Restore the prerequisite or replace the feat before applying. Changing class resets the class and specialization slots.

The catalogue is a selection of level 1 options, including Assurance for each campaign skill. Manually entered and imported feats need GM review. The game effects of situational abilities are not resolved automatically.

Class feat references include [Size Up](https://2e.aonsrd.com/feats/444-size-up), [High-Tech Medic](https://www.narrative.sh/compendium/starfinder-2e/feat/high-tech-medic), [Critical Explosion](https://2e.aonsrd.com/feats/2803-critical-explosion), [Scope Sight](https://2e.aonsrd.com/feats/526-scope-sight), [Keep Them In Your Sights](https://2e.aonsrd.com/feats/524-keep-them-in-your-sights) and [Pin Down](https://2e.aonsrd.com/feats/621-pin-down).

## Campaign rules

Human is the only ancestry offered for new characters and Hephaistos imports. Existing Companion files remain readable.

**Proficiency Without Level** starts on. Untrained uses −2. Trained, expert, master and legendary use +2, +4, +6 and +8. Switch it off in the preview for standard proficiency. The rule affects skills, Lore, saves, Perception, class DC and calculated AC. HP still scales with level. The sheet records the chosen mode. Previously saved totals stay unchanged. See the [variant rule](https://pathfinder2.dragonlash.com/rules/gamemastery-guide/variant-rules/proficiency-without-level/).

The level 1 builder lists starting class abilities and a selection of class feats. Skilled Human grants one additional trained skill, Natural Skill grants two and Natural Ambition opens a second class feat slot. Enter any unlisted choices manually. The builder does not automate every prerequisite or effect.

## Build or import

- **Import Hephaistos JSON…** accepts the Starfinder 2E Pathbuilder-style export with a build object, numerical ability scores and proficiency ranks. Review the original boosts if provided. Adjust modifiers and current HP before applying. Missing current HP defaults to full. The preview recalculates unarmored AC and adjusts armor when the proficiency rank can be identified. Review any armor warning.
- **New character** guides level 1 creation for Envoy, Mechanic, Operative and Soldier. Choose Human boosts, background and class path. Check the highlighted boosts and select additional skills until the count matches. Duplicate grants free up a training choice. Custom backgrounds let the GM supply missing options. A Coder like Doug can use Custom with INT and WIS, Computers, Technology Lore and Programmer.
- Enter heritage, languages and additional feats manually. Review class path and heritage effects, extra skills, equipment adjustments and prerequisites. The calculator covers base statistics. It does not apply every feat or automate later levels. Applied sheets are editable snapshots. Later manual changes do not recalculate other fields.
- **Export JSON** writes Companion format. Keep the original Hephaistos file. The conversion is one-way. Trained campaign skills, Lore, feature names, languages and basic inventory labels transfer. Unrecognized currencies are recorded as text. Detailed equipment statistics, companions and special modifiers may need manual entry. Casting classes and declared spells, rituals or focus resources are excluded. Check free-text entries and items for campaign restrictions.

### Rules references

The offline profiles use [Archives of Nethys classes](https://2e.aonsrd.com/classes), [ancestries](https://2e.aonsrd.com/ancestries) and [skills](https://2e.aonsrd.com/skills). Background presets draw on [Hacker](https://app.demiplane.com/nexus/starfinder2e/backgrounds/hacker), [Cleaner](https://app.demiplane.com/nexus/starfinder2e/backgrounds/cleaner), [Courier](https://app.demiplane.com/nexus/starfinder2e/backgrounds/courier), [Back-Alley Doctor](https://app.demiplane.com/nexus/starfinder2e/backgrounds/back-alley-doctor), [Taxi Driver](https://app.demiplane.com/nexus/starfinder2e/backgrounds/taxi-driver) and [Tech Delver](https://app.demiplane.com/nexus/starfinder2e/backgrounds/tech-delver).

## Try it offline

Open **Starmap Player Companion.html** in a desktop browser. Enter a name and set maximum HP before current HP. Enter modifiers rather than raw ability scores. Expand the lower sections for skills, abilities, inventory and notes. Use **Export JSON** to keep a portable copy. **Open JSON** loads a Companion character file. Keep the HTML and JSON together when moving between computers.

Local browser storage on file URLs varies by browser. Always export before closing the standalone file. Exported sheets contain the character data only. Pairing credentials stay in the paired browser. A standalone file cannot contact your GM. To bring standalone edits to the table, export and open the JSON in your paired browser. Opening an older export will replace that browser's sheet and update the GM copy, so check the name and version first.

## Connecting the party to the campaign

Open **Start Starmap 3.sh** and select your campaign. Open **Party → Player Companion** for the LAN status, sheet count and dashboard. A fresh launch keeps player access off. The standalone player HTML and the GM server use separate storage.

Use **Party → Party links** to match sheets to map characters by name and short ID. Choose **Create GM-only character** for a new record. This copies the initial HP and class. The full sheet remains in the Companion. The link publishes a location label from the map to the party. Choose **Unlinked** to stop publishing without deleting either record. Visible party members can see those labels even if the characters are hidden in the player atlas. With vault sync paused, the feed uses the last saved map positions.

For the older host, choose **Player Companion → Existing party → Copy original characters** on the same GM computer. This reads the old private store, skips duplicate IDs and creates hidden disconnected copies. Check each record and use **Pair replacement** to reconnect its owner. A roster copied from the new dashboard can also be matched with **Paste atlas roster** while the same server is active.

The optional **Install Player Link.sh** registers the GM's local starmap-companion link for Linux Mint. Run it from the installed folder if you want older desktop shortcuts to use Starmap 3. The new app opens the dashboard directly.

## Share a ship

1. Open **Party → Player Companion → Open GM dashboard**. Host the table as described below. Give each player their own invitation and let them save their sheet. In Starmap, open **Party → Party links**, match each sheet to its character, and save the links.
2. From **Fleet**, open **Ship dashboard** for the vessel. **Quick setup** can supply starting ratings, stores and duty stations. For crew-only access, use **Crew & hangar → Manage crew** to put the linked characters on the crew. A duty title alone grants no access.
3. Open **Sharing → Edit permissions**. Choose linked crew, everyone aboard with a linked sheet, all linked players or selected players. Viewers receive the vessel name, specifications, campaign clock and visible navigation information even when the Atlas ship is GM only. Select the sections they can see. Images require both section access and a public image.
4. Leave **Can edit** unchecked for observers. To allow changes, check specific controls and choose crew aboard, all viewers or named editors. Editors must also qualify as viewers. Players can change current points and quantities or mark work complete. The GM controls capacities, item creation and removal, travel, berth, images, assignments and permissions.
5. Use **Preview** for each linked character, then **Save** the campaign. Preview uses the working chart. Players see the saved campaign. On their paired device, players open **Ship** and choose a vessel if several are shared.

Mark an individual item **GM only** to keep it out of ship views. Private people and docked vessels are omitted, with an exception for the player's own character. Shared totals include only visible entries. Check the names and free text on public entries for spoilers. Ship permissions are separate from party location labels and the public Atlas.

Player changes save immediately and appear in the GM activity log. The GM chart refreshes while idle. If you have unsaved changes, **Review edits** combines independent updates and asks about conflicts. Players with stale values are asked to refresh. With vault sync paused, players can read the last saved dashboard and editing is locked. Ship controls require a live connection and are excluded from character backups.

To remove ship access, use **Sharing → Stop sharing** and save. Hiding the sheet or revoking the device in the party dashboard also blocks ship requests. **Stop LAN** disconnects the whole table. Previously viewed content may already have been seen or copied.

## Host a table

1. Open the campaign and its GM dashboard. If another Starmap host has the player port open, use **Stop LAN** there first.
2. Keep your GM address, private dashboard links, vault and saved campaign files on your computer. Give each player their own invitation.
3. Select the PC's home Wi-Fi address and choose **Start LAN**. The player service listens on that address on TCP 8744. The GM app stays on loopback, normally port 8745. Keep the PC awake and the launcher running. Guest Wi-Fi isolation can prevent a connection.
4. Complete the trust setup below before pairing. Use **Invite player** once per player. Let that person scan the private QR or copy the full invite to their device. Open in the regular browser they will keep using. Choose your saved character or **Create a new character**. For an unpaired local character, **Pair local sheet** creates a new GM record from this device. The invitation expires after ten minutes and works once. Hiding it only conceals the code. Stopping LAN cancels unused invites.
5. Enter or import a sheet. Wait for a GM backup revision and check that the party card appears. A paired browser automatically retries about every four seconds while open. The GM panel refreshes every two seconds. Background tabs may be slower.
6. **Stop LAN** ends player access until you start it again. Closing the GM tab alone leaves the service running. A fresh launcher starts with LAN off. Existing players can reconnect at the same address without another invite.

## First connection and offline reopening

Reserve the PC's current LAN address in the router if possible. Browser storage and the certificate are tied to the address. If the address changes, export from the old address while offline if possible and pair a replacement at the new address.

The built-in setup uses HTTPS so browsers can cache the player app for offline reopening. The GM machine creates a dedicated local issuer, signs the server certificate and discards the issuer's private key. The server certificate lasts 360 days. The server also accepts your own matching PEM certificate chain and private key via STARMAP_CERT and STARMAP_KEY. The certificate must cover the selected IP.

**Trust is optional and affects your device's security.** Use **Get trust certificate** on the GM PC. Transfer only Starmap.crt directly to each willing player, for example by USB. Verify its SHA-256 fingerprint against the GM display before trusting it. Never accept an unexpected certificate or bypass a browser warning. Never share server.key. If a device cannot verify or trust the certificate, use the standalone desktop app and JSON transfer instead.

- On iPhone or iPad, install the verified profile and use Settings → General → About → Certificate Trust Settings to enable trust for that certificate. See [Apple's instructions](https://support.apple.com/en-us/102390).
- On Android, look for the system certificate installation settings for a CA certificate. Browser and managed device support varies. On desktop, use the browser or operating system's certificate authority settings.
- Remove the dedicated trust certificate when you stop using the companion. For renewal, export local sheets, stop the launcher, move the corresponding tls-IP folder out of the data directory, restart and repeat trust setup with the new certificate.

Wait for **Offline ready** and bookmark the player address without the invite fragment. Before leaving the table, briefly switch off Wi-Fi and reopen the bookmark in the same browser to verify it works. The paired app saves JSON to browser storage while offline. Reopen that same bookmark when back on Wi-Fi for automatic sync. No background process runs while the browser is closed. Avoid private browsing, clearing site data and editing the sheet in multiple tabs. Keep JSON exports as protection against browser storage eviction.

## Backups and recovery

The GM server writes current sheets and the last 20 revisions per player in the application folder under `Campaigns/.parties/<campaign ID>/`. The GM dashboard shows the exact path. Chart exports and Obsidian backups omit this directory. Keep this directory private. Files contain all sheet notes, authentication hashes and local TLS material. Back up this directory separately for disk failure. The GM **Export JSON** button downloads a portable current sheet.

**Pair replacement** issues a recovery invite for one specific backup. Give it only to that player. Claiming it invalidates the previous browser's access and restores the saved sheet to a blank browser. **Revoke** cuts off future server access while keeping the backup. It cannot erase an offline copy. If a conflict appears, export your local version, inspect the GM copy, then choose which version to keep. There is no automatic merge.

## Runtime and testing

Use Node.js 18 or later and OpenSSL for the local host. The optional Linux qrcode-terminal package enables QR display. Direct invitations work without it. Run `node companion/suite.cjs` from the Starmap 3 directory to check the server on loopback using temporary data. With jsdom available, run `DOM_TEST=1 node companion/suite.cjs` for simulated player workflows.
