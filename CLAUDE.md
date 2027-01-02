# Bus Jam

A casual bus-parking color-matching puzzle for phones. The whole game lives in one file, `bus-jam.html`: HTML, CSS and plain JavaScript, with no libraries and no build step. All in-game graphics are SVG generated in JavaScript; the only image files are the app icons in `assets/`. A small service worker, `sw.js`, adds offline play.

## How the game plays
- **Lot:** buses sit on a square grid and each one faces a direction. Tapping a bus drives it out that way when the finger lifts, with a short animation, but only if nothing blocks its path. When it is blocked, the tapped bus shakes, white dots trace its path, the blocking bus pulses red and a ✕ marks the collision cell. When the bays are full, the bays shake instead.
- **Bays:** a bus that leaves the lot parks in a free waiting bay.
- **Passengers:** a single-file line feeds a front "boarding" row. Anyone in that row can board a parked bus of their color, and several can board at once. A bus leaves once it is full.
- **Capacity:** a 1-cell car holds 2, a 2-cell bus holds 4 and a 3-cell bus holds 6. The queue is generated so that the seats of each color always equal the passengers of that color.
- **Colors:** each color also has its own symbol (red circle, blue square, green plus, orange diamond, purple star) on buses, bays and passengers, so nobody has to tell the colors apart.
- **Win:** every passenger has boarded. The win streak goes up, **Next board** deals a new board, and the board gets harder as the streak grows.
- **Lose:** every bay is full and nobody in the boarding row matches a bus. **Retry board** (the main button) puts the same board back and keeps the streak; **New game** resets it to 0.
- **Controls:**
  - **Reset** puts the same board back and keeps the streak.
  - **New game** deals a fresh board and resets the streak, after a confirm.
  - **🔀 Shuffle** works once per round. It swaps colors only among buses of the same length, which keeps seats and passengers balanced. If random swaps keep coming up identical it rotates colors within each length instead, and flashes the button when every length group is a single color and nothing can be swapped.
  - **Mode button** (the current mode's name with a ▾, with `aria-expanded`) opens a picker for Easy, Medium and Hard, a `radiogroup` of `radio` buttons with `aria-checked` on the current mode. Each mode keeps its own streak and its own board in progress, so switching away and back resumes where you left off.
  - **Keyboard:** Tab moves between buses and buttons, Enter or Space drives a bus out, and Escape cancels a dialog. Escape does nothing on the win and game over dialogs, where the player has to choose, or on the offline notice, which only has an OK button.
  - **Home button** (house icon) links to `../`, the list of games. It only shows when the page address is `/games/<name>/`. The board is already saved, so the game resumes on return.
- **Saving:** the current mode, and every mode's streak and board, are saved in `localStorage` and restored on reload. Writes are throttled to about once a second, with a final write on page hide. A saved board is sanity-checked before it is resumed (buses, bays, queue, and that seats match passengers), so a corrupt or hand-edited one is replaced rather than crashing or stranding the game. The streak is kept if it is readable. With several tabs open, a tab only writes the modes played in it, and picks up newer saves when you return to it. If storage is blocked, the game still works but forgets on reload.
- **Offline:** once the hosted game has been opened online, it opens without a connection. An iPhone Home Screen app has its own storage, so it must be opened from its icon once while online. The home button explains that the games list needs a connection instead of leaving the game.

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
- `gen(n)`: places vehicles at random. A bus is placed only if its exit path is clear of the buses already placed, so removing them in reverse placement order always clears the lot. The whole-board retry is capped, and the fullest attempt is dealt rather than ever hanging.
- `solve(st)`: searches for an order of taps that wins a board, bays included. `newLevel()` deals again, up to 20 times, until it finds one. It takes under 1 ms on average. Shuffle is not checked, so shuffling can still make a board unwinnable.
- `settle()`: the solver's fast copy of the boarding rules in `tick()`. Change both together; the test fails if they disagree.
- `newLevel()`, `load()`, `render()`, `tap()`, `tick()`: dealing a board, resetting it, drawing it, handling a tap, and the boarding loop. `render()` rebuilds the lot's buses only when they change (a signature of mode and bus fields); bays, the boarding row and the queue redraw every call, which keeps the 250 ms boarding ticks cheap. `tap()` adds a `.ghost` copy of the bus to animate it driving out; the real one is already in its bay.
- `save()`, `flush()`, `adopt()`, `setMode()`, `resumeOk()`: `save()` snapshots state on every `render()` but writes to `localStorage` at most once a second; `flush()` writes immediately and runs on `pagehide` and `visibilitychange`. `dirty` holds the modes changed since the last write. `adopt()` loads a newer save from another tab when this one is shown or focused. `setMode()` resumes a mode's saved board if `resumeOk()` accepts it, or deals a new one if it is missing, finished, invalid, or its bay count no longer matches `MODES`.
- `next(ms)`: schedules `tick()`. Always use it, so only one boarding loop runs at a time. `tick()` stops while a dialog is open (`paused`), and `closeDlg()` starts it again, so a game ending can never swap the dialog under the player's finger.
- `$('lot').onpointerdown` and the `pointerup` listener: the first picks the vehicle for a tap and the second drives it out, so sliding off it first cancels the tap. They ignore non-primary pointers and non-left buttons. On small cells they accept taps just outside a vehicle, for a 44px target.
- `press()`: taps from the keyboard, or from a screen reader that sends a click with no pointer.
- `say()`: announces moves to screen readers. `render()` keeps the labels on the buses, bays and queue up to date.
- `doShuffle()`: the 🔀 button's logic, returning whether the colors actually changed.
- `car(b)`: the 1-cell vehicle, a station wagon. It is drawn in side view when moving left or right, and as a front or back view when moving down or up.
- `veh(b)`: buses (2 and 3 cells), drawn by `vehDraw()` and cached per length/direction/color and `hard` flag in `vehCache`, since colors repeat across a board. The roof is on top, and the side, front or rear face always shows toward the bottom of the screen.
- `mark()`: draws a color's symbol. A new color needs an entry in `COL`, `CNAME` and here.
- `arrowSvg()`: draws the white block arrow inside a given box.
- `ppl(x)`: passenger figures. A queue value of `x % 10` is the color index, and `x >= 10` means the dress variant.
- `paint()`: the asphalt lot with dashed cell lines and corner "+" marks.
- `fit()`: sizes the lot to the visible screen height, so nothing needs scrolling on phones. It multiplies by the zoom scale, so pinching to zoom does not shrink the lot. On a screen too short for everything, as at 400% zoom, it adds the `.scroll` class so the page scrolls instead of being cut off. On a phone held sideways (landscape, up to 500px tall and at least 520px wide) the lot sits on the left with everything else beside it.
- **Screen edges:** the page uses `viewport-fit=cover`, so every edge needs its own `env(safe-area-inset-*)` padding: top and bottom on `#app`, left and right on `body`, all four on the dialogs. `apple-mobile-web-app-status-bar-style` is `black-translucent`, so a Home Screen app draws under the status bar and the same top padding applies. A folded iPhone Duo has its status icons down the right side. Safari keeps pages clear of them, but full-screen in-app web views do not, so test there too.
- `ask()`, `showDlg()`, `closeDlg()`: the custom confirm and win/lose dialog, and the mode picker. They move keyboard focus into the dialog, make the rest of the page `inert` except the `#say` live region (which must keep announcing), and put focus back after. `hideDlg()` also resets the mode button's `aria-expanded`. Browser alerts are blocked where the game is hosted.

## Accessibility
The target is WCAG 2.2 AA. We meet it on everything except small screens, where Hard cells fall under the 24px target (see the known gap below). Keep to these when changing the look or the controls:
- Text needs 4.5:1 contrast in both themes. Symbols, outlines and focus rings need 3:1. `--line` passes on `--slot` in both themes.
- White color symbols need a dark edge (the last argument of `mark()`), because white alone is too faint on orange and green.
- Taps act on release, not on press.
- Nothing may animate for more than 5 seconds by itself, and all animation stops under `prefers-reduced-motion`.
- Do not use `disabled` on a button that may have focus, since that drops the keyboard's place. Shuffle uses `aria-disabled`.
- Known gap: cells in Hard are under 24px on very small screens, such as an iPhone SE (1st generation) in Safari. Taps go to the nearest bus, and making the cells larger would mean scrolling during play.

## Offline play (`sw.js`)
- The page registers it only at `/games/<name>/`, so it is off when `bus-jam.html` is opened as a file.
- It asks the network first, so a published update shows on the next open. It uses the saved copy if the network fails, returns an error or takes over 3 seconds.
- `FILES` lists what is kept. Add any new file in `assets/` that the game needs, and raise the number in `CACHE` when `FILES` changes.
- All games on the site share one storage area, so it only deletes caches named `bus-jam-`.
- It has to sit beside the page, not in `assets/`, because a service worker only controls its own folder and below.

## Icons (`assets/`)
- `icon.svg`: the browser tab icon. A simplified bus on a 16-unit grid, so it stays clear at 16px on light and dark tabs.
- `icon-180.png` (iPhone Home Screen), `icon-192.png` and `icon-512.png` (manifest, and tabs without SVG icons): a more detailed bus on a road. They fill the whole square, because iPhones round the corners themselves. The manifest also lists `icon.svg` with `sizes: "any"`, which browsers that support SVG icons use for a sharper picture.
- `icon-maskable-192.png` and `icon-maskable-512.png` (Android Home Screen): the same picture with a smaller bus. Android crops icons to a circle or other shape, so the bus must stay inside the middle 80%. They are drawn from `icon-maskable.svg`, which sits outside `assets/` because it is not published.
- Keep all PNGs free of transparency, which iPhones fill with black.
- The manifest `id` is how phones recognize an installed game, so never change it.

## Testing
Node is not installed on this Mac, so run the board test with the built-in engine, from this folder. It takes about 7 seconds:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test-gen.js
```

- For each mode at three streaks it deals 200 boards and checks that they follow the dealing rules, that seats match passengers, that every board can be won, and that Hard is harder than Medium.
- It also checks Shuffle, blocked and full-bay taps, cancelled taps, winning, losing and retrying, dialogs opened while passengers board, mode switching, reloads, two tabs, blocked storage, corrupt saves, and `sw.js` with the network failing, slow or updated, and that it keeps every icon.
- Boards are random. The first line printed is the seed; to repeat a run, add `-- SEED` to the command.
- GitHub runs it on every push and pull request (`.github/workflows/test.yml`).
- Run it after changing `MODES`, `gen()`, `newLevel()`, `solve()`, `tap()`, `tick()`, `doShuffle()`, the dialogs, the saving code or `sw.js`.
- It runs the game's real script, and plays each winning order from `solve()` through the real `tap()` and `tick()`.
- It does not cover touch or layout. Check those in a browser at 320×568, 375×667 and 390×760, and sideways at 568×320 and 750×340. Check Easy with four long buses parked, and Medium with a two-digit streak, which are the tightest fits.

## Publishing
The game is live at https://eh.fo/games/bus-jam/. Edit it here only. When asked to publish, commit, push to `main`, then run this from this folder. It publishes only if the test passes:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test-gen.js && ~/code/eh.fo/publish-game.sh bus-jam
```

- That is all it takes: there is no need to read, copy into or deploy from the eh.fo repo. It is safe to run while other games are being published.
- It publishes only `bus-jam.html`, `manifest.json`, `sw.js` and the `assets/` folder. Put any icons or sounds in `assets/`. Notes and tests stay off the site.
- `manifest.json` sets the app scope to `../` (all of `/games/`), so the game opens without browser bars from the Home Screen.
- This repo is public, so keep private details out of it.

## Ideas discussed but not built
- Bays restyled as bus shelters, to match the cartoon look.
- A Capacitor wrapper for the iOS and Android app stores.
- Checking with the solver that a Shuffle leaves the board winnable.
