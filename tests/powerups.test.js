const test = require('node:test');
const assert = require('node:assert/strict');
const { E, gameWith, placeBall, brickAt, step, noDrops } = require('./helpers.js');
const { POWERUPS, POWERUP_KEYS, pickPowerup } = require('../src/powerups.js');

const OPEN = ['.............', '.............', '.............', '1............'];

test('every power-up has a label, colour and description', () => {
  for (const k of POWERUP_KEYS) {
    const p = POWERUPS[k];
    assert.ok(p.label && p.name && p.color && p.about, k);
  }
  assert.ok(POWERUP_KEYS.length >= 10);
});

test('catching a wide paddle capsule grows the paddle by the wide size', () => {
  const g = gameWith(OPEN);
  const base = g.paddle.w;
  E.applyPowerup(g, 'wide');
  step(g, 1);
  assert.ok(Math.abs(g.paddle.w - base * E.WIDE_GROW) < 1);
});

test('the wide paddle wears off after its time runs out', () => {
  const g = gameWith(OPEN);
  const base = g.paddle.w;
  E.applyPowerup(g, 'wide');
  step(g, POWERUPS.wide.duration + 1);
  assert.equal(g.effects.wide, undefined);
  assert.ok(Math.abs(g.paddle.w - base) < 1);
});

test('shrink cancels an active wide paddle', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'wide');
  E.applyPowerup(g, 'shrink');
  assert.equal(g.effects.wide, undefined);
  assert.ok(g.effects.shrink > 0);
});

test('multi-ball turns one ball into three heading different ways', () => {
  const g = gameWith(OPEN);
  placeBall(g, 400, 300, 0, -400);
  E.applyPowerup(g, 'multi');
  assert.equal(g.balls.length, 3);
  const dirs = new Set(g.balls.map(b => Math.sign(Math.round(b.vx))));
  assert.equal(dirs.size, 3);
});

test('multi-ball on a ball still on the paddle launches it and splits it', () => {
  const g = gameWith(OPEN);
  g.mode = 'play';
  E.applyPowerup(g, 'multi');
  assert.equal(g.balls.length, 3);
  assert.ok(g.balls.every(b => !b.stuck));
});

test('multi-ball never goes past the ball limit', () => {
  const g = gameWith(OPEN);
  placeBall(g, 400, 300, 0, -400);
  for (let i = 0; i < 5; i++) E.applyPowerup(g, 'multi');
  assert.equal(g.balls.length, E.MAX_BALLS);
});

test('slow ball lowers the ball speed and speed up raises it', () => {
  const g = gameWith(OPEN);
  const normal = E.targetBallSpeed(g);
  E.applyPowerup(g, 'slow');
  assert.ok(E.targetBallSpeed(g) < normal * 0.7);
  E.applyPowerup(g, 'fast');
  assert.equal(g.effects.slow, undefined);
  assert.ok(E.targetBallSpeed(g) > normal * 1.2);
});

test('lasers fired under a brick break it', () => {
  const g = gameWith(['1111111111111'], { rng: noDrops });
  placeBall(g, 400, 300, 0, -1);
  g.balls[0].vy = -0.0001; // keep the ball out of the way
  E.applyPowerup(g, 'laser');
  g.paddle.x = 400;
  step(g, 1, { pointerX: 400, fire: true });
  assert.ok(g.bricks.filter(b => !b.alive).length >= 1);
});

test('lasers do nothing without the laser power-up', () => {
  const g = gameWith(['1111111111111'], { rng: noDrops });
  placeBall(g, 20, 300, 0, 300);
  step(g, 0.1, { pointerX: 400, fire: true });
  assert.equal(g.lasers.length, 0);
});

test('with catch active the ball sticks to the paddle and launches when asked', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'catch');
  const ball = placeBall(g, g.paddle.x + 10, E.PADDLE_Y - 20, 0, 400);
  step(g, 0.1, { pointerX: g.paddle.x });
  assert.equal(ball.stuck, true);
  E.update(g, 1 / 120, { pointerX: g.paddle.x, launch: true });
  assert.equal(ball.stuck, false);
  assert.ok(ball.vy < 0 && ball.vx > 0);
});

