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

test('holding the right arrow moves the paddle right at paddle speed', () => {
  const g = gameWith(['1111111111111']);
  const x0 = g.paddle.x;
  for (let i = 0; i < 30; i++) E.update(g, 1 / 120, { right: true });
  assert.ok(Math.abs(g.paddle.x - (x0 + E.PADDLE_SPEED * 0.25)) < 1, `moved to ${g.paddle.x}`);
});

test('holding the left arrow stops the paddle at the left wall', () => {
  const g = gameWith(['1111111111111']);
  step(g, 3, { left: true });
  assert.ok(Math.abs(g.paddle.x - g.paddle.w / 2) < 0.01);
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
    if (rng() < 0.01) state.aim = (rng() - 0.5) * g.paddle.w * 0.6;
    target = x + state.aim;
  }
  const d = target - g.paddle.x;
  return { left: d < -4, right: d > 4, launch: g.mode === 'serve' || rng() < 0.02, fire: true };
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
