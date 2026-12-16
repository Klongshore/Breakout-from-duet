const test = require('node:test');
const assert = require('node:assert/strict');
const { E, gameWith, placeBall, brickAt, step, noDrops } = require('./helpers.js');

test('a new game waits on the serve with the ball resting on the paddle', () => {
  const g = gameWith(['1']);
  assert.equal(g.mode, 'serve');
  assert.equal(g.balls.length, 1);
  assert.equal(g.balls[0].stuck, true);
  assert.equal(g.lives, 3);
});

test('launching from the serve sends the ball upward and starts play', () => {
  const g = gameWith(['1']);
  E.update(g, 1 / 120, { launch: true });
  assert.equal(g.mode, 'play');
  assert.ok(g.balls[0].vy < 0);
});

test('the ball rising into a one-hit brick breaks it and comes back down', () => {
  const g = gameWith(['......1......', '.............', '.............', '.....1.......'], { rng: noDrops });
  const target = brickAt(g, 6, 0);
  const ball = placeBall(g, target.x + target.w / 2, target.y + 60, 0, -400);
  step(g, 0.3);
  assert.equal(target.alive, false);
  assert.ok(ball.vy > 0);
  assert.ok(g.score > 0);
});

test('a three-hit brick survives two hits and shows the damage', () => {
  const g = gameWith(['3', '.', '.', '1'], { rng: noDrops });
  const b = brickAt(g, 0, 0);
  E.damageBrick(g, b, 1, 'ball');
  E.damageBrick(g, b, 1, 'ball');
  assert.equal(b.alive, true);
  assert.equal(b.hp, 1);
  E.damageBrick(g, b, 1, 'ball');
  assert.equal(b.alive, false);
});

test('the ball bouncing off steel leaves the steel standing', () => {
  const g = gameWith(['......#......', '1'], { rng: noDrops });
  const steel = brickAt(g, 6, 0);
  const ball = placeBall(g, steel.x + steel.w / 2, steel.y + 60, 0, -400);
  step(g, 0.3);
  assert.equal(steel.alive, true);
  assert.ok(ball.vy > 0);
});

test('a hidden brick takes one hit to appear and one more to break', () => {
  const g = gameWith(['?', '1'], { rng: noDrops });
  const b = brickAt(g, 0, 0);
  assert.equal(b.visible, false);
  E.damageBrick(g, b, 1, 'ball');
  assert.equal(b.visible, true);
  assert.equal(b.alive, true);
  E.damageBrick(g, b, 1, 'ball');
  assert.equal(b.alive, false);
});

test('breaking a bomb destroys its neighbours but not steel or bricks two cells away', () => {
  const g = gameWith(['555..', '5*#.5', '555..'], { rng: noDrops });
  E.damageBrick(g, brickAt(g, 1, 1), 1, 'ball');
  for (const [c, r] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2], [1, 2], [2, 2]]) {
    assert.equal(brickAt(g, c, r).alive, false, `brick ${c},${r} should be gone`);
  }
  assert.equal(brickAt(g, 2, 1).alive, true);
  assert.equal(brickAt(g, 4, 1).alive, true);
});

test('a bomb next to another bomb sets off a chain reaction', () => {
  const g = gameWith(['**..1', '...1.'], { rng: noDrops });
  E.damageBrick(g, brickAt(g, 0, 0), 1, 'ball');
  assert.equal(brickAt(g, 1, 0).alive, false);
  assert.equal(brickAt(g, 4, 0).alive, true);
});

test('the ball landing on the right end of the paddle heads up and to the right', () => {
  const g = gameWith(['1']);
  const p = g.paddle;
  const ball = placeBall(g, p.x + p.w / 2 - 4, E.PADDLE_Y - 20, 0, 400);
  step(g, 0.1, { pointerX: p.x });
  assert.ok(ball.vy < 0);
  assert.ok(ball.vx > 0);
  assert.ok(Math.abs(ball.vx) > Math.abs(ball.vy) * 0.5, 'edge hits should be steep');
});

