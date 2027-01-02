<img src="assets/icon-192.png" width="96" alt="Bus Jam icon: a small orange bus">

# Bus Jam

A casual bus-parking puzzle for phones. Get the buses out of a crowded lot and match them to the passengers waiting in line.

**Play it: https://eh.fo/games/bus-jam/**

## How to play

- Tap a bus to drive it out in the direction of its arrow. It only moves if nothing is in its way. Slide your finger off the bus before lifting it to cancel.
- Buses that get out park in a waiting bay, and passengers in the front row board the bus that matches their color. Each color also has its own symbol, so you can match by shape instead.
- A full bus leaves and frees up its bay. Cars hold 2 passengers, short buses 4 and long buses 6.
- You win when everyone has boarded, and every board dealt can be won. You lose if every bay is taken and nobody in the front row can board.

Stuck? **🔀** shuffles the bus colors once per round, and **Reset** puts the same board back. A shuffle can help, but it can also make a board impossible to win.

Each win adds to your streak. Losing does not end it: **Retry board** and **Reset** both keep it, and only **New game** sets it back to 0.

On a keyboard, use Tab to pick a bus and Enter to drive it out.

There are three difficulties, and boards get harder as your win streak grows:

| | Easy | Medium | Hard |
|---|---|---|---|
| Lot | 6×6 | 9×9 | 12×12 |
| Waiting bays | 4 | 5 | 5 |
| Colors | 4 | 5 | 5 |

Your boards and streaks are saved in your browser. To play full screen, use your phone's **Add to Home Screen** option.

The game aims for WCAG 2.2 AA: it has color symbols, keyboard play, readable contrast in light and dark themes, and support for zoom and reduced motion. On the smallest phones, cells in Hard mode can be under the 24px target size; everywhere else it meets the standard.

It also works offline. Open it once from the Home Screen icon while you are online, and after that it opens without a connection.

## Run it locally

Download or clone this repo and open `bus-jam.html` in a browser. There is nothing to install or build.

## Test the boards

[`test-gen.js`](test-gen.js) deals boards in every mode and checks that they are fair, that every one can be won, and that Hard is harder than Medium. It also covers Shuffle, winning and losing, the dialogs, saved games, including damaged ones, and offline play. On a Mac it runs with the built-in JavaScript engine, from this folder:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test-gen.js
```

## How it's made

The whole game is one HTML file of plain JavaScript and CSS, with no libraries, plus a small service worker for offline play. The lot, buses and passengers are all SVG drawn in code. [CLAUDE.md](CLAUDE.md) has a map of the code and notes on how it works.

## License

[MIT](LICENSE)
