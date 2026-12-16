const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/levels.js');

const ROW = '.............';

test('a level written out as text reads back exactly the same', () => {
  for (const level of L.LEVELS) {
    assert.deepEqual(L.decodeLevel(L.encodeLevel(level)), level);
  }
});

test('a level copied straight out of levels.js can be pasted into the editor', () => {
  const pasted = "    { name: 'Pasted', rows: [\n      '.............',\n      '1111111111111',\n      '##...###...##'] },";
  assert.deepEqual(L.decodeLevel(pasted), { name: 'Pasted', rows: [ROW, '1111111111111', '##...###...##'] });
});

test('text with no valid rows is turned away', () => {
  assert.equal(L.decodeLevel('hello\n12345'), null);
  assert.equal(L.decodeLevel(''), null);
});

test('text with more than twelve rows keeps only the first twelve', () => {
  const text = 'name: Tall\n' + Array(15).fill('1111111111111').join('\n');
  assert.equal(L.decodeLevel(text).rows.length, 12);
});

test('empty rows at the bottom are trimmed but empty rows at the top are kept', () => {
  const def = L.trimLevel({ name: 'x', rows: [ROW, '1111111111111', ROW, ROW] });
  assert.deepEqual(def.rows, [ROW, '1111111111111']);
});

test('a level of only steel is refused', () => {
  const v = L.validateLevel({ name: 'x', rows: ['#############'] });
  assert.equal(v.ok, false);
  assert.match(v.errors[0], /at least one brick/);
});

test('a brick boxed in by steel on every side is reported as sealed off', () => {
  const def = { name: 'x', rows: ['.###.........', '.#3#.........', '.###.........'] };
  assert.equal(L.findSealedBricks(def).length, 1);
  const v = L.validateLevel(def);
  assert.equal(v.ok, false);
  assert.match(v.errors[0], /walled in/);
});

test('a brick behind steel with a gap the ball can reach is fine', () => {
  const def = { name: 'x', rows: ['4444444444444', '######.######'] };
  assert.deepEqual(L.findSealedBricks(def), []);
  assert.equal(L.validateLevel(def).ok, true);
});

test('a row of the wrong length or with unknown symbols is refused', () => {
  assert.equal(L.validateLevel({ name: 'x', rows: ['111'] }).ok, false);
  assert.equal(L.validateLevel({ name: 'x', rows: ['11111111111x1'] }).ok, false);
});

test('a nameless level is allowed but gets a warning', () => {
  const v = L.validateLevel({ name: '', rows: ['1111111111111'] });
  assert.equal(v.ok, true);
  assert.equal(v.warnings.length, 1);
});
