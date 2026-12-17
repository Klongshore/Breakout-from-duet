# Shatterline

An original paddle-and-ball brick-breaking game that runs in any modern browser. No install, no build step.

**Play it:** https://klongshore.github.io/Breakout-from-duet/

Or open `index.html` straight from a copy of this repo (double-click it). Everything is plain HTML, CSS and JavaScript, so it also works offline.

## How to play

- **Move:** click the ◀ and ▶ buttons under the playing field, or press the arrow keys (or A and D). Each click moves the paddle one step of 24 pixels. Hold an arrow for a quarter of a second and the paddle keeps going at full speed until you let go, then stops right there. The mouse and touch don't move the paddle directly.
- **Launch the ball / fire lasers:** the Launch button between the arrows, a click or tap on the playing field, or Space.
- **The paddle starts small.** Catch a W capsule to widen it for 20 seconds. It blinks for its last 3 seconds before it shrinks back.
- **Pause:** P or Esc. **Sound on/off:** M.
- Hit the ball near the ends of the paddle for a sharper angle.
- Break several bricks in a row without touching the paddle for a combo bonus.
- Levels you reach are unlocked on the title screen, and your best score is saved in the browser.

## Bricks

| Brick | What it does |
| --- | --- |
| Numbered (1 to 5) | Takes that many hits. Colour shows how tough it is. |
| Steel | Can't be broken. You don't need to clear it. |
| Bomb | Breaks in one hit and blows up the 8 bricks around it. Bombs set off other bombs. |
| Hidden | Invisible until hit, then needs one more hit. |

## Power-ups

Broken bricks sometimes drop a capsule. Catch it with the paddle.

Drops are random, not a fixed share of bricks. Every brick that breaks (including ones broken by a bomb, a fireball or a laser) has its own chance to drop a capsule: 24% on level 1, falling by half a point each level to a floor of 12%. No more than 4 capsules fall at once. On later levels the bad capsules come up more often.

| Capsule | Power-up | Effect |
| --- | --- | --- |
| W | Wide Paddle | The paddle grows to 1.6 times its size for 20 seconds, and blinks for the last 3 seconds before it shrinks back. |
| M | Multi-Ball | Every ball splits into three (up to 12 balls). |
| S | Slow Ball | Balls slow down by a third for 15 seconds. |
| L | Laser Cannons | Space or click fires twin lasers for 15 seconds. |
| C | Catch | The ball sticks to the paddle so you can aim, then launch (20 seconds). |
| F | Fireball | The ball burns straight through bricks for 10 seconds (it still bounces off steel). |
| G | Ghost Ball | For 12 seconds the ball passes through bricks on the way up and only hits them on the way down. |
| P | Portals | Opens a blue and an orange portal for 15 seconds. A ball that enters one comes out of the other, keeping its direction. |
| B | Mega Ball | For 12 seconds the ball doubles in size and every hit does double damage. |
| N | Safety Net | A barrier along the floor saves one dropped ball. |
| + | Extra Life | One more life (up to 9). |
| - | Shrink | Bad one: the paddle shrinks to three quarters of its size for 15 seconds. |
| ! | Speed Up | Bad one: balls speed up for 12 seconds. |

Active power-ups show at the top of the screen with a bar for the time left. Losing a ball clears them.

## Levels

24 levels, from *Warm Up* to *Final Shatter*. Each level makes the ball a little faster. The paddle starts at 76 pixels wide on an 800-pixel field. From level 9 it narrows a little each level (never below 60), capsules drop less often, and bad capsules turn up more.

## Level editor

Press **Level editor** on the title screen.

- Pick a brick from the palette and click or drag on the grid to paint. Right-click, or click a cell that already has that brick, to erase. Keys 1 to 5, S (steel), B (bomb), H (hidden) and E (eraser) pick tools.
- **Undo** (or Ctrl+Z), **Mirror** (copies the left half onto the right), and **Clear** help with layouts.
- **Open** loads one of your saved levels, or a copy of a built-in level to start from.
- **Test play** plays the level straight away, and you can go back to the editor when you finish or from the pause screen.
- **Save** keeps the level in this browser. Saved levels show on the title screen under *My levels*, one at a time or all in a row.
- **Share as text** gives a short text version you can copy and send to someone, and they can paste it back in with **Load from text**.

A level needs at least one breakable brick, and every breakable brick has to be reachable from below (steel can't seal it in).

## Code

| File | What's in it |
| --- | --- |
| `src/levels.js` | The 24 level layouts and the difficulty settings for each level. |
| `src/powerups.js` | The power-up list and how capsule types are picked. |
| `src/engine.js` | Game rules and physics. No browser code, so it runs in Node for tests. |
| `src/render.js` | Drawing, particles and screen shake. |
| `src/audio.js` | Sound effects made on the fly with the Web Audio API. |
| `src/editor.js` | The level editor. |
| `src/main.js` | Input, the game loop, menus and saved progress. |

## Tests

Tests use Node's built-in test runner (Node 18 or newer):

```
npm test
```

They cover the physics, every power-up, the level rules, the editor's level checks and text format, and two autopilots that play every level to prove each one can be cleared: one that aims anywhere, and one that steers only with arrow clicks and holds.
