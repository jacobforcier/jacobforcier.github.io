# Jake's Game Shelf

Home page for the games, served by GitHub Pages at https://jacobforcier.github.io/

- `index.html`: the shelf. To add a game, copy one `<li>` and change the link, cover and description.
- `overwinter/`: the Overwinter game
- `dial-and-ink/`: Dial & Ink
- `van/`: Everybody in the Van (`three.min.js` is the three.js 0.159 library, MIT license)
- `rubble-row/`: Rubble Row, a single built file. This is the main copy; it moved here from `rubble/` in the `Forcier-Christmas-` repo on Jan 1, 2027.
- `milk-run/`: Milk Run, a racing game on real streets. `world.js` downloads the map and builds the 3D town, `game.js` is the garage, driving and results, `three.min.js` is three.js 0.159 (MIT). Nobody's address is in the code: routes stay in each player's browser.
  - Uses free public services with fair-use limits: OpenStreetMap Nominatim and Photon (search), OSRM (directions), USGS NAIP Plus (aerial photos for the ground and roofs; the game finds each tree in the photo), FEMA USA Structures (building outlines), OpenFreeMap (streets and backup buildings, at most 4 downloads at once), Overpass (traffic lights, stop signs, car parks, and backup), AWS Terrain Tiles (hills). If the game ever gets popular, those need paid or self-hosted versions.
- Odd Relatives lives in its own repo and is linked from here.

Each game should save under its own name in browser storage (Overwinter uses `overwinter-`, Dial & Ink `dial-ink`, the van game `van`, Milk Run `milkrun-`), because all games here share it.
