/*
 * Shatterline level data.
 *
 * Each level is a grid of 13 columns. Legend:
 *   .      empty
 *   1-5    normal brick, number = hits needed
 *   #      steel (can't be broken, doesn't count toward clearing)
 *   *      bomb brick (1 hit, blows up its 8 neighbours)
 *   ?      hidden brick (invisible until hit, then 1 more hit)
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Shatterline = Object.assign(root.Shatterline || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var COLS = 13;
  var MAX_ROWS = 12;

  var LEVELS = [
    { name: 'Warm Up', rows: [
      '.............',
      '1111111111111',
      '1111111111111',
      '2222222222222',
      '1111111111111'] },
    { name: 'Stripes', rows: [
      '2222222222222',
      '.............',
      '1111111111111',
      '.............',
      '2222222222222',
      '.............',
      '1111111111111'] },
    { name: 'Pyramid', rows: [
      '......3......',
      '.....222.....',
      '....22222....',
      '...1111111...',
      '..111111111..',
      '.11111111111.'] },
    { name: 'Two Pillars', rows: [
      '.333.....333.',
      '.222.....222.',
      '.222.....222.',
      '.111.....111.',
      '.111..*..111.',
      '.111.....111.'] },
    { name: 'Checkerboard', rows: [
      '2.2.2.2.2.2.2',
      '.2.2.2.2.2.2.',
      '3.3.3.3.3.3.3',
      '.3.3.3.3.3.3.',
      '2.2.2.2.2.2.2',
      '.1.1.1.1.1.1.'] },
    { name: 'First Steel', rows: [
      '3333333333333',
      '2222222222222',
      '#.#.#.#.#.#.#',
      '1111111111111',
      '1111111111111'] },
    { name: 'Diamond', rows: [
      '......4......',
      '.....343.....',
      '....33*33....',
      '...2222222...',
      '....22*22....',
      '.....111.....',
      '......1......'] },
    { name: 'Bombs Away', rows: [
      '2222222222222',
      '2*2222*2222*2',
      '2222222222222',
      '3333333333333',
      '3*333*333*333',
      '1111111111111'] },
    { name: 'Hidden Rows', rows: [
      '?????????????',
      '3333333333333',
      '?????????????',
      '2222222222222',
      '2222222222222',
      '1111111111111'] },
    { name: 'Steel Gate', rows: [
      '4444444444444',
      '4444444444444',
      '3333333333333',
      '##...###...##',
      '2222222222222',
      '1111111111111'] },
    { name: 'Crowns', rows: [
      '3...3...3...3',
      '33.333.333.33',
      '.333.333.333.',
      '..3...3...3..',
      '4444444444444',
      '2222222222222',
      '1111111111111'] },
    { name: 'Hourglass', rows: [
      '5555555555555',
      '.44444444444.',
      '..333333333..',
      '...2*2*2*2...',
      '..333333333..',
      '.44444444444.',
      '5555555555555'] },
    { name: 'Arrowhead', rows: [
      '......5......',
      '.....555.....',
      '....55555....',
      '...5555555...',
      '..44.444.44..',
      '.....444.....',
      '.....444.....',
      '#....333....#'] },
    { name: 'Minefield', rows: [
      '4*4*4*4*4*4*4',
      '3333333333333',
      '*3*3*3*3*3*3*',
      '3333333333333',
      '4444444444444',
      '?????????????'] },
    { name: 'The Cage', rows: [
      '#############',
      '#44444444444#',
      '#4*4444444*4#',
      '#33333333333#',
      '#33333333333#',
      '####.....####'] },
    { name: 'Rings', rows: [
      '...4444444...',
      '..4.......4..',
      '.4..55555..4.',
      '.4..5*#*5..4.',
      '.4..55555..4.',
      '..4.......4..',
      '...4444444...',
      '3333333333333'] },
    { name: 'Ghost Grid', rows: [
      '?5?5?5?5?5?5?',
      '5?5?5?5?5?5?5',
      '?4?4?4?4?4?4?',
      '4?4?4?4?4?4?4',
      '3333333333333',
      '3333333333333'] },
    { name: 'Bulwark', rows: [
      '5555555555555',
      '5555555555555',
      '#4#4#4#4#4#4#',
      '4444444444444',
      '#3#3#3#3#3#3#',
      '3333333333333',
      '2222222222222'] },
    { name: 'Spiral', rows: [
      '5555555555555',
      '5...........5',
      '5.444444444.5',
      '5.4.......4.5',
      '5.4.33333.4.5',
      '5.4.3*?*3.4.5',
      '5.4.33333.4.5',
      '5.4.......4.5',
      '5.444444444.5',
      '5...........5'] },
    { name: 'Labyrinth', rows: [
      '5555555555555',
      '####...######',
      '4444444444444',
      '######...####',
      '4444444444444',
      '##...########',
      '3333333333333',
      '3333333333333'] },
    { name: 'Citadel', rows: [
      '?????????????',
      '5555555555555',
      '#5555***5555#',
      '#44444444444#',
      '#44444444444#',
      '#33333333333#',
      '####.....####',
      '2222222222222'] },
    { name: 'Storm Front', rows: [
      '5*5*5*5*5*5*5',
      '5555555555555',
      '?????????????',
      '4444444444444',
      '#.#.#.#.#.#.#',
      '4444444444444',
      '4444444444444',
      '3333333333333'] },
    { name: 'Iron Curtain', rows: [
      '5555555555555',
      '5555555555555',
      '5?5?5?5?5?5?5',
      '4444444444444',
      '##..#####..##',
      '5555555555555',
      '####.....####',
      '4444444444444',
      '3333333333333'] },
    { name: 'Final Shatter', rows: [
      '5555555555555',
      '5*555*5*555*5',
      '5555555555555',
      '#55555555555#',
      '#44444444444#',
      '#4?4?4?4?4?4#',
      '#44444444444#',
      '##..#####..##',
      '#55555555555#',
      '###.......###',
      '4444444444444'] }
  ];

  /** Difficulty knobs for a level (0-based index). Later levels are faster and tighter. */
  function levelParams(index) {
    var i = Math.max(0, index);
    return {
      ballSpeed: 330 + i * 12,                       // pixels per second at the start of a rally
      paddleWidth: Math.max(60, 76 - Math.max(0, i - 7) * 1.5), // starts small; Wide Paddle grows it for a while
      dropChance: Math.max(0.12, 0.24 - i * 0.005),  // chance a broken brick drops a capsule
      badLuck: 1 + i * 0.06                          // how much more often bad capsules show up
    };
  }

  /** Turn a level definition into a flat list of brick specs. */
  function parseLevel(def) {
    var cells = [];
    for (var row = 0; row < def.rows.length; row++) {
      var line = def.rows[row];
      for (var col = 0; col < line.length; col++) {
        var ch = line[col];
        if (ch === '.') continue;
        if (ch >= '1' && ch <= '5') cells.push({ col: col, row: row, type: 'normal', hp: ch.charCodeAt(0) - 48 });
        else if (ch === '#') cells.push({ col: col, row: row, type: 'steel', hp: Infinity });
        else if (ch === '*') cells.push({ col: col, row: row, type: 'bomb', hp: 1 });
        else if (ch === '?') cells.push({ col: col, row: row, type: 'hidden', hp: 2 });
        else throw new Error('Unknown brick "' + ch + '" in level ' + def.name);
      }
    }
    return cells;
  }

  var ROW_PATTERN = /^[.1-5#*?]{13}$/;

  /**
   * Breakable bricks that no ball can ever reach because steel walls them off.
   * Floods from the open space under the grid; breakable bricks count as passable.
   */
  function findSealedBricks(def) {
    var rows = def.rows.length;
    var seen = {};
    var stack = [];
    for (var c = 0; c < COLS; c++) stack.push([c, rows]);
    while (stack.length) {
      var cell = stack.pop(), col = cell[0], row = cell[1];
      if (col < 0 || col >= COLS || row < 0 || row > rows) continue;
      var key = col + ',' + row;
      if (seen[key]) continue;
      if (row < rows && def.rows[row][col] === '#') continue;
      seen[key] = true;
      stack.push([col + 1, row], [col - 1, row], [col, row + 1], [col, row - 1]);
    }
    return parseLevel(def).filter(function (b) { return b.type !== 'steel' && !seen[b.col + ',' + b.row]; });
  }

  /** Drop empty rows at the bottom (empty rows at the top are kept: they set how high the bricks sit). */
  function trimLevel(def) {
    var rows = def.rows.slice();
    while (rows.length && /^\.+$/.test(rows[rows.length - 1])) rows.pop();
    return { name: def.name, rows: rows };
  }

  /** Check a level before it is played or saved. */
  function validateLevel(def) {
    var errors = [], warnings = [];
    if (!def || !def.rows || !def.rows.length) errors.push('The level has no rows.');
    else {
      if (def.rows.length > MAX_ROWS) errors.push('A level can have at most ' + MAX_ROWS + ' rows.');
      for (var i = 0; i < def.rows.length; i++) {
        if (!ROW_PATTERN.test(def.rows[i])) { errors.push('Row ' + (i + 1) + ' must be 13 of . 1 2 3 4 5 # * ?'); break; }
      }
      if (!errors.length) {
        if (!parseLevel(def).some(function (b) { return b.type !== 'steel'; })) errors.push('Add at least one brick that can be broken.');
        var sealed = findSealedBricks(def);
        if (sealed.length) errors.push(sealed.length + (sealed.length === 1 ? ' brick is' : ' bricks are') + ' walled in by steel, so the level could never be cleared.');
      }
    }
    if (def && (!def.name || !String(def.name).trim())) warnings.push('The level has no name.');
    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  /** Level as shareable text: a name line, then one line per row. */
  function encodeLevel(def) {
    return 'name: ' + (def.name || 'Untitled') + '\n' + def.rows.join('\n');
  }

  /**
   * Read a level back from text. Accepts the encodeLevel format and also a level copied
   * out of levels.js (quotes, commas and brackets are ignored).
   */
  function decodeLevel(text) {
    var name = 'Untitled';
    var rows = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      if (rows.length === 0) {
        var quoted = line.match(/name\s*:\s*(['"])(.*?)\1/i);   // copied from levels.js
        var plain = line.match(/^\s*name\s*:\s*(.+)$/i);          // the editor's own text
        if (quoted) name = quoted[2].trim();
        else if (plain) name = plain[1].trim();
      }
      var cleaned = line.replace(/rows\s*:\s*\[/i, '').replace(/[\s'",\[\]{}]/g, '');
      if (ROW_PATTERN.test(cleaned)) rows.push(cleaned);
    });
    if (!rows.length) return null;
    return { name: name.slice(0, 40), rows: rows.slice(0, MAX_ROWS) };
  }

  return {
    COLS: COLS, MAX_ROWS: MAX_ROWS, LEVELS: LEVELS,
    levelParams: levelParams, parseLevel: parseLevel,
    findSealedBricks: findSealedBricks, trimLevel: trimLevel, validateLevel: validateLevel,
    encodeLevel: encodeLevel, decodeLevel: decodeLevel
  };
});
