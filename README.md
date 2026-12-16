# Shatterline

An original paddle-and-ball brick-breaking game that runs in any modern browser. No install, no build step.

**Play it:** https://klongshore.github.io/breakout-from-duet/

Or open `index.html` straight from a copy of this repo (double-click it). Everything is plain HTML, CSS and JavaScript, so it also works offline.

## How to play

- **Move:** mouse, touch drag, or the arrow keys (or A and D).
- **Launch the ball / fire lasers:** click, tap, or Space.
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

| Capsule | Power-up | Effect |
| --- | --- | --- |
| W | Wide Paddle | Paddle grows by half for 20 seconds. |
| M | Multi-Ball | Every ball splits into three (up to 12 balls). |
| S | Slow Ball | Balls slow down by a third for 15 seconds. |
| L | Laser Cannons | Space or click fires twin lasers for 15 seconds. |
| C | Catch | The ball sticks to the paddle so you can aim, then launch (20 seconds). |
| F | Fireball | The ball burns straight through bricks for 10 seconds (it still bounces off steel). |
| N | Safety Net | A barrier along the floor saves one dropped ball. |
| + | Extra Life | One more life (up to 9). |
| - | Shrink | Bad one: the paddle shrinks for 15 seconds. |
| ! | Speed Up | Bad one: balls speed up for 12 seconds. |

Active power-ups show at the top of the screen with a bar for the time left. Losing a ball clears them.

## Levels

24 levels, from *Warm Up* to *Final Shatter*. Each level makes the ball a little faster. From level 9 the paddle starts to narrow, capsules drop less often, and bad capsules turn up more.

## Code

| File | What's in it |
| --- | --- |
| `src/levels.js` | The 24 level layouts and the difficulty settings for each level. |
| `src/powerups.js` | The power-up list and how capsule types are picked. |
| `src/engine.js` | Game rules and physics. No browser code, so it runs in Node for tests. |
| `src/render.js` | Drawing, particles and screen shake. |
| `src/audio.js` | Sound effects made on the fly with the Web Audio API. |
| `src/main.js` | Input, the game loop, menus and saved progress. |

## Tests

Tests use Node's built-in test runner (Node 18 or newer):

```
npm test
```

They cover the physics, every power-up, the level rules, and an autopilot that plays every level to prove each one can be cleared.
