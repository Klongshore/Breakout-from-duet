const E = require('../src/engine.js');

/** Build a game on a one-off level. rows use the same legend as src/levels.js. */
function gameWith(rows, opts = {}) {
  return E.createGame(Object.assign({ seed: 1, levels: [{ name: 'Test', rows }] }, opts));
}

/** Put the game in play with a single free ball at (x, y) moving (vx, vy). */
function placeBall(game, x, y, vx, vy) {
  const ball = E.makeBall(x, y, vx, vy);
  game.balls = [ball];
  game.mode = 'play';
  return ball;
}

/** Centre of the brick at (col, row) in the current level. */
function brickAt(game, col, row) {
  return game.bricks.find(b => b.col === col && b.row === row);
}

function step(game, seconds, input = {}) {
  const dt = 1 / 120;
  for (let t = 0; t < seconds; t += dt) E.update(game, dt, input);
}

const noDrops = () => 0.99; // rng that never drops a capsule

module.exports = { E, gameWith, placeBall, brickAt, step, noDrops };
