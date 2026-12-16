/* Shatterline sound: small synthesized blips with the Web Audio API, no sound files. */
(function (root) {
  'use strict';

  var ctx = null, master = null, muted = false;

  function ensure() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.25;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol || 0.3, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol) {
    if (muted || !ensure()) return;
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    var g = ctx.createGain();
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.value = vol || 0.4;
    src.buffer = buf; src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }

  var NOTES = [523, 587, 659, 784, 880, 988, 1047, 1175, 1319];

  function play(e) {
    switch (e.type) {
      case 'paddle': tone(220, 0.08, 'triangle', 0.35, 330); break;
      case 'wall': tone(180, 0.04, 'square', 0.12); break;
      case 'hit': tone(300 + e.hp * 60, 0.06, 'square', 0.18); break;
      case 'steel': tone(1400, 0.05, 'triangle', 0.12, 900); break;
      case 'reveal': tone(700, 0.12, 'sine', 0.2, 1100); break;
      case 'break': tone(NOTES[Math.min(NOTES.length - 1, (e.combo || 1) - 1)], 0.09, 'square', 0.2); break;
      case 'explode': noise(0.35, 0.5); tone(120, 0.3, 'sawtooth', 0.2, 40); break;
      case 'laser': tone(1600, 0.07, 'sawtooth', 0.08, 700); break;
      case 'launch': tone(440, 0.08, 'triangle', 0.25, 660); break;
      case 'portal': tone(300, 0.18, 'sine', 0.25, 1200); break;
      case 'wideEnding': tone(660, 0.07, 'square', 0.15); tone(520, 0.07, 'square', 0.15, null, 0.12); break;
      case 'netUsed': tone(500, 0.15, 'sine', 0.3, 250); break;
      case 'powerup':
        if (e.good) { tone(660, 0.08, 'sine', 0.3); tone(880, 0.08, 'sine', 0.3, null, 0.08); tone(1320, 0.14, 'sine', 0.3, null, 0.16); }
        else { tone(400, 0.2, 'sawtooth', 0.25, 150); }
        break;
      case 'lifeLost': tone(440, 0.5, 'sawtooth', 0.3, 80); break;
      case 'levelClear': [523, 659, 784, 1047].forEach(function (n, i) { tone(n, 0.16, 'square', 0.22, null, i * 0.11); }); break;
      case 'gameOver': [392, 330, 262, 196].forEach(function (n, i) { tone(n, 0.3, 'triangle', 0.3, null, i * 0.22); }); break;
      case 'won': [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (n, i) { tone(n, 0.2, 'square', 0.22, null, i * 0.13); }); break;
    }
  }

  root.ShatterlineAudio = {
    unlock: function () { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    play: play,
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    setMuted: function (m) { muted = !!m; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
