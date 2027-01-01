<img src="assets/icon-192.png" width="96" alt="Bus Jam icon: a small orange bus">

# Bus Jam

A casual bus-parking puzzle for phones. Get the buses out of a crowded lot and match them to the passengers waiting in line.

**Play it: https://eh.fo/games/bus-jam/**

## How to play

- Tap a bus to drive it out in the direction of its arrow. It only moves if nothing is in its way.
- Buses that get out park in a waiting bay, and passengers in the front row board the bus that matches their color.
- A full bus leaves and frees up its bay. Cars hold 2 passengers, short buses 4 and long buses 6.
- You win when everyone has boarded. You lose if every bay is taken and nobody in the front row can board.

Stuck? **🔀** shuffles the bus colors once per round, and **Reset** puts the same board back.

There are three difficulties, and boards get harder as your win streak grows:

| | Easy | Medium | Hard |
|---|---|---|---|
| Lot | 6×6 | 9×9 | 12×12 |
| Waiting bays | 4 | 5 | 5 |
| Colors | 4 | 5 | 5 |

Your boards and streaks are saved in your browser. To play full screen, use your phone's **Add to Home Screen** option.

## Run it locally

Download or clone this repo and open `bus-jam.html` in a browser. There is nothing to install or build.

## Test the boards

[`test-gen.js`](test-gen.js) deals boards in every mode and checks that they are fair, that nearly all can be won, that Hard is harder than Medium, that Shuffle keeps seats matched to passengers, and that a reload resumes the saved board. On a Mac it runs with the built-in JavaScript engine, from this folder:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test-gen.js
```

## How it's made

The whole game is one HTML file of plain JavaScript and CSS, with no libraries. The lot, buses and passengers are all SVG drawn in code. [CLAUDE.md](CLAUDE.md) has a map of the code and notes on how it works.

## License

[MIT](LICENSE)
