const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS, COLS, MAX_ROWS, levelParams, parseLevel } = require('../src/levels.js');
const E = require('../src/engine.js');

test('there are at least twenty levels', () => {
  assert.ok(LEVELS.length >= 20);
});

for (const [i, level] of LEVELS.entries()) {
  test(`level ${i + 1} (${level.name}) is a well-formed grid with bricks to break`, () => {
    assert.ok(level.rows.length <= MAX_ROWS);
    for (const row of level.rows) {
      assert.equal(row.length, COLS, `row "${row}"`);
      assert.match(row, /^[.1-5#*?]+$/);
    }
    assert.ok(parseLevel(level).some(c => c.type !== 'steel'));
  });

  test(`level ${i + 1} (${level.name}) has no breakable brick sealed off by steel`, () => {
    // flood from the open space under the grid; anything breakable can be passed through
    const rows = level.rows.length;
    const seen = new Set();
    const queue = [];
    for (let c = 0; c < COLS; c++) queue.push([c, rows]);
    while (queue.length) {
      const [c, r] = queue.pop();
      const key = c + ',' + r;
      if (seen.has(key) || c < 0 || c >= COLS || r < 0 || r > rows) continue;
      if (r < rows && level.rows[r][c] === '#') continue;
      seen.add(key);
      queue.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
    }
    for (const cell of parseLevel(level)) {
      if (cell.type === 'steel') continue;
      assert.ok(seen.has(cell.col + ',' + cell.row), `brick at ${cell.col},${cell.row} is sealed off`);
    }
  });

  test(`level ${i + 1} (${level.name}) can be cleared by a simple autopilot`, () => {
    const g = E.createGame({ seed: 7, startLevel: i, lives: 99 });
    const rng = E.mulberry32(8);
    let aim = 0;
    const dt = 1 / 120;
    for (let t = 0; t < 2400 && g.mode !== 'cleared' && g.mode !== 'won'; t += dt) {
      const free = g.balls.filter(b => !b.stuck).sort((a, b) => (b.vy > 0) - (a.vy > 0) || b.y - a.y);
      if (rng() < 0.01) aim = (rng() - 0.5) * g.paddle.w * 0.8;
      E.update(g, dt, { pointerX: free[0] ? free[0].x + aim : g.paddle.x, launch: g.mode === 'serve' || rng() < 0.02, fire: true });
      E.drainEvents(g);
    }
    assert.ok(g.mode === 'cleared' || g.mode === 'won', `${E.breakableLeft(g)} bricks left`);
  });
}

test('the ball gets faster from one level to the next', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(levelParams(i).ballSpeed > levelParams(i - 1).ballSpeed);
  }
});

test('the paddle never grows and capsules never get more common as levels go on', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(levelParams(i).paddleWidth <= levelParams(i - 1).paddleWidth);
    assert.ok(levelParams(i).dropChance <= levelParams(i - 1).dropChance);
  }
});

test('the last quarter of levels holds far more brick toughness than the first quarter', () => {
  const toughness = (lvl) => parseLevel(lvl).reduce((sum, c) => sum + (c.type === 'steel' ? 3 : c.hp), 0);
  const q = Math.floor(LEVELS.length / 4);
  const first = LEVELS.slice(0, q).reduce((s, l) => s + toughness(l), 0);
  const last = LEVELS.slice(-q).reduce((s, l) => s + toughness(l), 0);
  assert.ok(last > first * 2, `first ${first}, last ${last}`);
});
