/*
 * Shatterline power-up catalogue. Capsules fall from broken bricks; catch them with the paddle.
 * duration: seconds the effect lasts (0 = instant, null = until used).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Shatterline = Object.assign(root.Shatterline || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var POWERUPS = {
    wide:   { label: 'W', name: 'Wide Paddle',   color: '#3ddc97', duration: 20, good: true,  weight: 14, about: 'Paddle grows for 20 seconds, and blinks before it shrinks back.' },
    multi:  { label: 'M', name: 'Multi-Ball',    color: '#4cc9f0', duration: 0,  good: true,  weight: 12, about: 'Every ball splits into three.' },
    slow:   { label: 'S', name: 'Slow Ball',     color: '#a78bfa', duration: 15, good: true,  weight: 12, about: 'Balls slow down by a third.' },
    laser:  { label: 'L', name: 'Laser Cannons', color: '#ff5d8f', duration: 15, good: true,  weight: 9,  about: 'Space or click fires twin lasers.' },
    catch:  { label: 'C', name: 'Catch',         color: '#f9c74f', duration: 20, good: true,  weight: 9,  about: 'Ball sticks to the paddle; aim, then launch.' },
    fire:   { label: 'F', name: 'Fireball',      color: '#ff8c42', duration: 10, good: true,  weight: 6,  about: 'Ball burns straight through bricks.' },
    net:    { label: 'N', name: 'Safety Net',    color: '#90e0ef', duration: null, good: true, weight: 7, about: 'A barrier saves one dropped ball.' },
    ghost:  { label: 'G', name: 'Ghost Ball',    color: '#e0e1ff', duration: 12, good: true,  weight: 7,  about: 'Ball drifts up through bricks and steel, and only hits them on the way down.' },
    portal: { label: 'P', name: 'Portals',       color: '#b388ff', duration: 15, good: true,  weight: 6,  about: 'Two linked portals open; a ball that enters one comes out the other.' },
    mega:   { label: 'B', name: 'Mega Ball',     color: '#ffd166', duration: 12, good: true,  weight: 6,  about: 'Ball doubles in size and hits twice as hard.' },
    life:   { label: '+', name: 'Extra Life',    color: '#ffffff', duration: 0,  good: true,  weight: 3,  about: 'One more life.' },
    shrink: { label: '-', name: 'Shrink',        color: '#8d99ae', duration: 15, good: false, weight: 5,  about: 'Paddle shrinks to three quarters. Watch out!' },
    fast:   { label: '!', name: 'Speed Up',      color: '#ef233c', duration: 12, good: false, weight: 5,  about: 'Balls speed up. Watch out!' }
  };

  var POWERUP_KEYS = Object.keys(POWERUPS);

  /** Pick a capsule type. Bad capsules get more likely as badLuck grows. */
  function pickPowerup(rng, badLuck) {
    var luck = badLuck || 1;
    var total = 0, i, p;
    for (i = 0; i < POWERUP_KEYS.length; i++) {
      p = POWERUPS[POWERUP_KEYS[i]];
      total += p.good ? p.weight : p.weight * luck;
    }
    var roll = rng() * total;
    for (i = 0; i < POWERUP_KEYS.length; i++) {
      p = POWERUPS[POWERUP_KEYS[i]];
      roll -= p.good ? p.weight : p.weight * luck;
      if (roll < 0) return POWERUP_KEYS[i];
    }
    return POWERUP_KEYS[POWERUP_KEYS.length - 1];
  }

  return { POWERUPS: POWERUPS, POWERUP_KEYS: POWERUP_KEYS, pickPowerup: pickPowerup };
});
