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

test('one click of an arrow moves the paddle exactly one step', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  E.update(g, 1 / 120, { nudge: 1 });           // a click shorter than one frame
  for (let i = 0; i < 60; i++) E.update(g, 1 / 120, {});
  assert.equal(g.paddle.x, x0 + E.PADDLE_STEP);
  assert.equal(g.paddle.vx, 0);
});

test('a normal tap of the right arrow moves the paddle one step, not more', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  const tapFrames = Math.floor(0.15 * 120);     // a 0.15 second tap
  for (let i = 0; i < tapFrames; i++) E.update(g, 1 / 120, { right: true, nudge: i === 0 ? 1 : 0 });
  for (let i = 0; i < 60; i++) E.update(g, 1 / 120, {});
  assert.equal(g.paddle.x, x0 + E.PADDLE_STEP);
});

test('three clicks of the left arrow move the paddle three steps', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  for (let c = 0; c < 3; c++) {
    E.update(g, 1 / 120, { nudge: -1 });
    for (let i = 0; i < 4; i++) E.update(g, 1 / 120, {});
  }
  for (let i = 0; i < 60; i++) E.update(g, 1 / 120, {});
  assert.equal(g.paddle.x, x0 - 3 * E.PADDLE_STEP);
});

test('a click moves the paddle at full speed from the first moment, with no slow start', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  E.update(g, 1 / 120, { nudge: 1 });
  assert.ok(Math.abs(g.paddle.x - x0 - E.PADDLE_SPEED / 120) < 1e-9, `first frame moved ${g.paddle.x - x0}`);
});

test('the step glides across a few frames instead of jumping', () => {
  const g = gameWith(['1111111111111']);
  let last = g.paddle.x, frames = 0;
  E.update(g, 1 / 120, { nudge: 1 });
  for (let i = 0; i < 30; i++) {
    if (g.paddle.x !== last) frames++;
    assert.ok(Math.abs(g.paddle.x - last) <= E.PADDLE_SPEED / 120 + 1e-9);
    last = g.paddle.x;
    E.update(g, 1 / 120, {});
  }
  assert.ok(frames >= 3, `moved over ${frames} frames`);
});

test('holding an arrow past the short delay keeps the paddle moving at full speed', () => {
  const g = gameWith(['1111111111111']);
  g.paddle.x = g.paddle.goal = g.paddle.w / 2;
  E.update(g, 1 / 120, { right: true, nudge: 1 });
  for (let i = 0; i < Math.ceil(E.HOLD_DELAY * 120); i++) E.update(g, 1 / 120, { right: true });
  const x = g.paddle.x;
  for (let i = 0; i < 12; i++) {
    const before = g.paddle.x;
    E.update(g, 1 / 120, { right: true });
    assert.ok(Math.abs(g.paddle.x - before - E.PADDLE_SPEED / 120) < 1e-6, `frame ${i} moved ${g.paddle.x - before}`);
  }
  assert.ok(Math.abs(g.paddle.x - (x + E.PADDLE_SPEED * 0.1)) < 1e-6);
});

test('letting go after a long hold stops the paddle right where it is', () => {
  const g = gameWith(['1111111111111']);
  g.paddle.x = g.paddle.goal = 100;
  for (let i = 0; i < 60; i++) E.update(g, 1 / 120, { right: true, nudge: i === 0 ? 1 : 0 });
  E.update(g, 1 / 120, {});
  const at = g.paddle.x;
  for (let i = 0; i < 30; i++) E.update(g, 1 / 120, {});
  assert.equal(g.paddle.x, at);
  assert.equal(g.paddle.vx, 0);
});

test('holding an arrow just under the delay still moves only one step', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  const frames = Math.floor(E.HOLD_DELAY * 120) - 2;
  for (let i = 0; i < frames; i++) E.update(g, 1 / 120, { left: true, nudge: i === 0 ? -1 : 0 });
  for (let i = 0; i < 60; i++) E.update(g, 1 / 120, {});
  assert.equal(g.paddle.x, x0 - E.PADDLE_STEP);
});

test('the paddle moves a little faster than the earlier 820', () => {
  assert.equal(E.PADDLE_SPEED, 960);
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

/** Steer with arrow clicks only: head for where the lowest falling ball will cross the paddle line. */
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
    // now and then pick a brick to aim at, the way a player lines up a shot; otherwise aim loosely.
    // With only a few bricks left, aim at them more often, as a player would.
    const left = g.bricks.filter(b => b.alive && b.type !== 'steel');
    const few = left.length <= 6;
    if (rng() < (few ? 0.05 : 0.01)) {
      const brick = left.length && (few || rng() < 0.5) ? left[Math.floor(rng() * left.length)] : null;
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
  // far away: hold the arrow and let go on the target; close by: click one step at a time
  const p = g.paddle, d = target - p.x, reach = E.PADDLE_SPEED / 120;
  let nudge = 0, left = false, right = false;
  if (state.hold) {
    if (Math.sign(d) === state.hold && Math.abs(d) > reach) { right = state.hold > 0; left = state.hold < 0; }
    else state.hold = 0;
  } else if (Math.abs(d) > 60) {
    state.hold = Math.sign(d); right = state.hold > 0; left = state.hold < 0;
  } else if (p.goal === p.x && Math.abs(d) >= E.PADDLE_STEP / 2) {
    nudge = Math.sign(d);
  }
  return { nudge, left, right, launch: g.mode === 'serve' || rng() < 0.02, fire: true };
}

/** Play one level with the arrow autopilot; true when it is cleared within the time limit. */
function clearsWithArrows(i, seed) {
  const g = E.createGame({ seed, startLevel: i, lives: 99 });
  const rng = E.mulberry32(seed + 1);
  const pilot = { aim: 0, hold: 0 };
  const dt = 1 / 120;
  for (let t = 0; t < 6000 && g.mode !== 'cleared' && g.mode !== 'won'; t += dt) {
    E.update(g, dt, arrowPilot(g, rng, pilot));
    E.drainEvents(g);
  }
  return g.mode === 'cleared' || g.mode === 'won';
}

for (const [i, level] of LEVELS.entries()) {
  test(`level ${i + 1} (${level.name}) can be cleared steering only with the arrows`, () => {
    // the autopilot plays a few different games; the level only has to be cleared in one of them
    const seeds = [7, 11, 21];
    assert.ok(seeds.some(seed => clearsWithArrows(i, seed)), `not cleared with seeds ${seeds.join(', ')}`);
  });
}
