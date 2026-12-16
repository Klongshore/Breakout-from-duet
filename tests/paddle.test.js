const test = require('node:test');
const assert = require('node:assert/strict');
const { E, gameWith, step } = require('./helpers.js');
const { LEVELS, levelParams } = require('../src/levels.js');

test('a new game on level 1 starts with the small 76-pixel paddle', () => {
  const g = E.createGame({ seed: 1 });
  assert.equal(g.paddle.w, 76);
  assert.equal(levelParams(0).paddleWidth, 76);
});

test('from level 9 on, the paddle narrows but never below 60 pixels', () => {
  assert.equal(levelParams(7).paddleWidth, 76);
  assert.ok(levelParams(8).paddleWidth < 76);
  for (let i = 0; i < LEVELS.length; i++) assert.ok(levelParams(i).paddleWidth >= 60);
});

test('wide paddle makes the small paddle bigger than the old full-size one', () => {
  const g = gameWith(['1111111111111']);
  E.applyPowerup(g, 'wide');
  step(g, 1);
  assert.ok(g.paddle.w > 104, `width ${g.paddle.w}`);
});

test('wide paddle with plenty of time left does not blink', () => {
  const g = gameWith(['1111111111111']);
  E.applyPowerup(g, 'wide');
  step(g, 5);
  assert.equal(E.paddleBlinking(g), false);
  assert.equal(E.paddleDim(g), false);
});

test('wide paddle in its last three seconds blinks bright and dim in turn', () => {
  const g = gameWith(['1111111111111']);
  E.applyPowerup(g, 'wide');
  g.effects.wide = E.WIDE_WARN - 0.01;
  assert.equal(E.paddleBlinking(g), true);
  const seen = new Set();
  for (let i = 0; i < 120; i++) { step(g, 1 / 60); seen.add(E.paddleDim(g)); }
  assert.deepEqual([...seen].sort(), [false, true]);
});

test('wide paddle reaching its last three seconds announces it once', () => {
  const g = gameWith(['1111111111111']);
  E.drainEvents(g);
  E.applyPowerup(g, 'wide');
  step(g, 20.5);
  const warnings = E.drainEvents(g).filter(e => e.type === 'wideEnding');
  assert.equal(warnings.length, 1);
});

test('wide paddle that runs out stops blinking and is back to normal size', () => {
  const g = gameWith(['1111111111111']);
  const base = g.paddle.w;
  E.applyPowerup(g, 'wide');
  step(g, 21);
  assert.equal(E.paddleBlinking(g), false);
  assert.ok(Math.abs(g.paddle.w - base) < 1);
});

test('catching another wide capsule while blinking stops the blink and restarts the time', () => {
  const g = gameWith(['1111111111111']);
  E.applyPowerup(g, 'wide');
  g.effects.wide = 1;
  E.applyPowerup(g, 'wide');
  assert.equal(E.paddleBlinking(g), false);
});

test('shrink makes the paddle three quarters of its size', () => {
  const g = gameWith(['1111111111111']);
  const base = g.paddle.w;
  E.applyPowerup(g, 'shrink');
  step(g, 1);
  assert.ok(Math.abs(g.paddle.w - base * 0.75) < 1);
});

test('holding the right arrow builds up to full paddle speed and keeps going', () => {
  const g = gameWith(['1111111111111']);
  g.paddle.x = g.paddle.w / 2;
  for (let i = 0; i < 60; i++) E.update(g, 1 / 120, { right: true });
  assert.equal(g.paddle.vx, E.PADDLE_SPEED);
  const x = g.paddle.x;
  for (let i = 0; i < 12; i++) E.update(g, 1 / 120, { right: true });
  assert.ok(Math.abs(g.paddle.x - (x + E.PADDLE_SPEED * 0.1)) < 0.01, `moved to ${g.paddle.x}`);
});

test('pressing an arrow never jumps the paddle: each step moves it at most a few pixels', () => {
  const g = gameWith(['1111111111111']);
  let last = g.paddle.x, biggest = 0;
  for (let i = 0; i < 240; i++) {
    E.update(g, 1 / 120, { right: i % 40 < 12, left: i % 40 >= 30 });
    biggest = Math.max(biggest, Math.abs(g.paddle.x - last));
    last = g.paddle.x;
  }
  assert.ok(biggest <= E.PADDLE_SPEED / 120 + 1e-9, `biggest step ${biggest}`);
});

test('the first moment of a press moves the paddle only a little, then faster', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  E.update(g, 1 / 120, { right: true });
  const first = g.paddle.x - x0;
  for (let i = 0; i < 30; i++) E.update(g, 1 / 120, { right: true });
  const x1 = g.paddle.x;
  E.update(g, 1 / 120, { right: true });
  assert.ok(first > 0 && first < (g.paddle.x - x1) / 2, `first ${first}, later ${g.paddle.x - x1}`);
});