test('a caught ball launches by itself if the player waits too long', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'catch');
  const ball = placeBall(g, g.paddle.x, E.PADDLE_Y - 20, 0, 400);
  step(g, 0.1, { pointerX: g.paddle.x });
  assert.equal(ball.stuck, true);
  step(g, 3, { pointerX: g.paddle.x });
  assert.equal(ball.stuck, false);
});

test('a fireball burns through a column of bricks without bouncing', () => {
  const g = gameWith(['1', '3', '5', '.', '.', '.', '.', '.'], { rng: noDrops });
  g.bricks.push(Object.assign({}, g.bricks[0], { col: 5, x: 400, alive: true })); // keep the level from clearing
  E.applyPowerup(g, 'fire');
  const b = brickAt(g, 0, 2);
  const ball = placeBall(g, b.x + b.w / 2, b.y + 80, 0, -400);
  step(g, 0.2);
  assert.equal(brickAt(g, 0, 2).alive, false);
  assert.ok(ball.vy < 0, 'ball kept going up after the first brick');
  step(g, 0.4);
  assert.equal(brickAt(g, 0, 1).alive, false);
  assert.equal(brickAt(g, 0, 0).alive, false);
});

test('a fireball still bounces off steel', () => {
  const g = gameWith(['#', '.', '.', '.', '1....'], { rng: noDrops });
  E.applyPowerup(g, 'fire');
  const steel = brickAt(g, 0, 0);
  const ball = placeBall(g, steel.x + steel.w / 2, steel.y + 50, 0, -400);
  step(g, 0.2);
  assert.equal(steel.alive, true);
  assert.ok(ball.vy > 0);
});

test('the safety net saves one dropped ball and then disappears', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'net');
  const ball = placeBall(g, 30, 560, 0, 400);
  step(g, 0.2, { pointerX: 700 });
  assert.equal(g.lives, 3);
  assert.ok(ball.vy < 0);
  assert.equal(g.net, false);
});

test('an extra life adds a life up to the cap', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'life');
  assert.equal(g.lives, 4);
  for (let i = 0; i < 20; i++) E.applyPowerup(g, 'life');
  assert.equal(g.lives, 9);
});

test('a capsule that reaches the paddle is caught and applied', () => {
  const g = gameWith(OPEN);
  placeBall(g, 400, 200, 0, -300);
  g.capsules.push({ x: g.paddle.x, y: E.PADDLE_Y - 30, w: 40, h: 16, type: 'wide', spin: 0 });
  step(g, 0.3, { pointerX: g.paddle.x });
  assert.ok(g.effects.wide > 0);
  assert.equal(g.capsules.length, 0);
});

test('a capsule the paddle misses falls away with no effect', () => {
  const g = gameWith(OPEN);
  placeBall(g, 400, 200, 0, -300);
  g.capsules.push({ x: 60, y: E.PADDLE_Y - 30, w: 40, h: 16, type: 'wide', spin: 0 });
  step(g, 1, { pointerX: 700 });
  assert.equal(g.effects.wide, undefined);
  assert.equal(g.capsules.length, 0);
});

test('losing a life clears every active power-up', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'wide');
  E.applyPowerup(g, 'laser');
  placeBall(g, 30, 590, 0, 400);
  step(g, 0.2, { pointerX: 700 });
  assert.deepEqual(g.effects, {});
});

test('bad capsules turn up more often on later levels', () => {
  const count = (luck) => {
    const rng = E.mulberry32(9);
    let bad = 0;
    for (let i = 0; i < 20000; i++) if (!POWERUPS[pickPowerup(rng, luck)].good) bad++;
    return bad;
  };
  assert.ok(count(2.4) > count(1) * 1.5);
});

test('a ghost ball rises straight through a brick without breaking it', () => {
  const g = gameWith(['......1......', '.............', '.............', '1............'], { rng: noDrops });
  E.applyPowerup(g, 'ghost');
  const b = brickAt(g, 6, 0);
  const ball = placeBall(g, b.x + b.w / 2, b.y + 60, 0, -400);
  step(g, 0.15);
  assert.equal(b.alive, true);
  assert.ok(ball.y < b.y + b.h, 'ball passed into or above the brick');
  assert.ok(ball.vy < 0, 'ball kept rising');
});

