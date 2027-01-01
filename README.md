# Jake's Game Shelf

Home page for the games, served by GitHub Pages at https://jacobforcier.github.io/

- `index.html`: the shelf. To add a game, copy one `<li>` and change the link, cover and description.
- `overwinter/`: the Overwinter game
- `dial-and-ink/`: Dial & Ink
- `van/`: Everybody in the Van (`three.min.js` is the three.js 0.159 library, MIT license)
- `rubble-row/`: Rubble Row, a single built file. This is the main copy; it moved here from `rubble/` in the `Forcier-Christmas-` repo on Jan 1, 2027.
- `milk-run/`: Milk Run, a racing game on real streets. `world.js` downloads the map and builds the 3D town, `cars.js` builds the cars, `game.js` is the garage, driving and results, `town.js` is the invented free drive town, `net.js` is the leaderboard (a locked table reached only through three checked database functions) and the live link between players in free drive (`mqtt.min.js` is MQTT.js, MIT), `three.min.js` is three.js 0.159 (MIT). `tex/` holds scanned surfaces and leaf art (sources and licenses in `tex/CREDITS.md`). Nobody's address is in the code: routes stay in each player's browser.
  - Uses free public services with fair-use limits: OpenStreetMap Nominatim and Photon (search), OSRM (directions), USGS NAIP Plus (aerial photos for the ground and roofs; the game finds each tree in the photo), NH GRANIT (statewide 6-inch spring photos blended with the summer ones, and the 2 m lidar canopy survey for real tree heights; New Hampshire only), City of Manchester fence and wall survey (the spring photo decides whether each is white, wood or chain link; fences can be driven through), City of Manchester NH property map (real house styles, garages, decks; building facts only, never owners), NH GRANIT lidar (building heights in NH), FEMA USA Structures (building outlines elsewhere), OpenFreeMap (streets and backup buildings, at most 4 downloads at once), Overpass (traffic lights, stop signs, car parks, and backup), AWS Terrain Tiles (hills). If the game ever gets popular, those need paid or self-hosted versions.
- `dill-street/`: Dill Street Pickleball. This is the main copy. `kids.js` has the characters and their stats, `lines.js` everything the announcers say, `match.js` the game itself, `app.js` the menus, draft, tournament and online lobby.
  - `voice/` holds the recorded announcer lines, many clips per file, made with the Kokoro voice model (Apache 2.0). A line reworded in `lines.js` shows as text with no voice until it is recorded again.
  - Online play (`net-web.js`) joins two people by a 5-letter code through the free public relays broker.emqx.io and broker.hivemq.com, like Rubble Row. `mqtt.min.js` is MQTT.js 5.10.1 (MIT).
- Odd Relatives lives in its own repo and is linked from here.

Each game should save under its own name in browser storage (Overwinter uses `overwinter-`, Dial & Ink `dial-ink`, the van game `van`, Milk Run `milkrun-`, Dill Street `dill-`), because all games here share it.

## Link previews

The image shown when a link is texted comes from the `og:` tags just after `<title>` in each page, with images in `share/` (1200 by 630). Keep those tags when a game is rebuilt or replaced, and add both for a new game.