test('the ball landing dead centre on the paddle goes almost straight up', () => {
  const g = gameWith(['1']);
  const ball = placeBall(g, g.paddle.x, E.PADDLE_Y - 20, 0, 400);
  step(g, 0.1, { pointerX: g.paddle.x });
  assert.ok(ball.vy < 0);
  assert.ok(Math.abs(ball.vx) < 5);
});

test('a ball travelling almost sideways is steepened so it cannot skim forever', () => {
  const g = gameWith(['.............', '1']);
  const ball = placeBall(g, 700, 300, 400, -5);
  step(g, 0.6);
  const s = Math.hypot(ball.vx, ball.vy);
  assert.ok(Math.abs(ball.vy) >= s * 0.27);
});

test('a fast ball does not tunnel through a thin brick', () => {
  const g = gameWith(['1'], { rng: noDrops });
  g.params.ballSpeed = 1400;
  const b = brickAt(g, 0, 0);
  const ball = placeBall(g, b.x + b.w / 2, b.y + 120, 0, -1400);
  step(g, 0.2);
  assert.equal(b.alive, false);
});

test('missing the ball with lives left costs a life and returns to the serve', () => {
  const g = gameWith(['1']);
  placeBall(g, 30, 590, 0, 400);
  step(g, 0.2, { pointerX: 700 });
  assert.equal(g.lives, 2);
  assert.equal(g.mode, 'serve');
  assert.equal(g.balls[0].stuck, true);
});

test('missing the ball on the last life ends the game', () => {
  const g = gameWith(['1'], { lives: 1 });
  placeBall(g, 30, 590, 0, 400);
  step(g, 0.2, { pointerX: 700 });
  assert.equal(g.lives, 0);
  assert.equal(g.mode, 'over');
});

test('losing one of several balls costs nothing', () => {
  const g = gameWith(['1']);
  placeBall(g, 30, 590, 0, 400);
  g.balls.push(E.makeBall(400, 300, 0, -300));
  step(g, 0.2, { pointerX: 700 });
  assert.equal(g.lives, 3);
  assert.equal(g.balls.length, 1);
});

test('breaking the last breakable brick clears the level even with steel left', () => {
  const g = gameWith(['#1#'], { rng: noDrops });
  placeBall(g, 400, 400, 0, -300);
  E.damageBrick(g, brickAt(g, 1, 0), 1, 'ball');
  E.update(g, 1 / 120, {});
  assert.equal(g.mode, 'cleared');
});

test('after the clear pause the next level starts on a fresh serve', () => {
  const g = E.createGame({ seed: 1, levels: [{ name: 'A', rows: ['1'] }, { name: 'B', rows: ['22'] }], rng: noDrops });
  placeBall(g, 400, 400, 0, -300);
  E.damageBrick(g, g.bricks[0], 1, 'ball');
  step(g, 3);
  assert.equal(g.levelIndex, 1);
  assert.equal(g.mode, 'serve');
  assert.equal(g.bricks.length, 2);
});

test('clearing the final level wins the game', () => {
  const g = gameWith(['1'], { rng: noDrops });
  placeBall(g, 400, 400, 0, -300);
  E.damageBrick(g, g.bricks[0], 1, 'ball');
  step(g, 3);
  assert.equal(g.mode, 'won');
});

test('combos within one rally score more per brick than single hits', () => {
  const g = gameWith(['1111111111111'], { rng: noDrops });
  const before = g.score;
  E.damageBrick(g, brickAt(g, 0, 0), 1, 'ball');
  const first = g.score - before;
  for (let c = 1; c < 10; c++) E.damageBrick(g, brickAt(g, c, 0), 1, 'ball');
  const mid = g.score;
  E.damageBrick(g, brickAt(g, 10, 0), 1, 'ball');
  assert.ok(g.score - mid > first);
});

test('the same seed plays out the same way', () => {
  const run = () => {
    const g = E.createGame({ seed: 42 });
    for (let i = 0; i < 2400; i++) E.update(g, 1 / 120, { pointerX: g.balls[0] ? g.balls[0].x : 400, launch: i === 0 });
    return [g.score, g.bricks.filter(b => b.alive).length, g.lives];
  };
  assert.deepEqual(run(), run());
});