test('a ghost ball rises through steel too', () => {
  const g = gameWith(['......#......', '.............', '1............'], { rng: noDrops });
  E.applyPowerup(g, 'ghost');
  const steel = brickAt(g, 6, 0);
  const ball = placeBall(g, steel.x + steel.w / 2, steel.y + 40, 0, -400);
  step(g, 0.12);
  assert.ok(ball.y < steel.y, 'ball got above the steel');
});

test('a ghost ball falling onto a brick hits it as normal', () => {
  const g = gameWith(['.............', '.............', '......1......', '1............'], { rng: noDrops });
  E.applyPowerup(g, 'ghost');
  const b = brickAt(g, 6, 2);
  const ball = placeBall(g, b.x + b.w / 2, b.y - 30, 0, 400);
  step(g, 0.15);
  assert.equal(b.alive, false);
  assert.ok(ball.vy < 0, 'ball bounced back up');
});

test('the portal power-up opens two portals, one on each side, below the bricks', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'portal');
  assert.equal(g.portals.length, 2);
  const [a, b] = g.portals;
  assert.ok(a.x < E.W / 2 && b.x > E.W / 2);
  const lowest = Math.max(...g.bricks.map(br => br.y + br.h));
  for (const p of g.portals) assert.ok(p.y > lowest && p.y < E.PADDLE_Y - 80);
});

test('a ball entering one portal comes out of the other moving the same way', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'portal');
  const [a, b] = g.portals;
  const ball = placeBall(g, a.x, a.y + 30, 0, -400);
  step(g, 0.1);
  assert.ok(Math.hypot(ball.x - b.x, ball.y - b.y) < 60, 'ball is next to the far portal');
  assert.ok(ball.vy < 0 && Math.abs(ball.vx) < 1);
});

test('a ball that just came out of a portal is not sent straight back', () => {
  const g = gameWith(OPEN);
  E.applyPowerup(g, 'portal');
  const [a, b] = g.portals;
  const ball = placeBall(g, a.x, a.y + 30, 0, -400);
  step(g, 0.1);
  ball.vx = -ball.vx; ball.vy = -ball.vy; // aim it back at the exit portal
  step(g, 0.05);
  assert.ok(Math.abs(ball.x - b.x) < 60, 'ball stayed on the exit side');
});

test('portals close when their time runs out', () => {
  const g = gameWith(OPEN);
  placeBall(g, 400, 150, 0, -300);
  E.applyPowerup(g, 'portal');
  step(g, POWERUPS.portal.duration + 0.5, { pointerX: 400 });
  assert.equal(g.portals, null);
});

test('mega ball doubles the ball size and wears off afterwards', () => {
  const g = gameWith(OPEN);
  const ball = placeBall(g, 400, 150, 0, -300);
  E.applyPowerup(g, 'mega');
  step(g, 1, { pointerX: 400 });
  assert.equal(ball.r, E.MEGA_R);
  step(g, POWERUPS.mega.duration + 1, { pointerX: g.balls[0] ? g.balls[0].x : 400 });
  assert.equal(g.balls[0].r, E.BALL_R);
});

test('a mega ball knocks two hits off a brick at once', () => {
  const g = gameWith(['......3......', '.............', '.............', '1............'], { rng: noDrops });
  E.applyPowerup(g, 'mega');
  const b = brickAt(g, 6, 0);
  const ball = placeBall(g, b.x + b.w / 2, b.y + 70, 0, -400);
  ball.r = E.MEGA_R;
  step(g, 0.25);
  assert.equal(b.hp, 1);
});

test('extra balls from multi-ball keep mega size', () => {
  const g = gameWith(OPEN);
  const ball = placeBall(g, 400, 150, 0, -300);
  E.applyPowerup(g, 'mega');
  ball.r = E.MEGA_R;
  E.applyPowerup(g, 'multi');
  assert.ok(g.balls.every(b => b.r === E.MEGA_R));
});
