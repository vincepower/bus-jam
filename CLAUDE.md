# Bus Jam

A casual bus-parking color-matching puzzle for phones. The whole game lives in one file, `bus-jam.html`: HTML, CSS and plain JavaScript, with no libraries and no build step. All in-game graphics are SVG generated in JavaScript; the only image files are the app icons in `assets/`.

## How the game plays
- **Lot:** buses sit on a square grid and each one faces a direction. Tapping a bus drives it out that way, but only if nothing blocks its path. When it is blocked, the tapped bus shakes, white dots trace its path, the blocking bus pulses red and a ✕ marks the collision cell. When the bays are full, the bays shake instead.
- **Bays:** a bus that leaves the lot parks in a free waiting bay.
- **Passengers:** a single-file line feeds a front "boarding" row. Anyone in that row can board a parked bus of their color, and several can board at once. A bus leaves once it is full.
- **Capacity:** a 1-cell car holds 2, a 2-cell bus holds 4 and a 3-cell bus holds 6. The queue is generated so that the seats of each color always equal the passengers of that color.
- **Win:** every passenger has boarded. The win streak goes up and the board gets harder as the streak grows.
- **Lose:** every bay is full and nobody in the boarding row matches a bus. **Retry board** puts the same board back and keeps the streak; **New game** resets it to 0.
- **Controls:**
  - **Reset** puts the same board back and keeps the streak.
  - **New game** deals a fresh board and resets the streak, after a confirm.
  - **🔀 Shuffle** works once per round. It swaps colors only among buses of the same length, which keeps seats and passengers balanced. If random swaps keep coming up identical it rotates colors within each length instead, and flashes the button when every length group is a single color and nothing can be swapped.
  - **Mode button** (the current mode's name with a ▾) opens a picker for Easy, Medium and Hard. Each mode keeps its own streak and its own board in progress, so switching away and back resumes where you left off.
  - **Home button** (house icon) links to `../`, the list of games. It only shows when the page address is `/games/<name>/`. The board is already saved, so the game resumes on return.
- **Saving:** the current mode, and every mode's streak and board, are saved in `localStorage` and restored on reload. Writes are throttled to about once a second, with a final write on page hide. A saved board is sanity-checked before it is resumed, so a corrupt or hand-edited save is replaced rather than crashing the game. If storage is blocked, the game still works but forgets on reload.

## Modes (`MODES` object)
| | Easy | Medium | Hard |
|---|---|---|---|
| Grid | 6×6 | 9×9 | 12×12 |
| Bays | 4 | 5 | 5 |
| Colors | 4 | 5 | 5 |
| Boarding spots | 3 | 3 | 3 |
| Vehicles | min(8+streak, 11) | min(13+streak, 20) | min(20+2·streak, 30) |

Hard was tuned by simulation. A sixth bay or a fourth boarding spot makes it about as easy as Medium, or easier.

Each mode's `hard` flag (true for Medium and Hard) switches on the larger arrow sizing and the `.hard` CSS for small cells.

## Code map (all inside `<script>`)
- `gen(n)`: places vehicles at random. A bus is placed only if its exit path is clear of the buses already placed, so removing them in reverse placement order always clears the lot. Bays can still make a board hard to win. The whole-board retry is capped, and the fullest attempt is dealt rather than ever hanging.
- `newLevel()`, `load()`, `render()`, `tap()`, `tick()`: dealing a board, resetting it, drawing it, handling a tap, and the boarding loop. `render()` rebuilds the lot's buses only when they change (a signature of mode and bus fields); bays, the boarding row and the queue redraw every call, which keeps the 250 ms boarding ticks cheap.
- `save()`, `flush()`, `setMode()`, `resumeOk()`: `save()` snapshots state on every `render()` but writes to `localStorage` at most once a second; `flush()` writes immediately and runs on `pagehide` and `visibilitychange`. `setMode()` resumes a mode's saved board if `resumeOk()` accepts it, or deals a new one if it is missing, finished, invalid, or its bay count no longer matches `MODES`.
- `next(ms)`: schedules `tick()`. Always use it, so only one boarding loop runs at a time.
- `$('lot').onpointerdown`: picks the vehicle for a tap, ignoring non-primary pointers and non-left buttons. On small cells it accepts taps just outside a vehicle, for a 44px target.
- `doShuffle()`: the 🔀 button's logic, returning whether the colors actually changed.
- `car(b)`: the 1-cell vehicle, a station wagon. It is drawn in side view when moving left or right, and as a front or back view when moving down or up.
- `veh(b)`: buses (2 and 3 cells), drawn by `vehDraw()` and cached per length/direction/color in `vehCache`, since colors repeat across a board. The roof is on top, and the side, front or rear face always shows toward the bottom of the screen.
- `arrowSvg()`: draws the white block arrow inside a given box.
- `ppl(x)`: passenger figures. A queue value of `x % 10` is the color index, and `x >= 10` means the dress variant.
- `paint()`: the asphalt lot with dashed cell lines and corner "+" marks.
- `fit()`: sizes the lot to the visible screen height, so nothing needs scrolling on phones.
- **Screen edges:** the page uses `viewport-fit=cover`, so every edge needs its own `env(safe-area-inset-*)` padding: top and bottom on `#app`, left and right on `body`, all four on the dialogs. A folded iPhone Duo has its status icons down the right side. Safari keeps pages clear of them, but full-screen in-app web views do not, so test there too.
- `ask()`: the custom confirm and win/lose dialog. Browser alerts are blocked where the game is hosted.

## Icons (`assets/`)
- `icon.svg`: the browser tab icon. A simplified bus on a 16-unit grid, so it stays clear at 16px on light and dark tabs.
- `icon-180.png` (iPhone Home Screen), `icon-192.png` and `icon-512.png` (manifest): a more detailed bus on a road. They fill the whole square, because phones round the corners themselves.

## Testing
Node is not installed on this Mac, so run the board test with the built-in engine, from this folder. It takes about 4 seconds:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test-gen.js
```

- For each mode at three streaks it deals 200 boards and checks that they follow the dealing rules, that seats match passengers, that at least 98% can be won, and that Hard is harder than Medium. It also checks that Shuffle keeps seats matched to passengers, and that a simulated reload resumes the saved board.
- Run it after changing `MODES`, `gen()`, `newLevel()`, `tap()`, `tick()`, `doShuffle()` or the saving code.
- It runs the game's real script. It also has its own copy of the boarding rules, `board()`, for searching quickly; if you change how boarding works in `tick()`, change that too. The test fails if the two disagree.
- It does not cover touch or layout. Check those in a browser.

## Publishing
The game is live at https://eh.fo/games/bus-jam/. Edit it here only. When asked to publish, test it, commit, push to `main`, then run this from this folder:

```bash
~/code/eh.fo/publish-game.sh bus-jam
```

- That is all it takes: there is no need to read, copy into or deploy from the eh.fo repo. It is safe to run while other games are being published.
- It publishes only `bus-jam.html`, `manifest.json` and an `assets/` folder if there is one. Put any icons or sounds in `assets/`. Notes and tests stay off the site.
- `manifest.json` sets the app scope to `../` (all of `/games/`), so the game opens without browser bars from the Home Screen.
- This repo is public, so keep private details out of it.

## Ideas discussed but not built
- Bays restyled as bus shelters, to match the cartoon look.
- A full PWA: a service worker for offline play (the manifest and icons exist).
- A Capacitor wrapper for the iOS and Android app stores.
- A solver to guarantee that every board can be won, bays included.
