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
      paddleWidth: Math.max(80, 104 - Math.max(0, i - 7) * 2),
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

  return { COLS: COLS, MAX_ROWS: MAX_ROWS, LEVELS: LEVELS, levelParams: levelParams, parseLevel: parseLevel };
});