test('a quick tap of an arrow nudges the paddle a short smooth distance', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  for (let i = 0; i < 12; i++) E.update(g, 1 / 120, { right: true }); // a 0.1 second tap
  for (let i = 0; i < 30; i++) E.update(g, 1 / 120, {});
  const moved = g.paddle.x - x0;
  assert.equal(g.paddle.vx, 0);
  assert.ok(moved > 5 && moved < 40, `moved ${moved}`);
});

test('letting go of an arrow brings the paddle to a stop within a tenth of a second', () => {
  const g = gameWith(['1111111111111']);
  g.paddle.x = 100;
  for (let i = 0; i < 60; i++) E.update(g, 1 / 120, { right: true });
  for (let i = 0; i < 12; i++) E.update(g, 1 / 120, {});
  assert.equal(g.paddle.vx, 0);
});

test('the paddle keeps moving for the whole time an arrow is held', () => {
  const g = gameWith(['1111111111111']);
  g.paddle.x = g.paddle.w / 2;
  let last = g.paddle.x;
  for (let i = 0; i < 100; i++) {
    E.update(g, 1 / 120, { right: true });
    assert.ok(g.paddle.x > last, `stalled at step ${i}`);
    last = g.paddle.x;
  }
});

test('the default paddle top speed is gentler than before', () => {
  assert.ok(E.PADDLE_SPEED <= 650, `speed ${E.PADDLE_SPEED}`);
});

test('holding the left arrow stops the paddle at the left wall', () => {
  const g = gameWith(['1111111111111']);
  step(g, 3, { left: true });
  assert.ok(Math.abs(g.paddle.x - g.paddle.w / 2) < 0.01);
  assert.equal(g.paddle.vx, 0);
});

test('with no arrow held the paddle stays where it is', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  step(g, 1, {});
  assert.equal(g.paddle.x, x0);
});

/** Steer with the arrows only: head for where the lowest falling ball will cross the paddle line. */
function arrowPilot(g, rng, state) {
  const free = g.balls.filter(b => !b.stuck);
  const falling = free.filter(b => b.vy > 0).sort((a, b) => b.y - a.y);
  let target = g.paddle.x;
  const ball = falling[0] || free.sort((a, b) => b.y - a.y)[0];
  if (ball) {
    let x = ball.x;
    if (ball.vy > 0) {
      x = ball.x + ball.vx * (E.PADDLE_Y - ball.y) / ball.vy;
      const lo = ball.r, span = E.W - 2 * ball.r;
      let u = (x - lo) % (2 * span); if (u < 0) u += 2 * span;
      x = lo + (u > span ? 2 * span - u : u);
    }
    if (rng() < 0.01) {
      // now and then pick a brick to aim at, the way a player lines up a shot; otherwise aim loosely
      const left = g.bricks.filter(b => b.alive && b.type !== 'steel');
      const brick = left.length && rng() < 0.5 ? left[Math.floor(rng() * left.length)] : null;
      if (brick) {
        const angle = Math.atan2(brick.x + brick.w / 2 - x, E.PADDLE_Y - (brick.y + brick.h / 2));
        const off = Math.max(-0.9, Math.min(0.9, angle / (Math.PI / 3)));
        state.aim = -off * g.paddle.w / 2;
      } else {
        state.aim = (rng() - 0.5) * g.paddle.w * 0.6;
      }
    }
    target = x + state.aim;
  }
  // let go early enough to glide to a stop on the target
  const d = target - g.paddle.x, v = g.paddle.vx;
  const stopping = v * Math.abs(v) / (2 * E.PADDLE_BRAKE);
  const gap = d - stopping;
  return { left: gap < -3, right: gap > 3, launch: g.mode === 'serve' || rng() < 0.02, fire: true };
}

for (const [i, level] of LEVELS.entries()) {
  test(`level ${i + 1} (${level.name}) can be cleared steering only with the arrows`, () => {
    const g = E.createGame({ seed: 7, startLevel: i, lives: 99 });
    const rng = E.mulberry32(8);
    const pilot = { aim: 0 };
    const dt = 1 / 120;
    for (let t = 0; t < 6000 && g.mode !== 'cleared' && g.mode !== 'won'; t += dt) {
      E.update(g, dt, arrowPilot(g, rng, pilot));
      E.drainEvents(g);
    }
    assert.ok(g.mode === 'cleared' || g.mode === 'won', `${E.breakableLeft(g)} bricks left`);
  });
}
