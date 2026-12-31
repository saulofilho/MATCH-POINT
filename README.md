# MATCH POINT

![A blue tennis court in a dark garden, with the title painted on the grass and a crowd in front](media/card.jpg)

A game of tennis on a blue court in a garden, late in the afternoon, in the browser.
The grass, the flowers, the players and the crowd are all painted in code. There are no
image files in the game.

![A point against the Pro, with the score painted on the grass](media/play.jpg)

## The game

- **One player** against Club, Pro or Champion, or **two players** on one keyboard.
- First to 3 games, one set, or the best of three. A set at 6–6 goes to a tie-break.
- **Five shots**: drive, slice, lob, drop shot and smash. Each one flies and bounces its
  own way.
- Faults, lets, aces, net cords, and the numbers of the match at the end.
- The score and the calls are painted on the grass.

The ball is on a real curve all the time. A shot hit on the run, or at full stretch,
strays more. The net is lower in the middle.

## The courts

| | |
| --- | --- |
| ![Clay: an orange court with a purple field](media/clay.jpg) | ![Lawn: a green court mown in bands, with white daisies](media/lawn.jpg) |
| ![Coast: a pink court on the sand, with palms and the sea](media/coast.jpg) | ![Night: a violet court under the lights](media/night.jpg) |

| Court | The bounce |
| --- | --- |
| **Garden** | Hard court. Even |
| **Clay** | Slow and high, so points last |
| **Lawn** | Fast and low |
| **Coast** | A little slow, a little low |
| **Night** | Hard court, a little quicker |

The computer players read the bounce of each court too.

## Your player

![Seven players in different clothes, from behind and from the front](media/looks.jpg)

Choose a name, skin, hair, hat, shirt, shorts or skirt, the colour of each, the stripes,
the racket, and the hand that holds it. **Surprise me** picks for you. The name is painted
on the grass with the score. With two players, each one has their own look. A left-hander
has the forehand on the other side, and everything else is the same.

## Keys

| Key | What it does |
| --- | --- |
| Arrows, or W A S D | Run. Up goes to the net, left and right go along the baseline |
| X, Space or K | Drive. A ball over your head becomes a smash |
| Z or J | Slice. With the down arrow held, a drop shot |
| C or L | Lob |
| P or Escape, M | Pause, sound |

Press the shot **early**: the longer you are set, the harder it goes. Hold an arrow as you
hit to aim. To serve, press once to toss, and again when the ball is at the top.

The ring on the court shows where to meet the ball. It turns yellow when a shot is ready.
On Club the player also drifts to the ball alone. On Champion there is no ring.

**Mouse**: point to run, click to drive, right click to slice, shift and click to lob.
**Touch**: drag to run, with three buttons for the shots. **Gamepad**: stick, A, X and Y.

Two players on one keyboard:

| | White | Black |
| --- | --- | --- |
| Run | W A S D | Arrows |
| Drive, slice, lob | F G H | `,` `.` `/` |

## Install it

MATCH POINT is an app: install it from the browser menu ("Install", or "Add to Home Screen" on a phone) and it opens in its own window, also without internet. `sw.js` lists the files it keeps; it is generated, and needs a rebuild when a file is added, renamed or removed.

## Run it locally

No build and no dependencies, only a static server:

```bash
python3 -m http.server 9623
```

Then open http://localhost:9623.

## How it is made

| File | What is in it |
| --- | --- |
| `src/engine.js` | Ball, players and rules, with no drawing |
| `src/project.js` | The camera and the sun |
| `src/courts.js` | The five courts: colours and bounce |
| `src/garden.js` | Grass, court, bushes, flowers, sea, palms, crowd |
| `src/looks.js` | What a player can wear |
| `src/figure.js` | The players: a small skeleton, drawn once for the body and once for its shadow |
| `src/sound.js` | All the sound, made with Web Audio |
| `src/input.js` | Keyboard, mouse, touch, gamepad |

`npm test` checks the flight, the scoring and whole matches. `node test/averages.mjs`
shows how points end between the computer players, and `node test/person.mjs` plays each
level with stand-ins for a person; add a court, such as `clay`, to try its bounce.

The typeface is [Barlow](https://github.com/jpt/barlow), under the
[SIL Open Font License](fonts/Barlow-OFL.txt).
