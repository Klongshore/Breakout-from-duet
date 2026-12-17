/* Shatterline front end: input, game loop, menus and saved progress. */
(function (root) {
  'use strict';
  var S = root.Shatterline, Audio = root.ShatterlineAudio;
  var doc = root.document;

  var canvas = doc.getElementById('game');
  var renderer = new root.ShatterlineRenderer(canvas);
  var $ = function (id) { return doc.getElementById(id); };

  var STORE = 'shatterline.v1';
  var save = load();
  function load() {
    try { return Object.assign({ best: 0, unlocked: 1, muted: false }, JSON.parse(root.localStorage.getItem(STORE) || '{}')); }
    catch (e) { return { best: 0, unlocked: 1, muted: false }; }
  }
  function store() { try { root.localStorage.setItem(STORE, JSON.stringify(save)); } catch (e) { /* private mode */ } }
  Audio.setMuted(save.muted);

  var Editor = root.ShatterlineEditor;
  var game = null;
  var run = null;                 // { levels, start, custom, fromEditor }
  var screen = 'title';           // title | playing | paused | ended | editor
  var input = { pointerX: null, left: false, right: false, nudge: 0, launch: false, fire: false }; // pointerX stays null: the paddle moves only by arrows
  var touch = false;
  var ui = { best: save.best, muted: save.muted, overlay: true, touch: false };

  // ---- Menus ----
  function fillLevelSelect(prefer) {
    var sel = $('startLevel');
    sel.innerHTML = '';
    var add = function (parent, value, text) {
      var o = doc.createElement('option'); o.value = value; o.textContent = text; parent.appendChild(o);
    };
    var g1 = doc.createElement('optgroup'); g1.label = 'Levels'; sel.appendChild(g1);
    for (var i = 0; i < Math.min(save.unlocked, S.LEVELS.length); i++) add(g1, 'game:' + i, 'Level ' + (i + 1) + '. ' + S.LEVELS[i].name);
    var mine = Editor.loadSaved();
    if (mine.length) {
      var g2 = doc.createElement('optgroup'); g2.label = 'My levels'; sel.appendChild(g2);
      if (mine.length > 1) add(g2, 'mine:all', 'All my levels (' + mine.length + ')');
      mine.forEach(function (l, j) { add(g2, 'mine:' + j, l.name); });
    }
    sel.value = prefer && sel.querySelector('option[value="' + prefer + '"]') ? prefer : 'game:' + (Math.min(save.unlocked, S.LEVELS.length) - 1);
    $('bestLine').textContent = save.best ? 'Best score: ' + save.best + ' · Levels unlocked: ' + Math.min(save.unlocked, S.LEVELS.length) + ' of ' + S.LEVELS.length : '';
  }

  function fillLegend() {
    var html = '';
    S.POWERUP_KEYS.forEach(function (k) {
      var p = S.POWERUPS[k];
      html += '<div><span class="pill' + (p.good ? '' : ' bad') + '" style="background:' + p.color + '">' + p.label + '</span><span><b>' + p.name + '.</b> ' + p.about + '</span></div>';
    });
    $('legend').innerHTML = html;
  }

  function show(id) {
    ['title', 'paused', 'ended', 'editor'].forEach(function (o) { $(o).classList.toggle('hidden', o !== id); });
    ui.overlay = !!id;
    $('controls').classList.toggle('off', !(screen === 'playing' || screen === 'paused'));
    if (screen !== 'playing') releaseControls();
    $('pauseBtn').classList.toggle('hidden', screen !== 'playing');
    var fromEditor = !!(run && run.fromEditor);
    $('backToEditor').classList.toggle('hidden', !fromEditor);
    $('backToEditorP').classList.toggle('hidden', !fromEditor);
  }

  function startRun(r) {
    Audio.unlock();
    run = r;
    game = S.createGame({ levels: r.levels, startLevel: r.start || 0 });
    screen = 'playing';
    show(null);
    input.launch = false;
  }
  function startGame(level) { startRun({ levels: S.LEVELS, start: level || 0, custom: false }); }

  function startFromSelect() {
    var v = $('startLevel').value || 'game:0';
    var parts = v.split(':');
    if (parts[0] === 'mine') {
      var mine = Editor.loadSaved();
      if (!mine.length) return startGame(0);
      if (parts[1] === 'all') startRun({ levels: mine, start: 0, custom: true, pick: v });
      else startRun({ levels: [mine[+parts[1]] || mine[0]], start: 0, custom: true, pick: v });
    } else {
      startGame(+parts[1] || 0);
    }
  }

  function openEditor(def) {
    screen = 'editor';
    run = null;
    show('editor');
    Editor.open(def);
  }
  Editor.on('onTest', function (def) { startRun({ levels: [def], start: 0, custom: true, fromEditor: true, def: def }); });
  Editor.on('onClose', function () { toTitle(); });

  function pause() {
    if (screen !== 'playing') return;
    screen = 'paused'; show('paused');
  }
  function resume() {
    if (screen !== 'paused') return;
    screen = 'playing'; show(null);
    input.launch = false;
  }
  function toTitle() {
    var pick = run && run.pick;
    screen = 'title'; run = null; game = null; fillLevelSelect(pick); show('title');
  }
  function endGame(won) {
    screen = 'ended';
    if (!run.custom && game.score > save.best) { save.best = game.score; ui.best = save.best; }
    store();
    if (run.custom) {
      $('endTitle').textContent = won ? (game.levels.length > 1 ? 'All your levels cleared!' : 'Level cleared!') : 'Game over';
      $('endText').textContent = (won ? '' : 'Bricks left: ' + S.breakableLeft(game) + '. ') + 'Score: ' + game.score + ' (scores on your own levels don\u2019t count toward your best).';
    } else {
      $('endTitle').textContent = won ? 'You shattered them all!' : 'Game over';
      $('endText').textContent = (won ? 'All ' + game.levels.length + ' levels cleared. ' : 'You reached level ' + (game.levelIndex + 1) + '. ') +
        'Score: ' + game.score + (game.score >= save.best ? ' (new best!)' : ' · Best: ' + save.best);
    }
    show('ended');
  }

  $('play').addEventListener('click', startFromSelect);
  $('openEditor').addEventListener('click', function () { openEditor(); });
  $('resume').addEventListener('click', resume);
  $('restartLevel').addEventListener('click', function () {
    startRun(Object.assign({}, run, { start: game.levelIndex }));
  });
  $('quit').addEventListener('click', toTitle);
  $('again').addEventListener('click', function () { startRun(Object.assign({}, run, { start: 0 })); });
  $('toTitle').addEventListener('click', toTitle);
  $('backToEditor').addEventListener('click', function () { openEditor(); });
  $('backToEditorP').addEventListener('click', function () { openEditor(); });
  $('pauseBtn').addEventListener('click', function (e) { e.stopPropagation(); pause(); });

  // ---- Input ----
  // The paddle moves only with the arrow buttons under the playing field (or the arrow keys).
  // A click or tap on the playing field launches the ball or fires lasers; it never moves the paddle.
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') { touch = true; ui.touch = true; }
    Audio.unlock();
    if (screen === 'playing') { input.launch = true; input.fire = true; }
  });
  canvas.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false }); // no long-press buzz
  root.addEventListener('pointerup', function () { input.fire = false; });

  /** Make a button act while it is held down, by mouse, touch or pen. */
  function holdButton(btn, onDown, onUp) {
    var pointers = {};
    function up(e) {
      if (!pointers[e.pointerId]) return;
      delete pointers[e.pointerId];
      if (!Object.keys(pointers).length) { btn.classList.remove('held'); onUp(); }
    }
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      Audio.unlock();
      if (e.pointerType === 'touch') ui.touch = true;
      if (e.button > 0) return;            // left button, finger or pen only
      pointers[e.pointerId] = true;
      btn.classList.add('held');
      onDown();
    });
    // keep moving for as long as the press lasts, even if the finger or mouse drifts off the button
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // stop the phone treating a held button as a long press, which buzzes (haptic feedback)
    btn.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    btn.addEventListener('click', function (e) { e.preventDefault(); });
    return function release() { pointers = {}; btn.classList.remove('held'); };
  }
  var held = { left: false, right: false };
  var releaseLeft = holdButton($('moveLeft'), function () { held.left = true; input.left = true; input.nudge -= 1; }, function () { held.left = false; input.left = keyHeld.left; });
  var releaseRight = holdButton($('moveRight'), function () { held.right = true; input.right = true; input.nudge += 1; }, function () { held.right = false; input.right = keyHeld.right; });
  var releaseLaunch = holdButton($('launchBtn'), function () { if (screen === 'playing') { input.launch = true; input.fire = true; } }, function () { input.fire = false; });
  function releaseControls() {
    releaseLeft(); releaseRight(); releaseLaunch();
    held.left = held.right = keyHeld.left = keyHeld.right = false;
    input.left = input.right = input.fire = false;
    input.nudge = 0;
  }

  var KEYS_LEFT = ['ArrowLeft', 'a', 'A'], KEYS_RIGHT = ['ArrowRight', 'd', 'D'];
  var keyHeld = { left: false, right: false };
  root.addEventListener('keydown', function (e) {
    var k = e.key;
    if (screen === 'editor') return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (KEYS_LEFT.indexOf(k) >= 0) { if (!e.repeat) input.nudge -= 1; keyHeld.left = input.left = true; e.preventDefault(); }
    else if (KEYS_RIGHT.indexOf(k) >= 0) { if (!e.repeat) input.nudge += 1; keyHeld.right = input.right = true; e.preventDefault(); }
    else if (k === ' ' || k === 'Spacebar') {
      if (screen === 'playing') { e.preventDefault(); if (!e.repeat) input.launch = true; input.fire = true; }
      else if (screen === 'title' && doc.activeElement === doc.body) { e.preventDefault(); $('play').click(); }
    } else if (k === 'p' || k === 'P' || k === 'Escape') {
      if (screen === 'playing') pause(); else if (screen === 'paused') resume();
    } else if (k === 'm' || k === 'M') {
      save.muted = Audio.toggleMute(); ui.muted = save.muted; store();
    } else if (k === 'Enter' && screen === 'title' && doc.activeElement === doc.body) {
      $('play').click();
    }
  });
  root.addEventListener('keyup', function (e) {
    var k = e.key;
    if (KEYS_LEFT.indexOf(k) >= 0) { keyHeld.left = false; input.left = held.left; }
    else if (KEYS_RIGHT.indexOf(k) >= 0) { keyHeld.right = false; input.right = held.right; }
    else if (k === ' ' || k === 'Spacebar') input.fire = false;
  });
  doc.addEventListener('visibilitychange', function () { if (doc.hidden) pause(); });
  root.addEventListener('blur', function () { pause(); releaseControls(); });
  root.addEventListener('resize', function () { renderer.resize(); });

  // ---- Loop ----
  var STEP = 1 / 120;
  var acc = 0, last = performance.now();

  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (screen === 'playing' && game) {
      acc += dt;
      while (acc >= STEP) {
        S.update(game, STEP, input);
        input.launch = false;
        var events = S.drainEvents(game);
        for (var i = 0; i < events.length; i++) {
          var ev = events[i];
          renderer.handle(ev);
          Audio.play(ev);
          if (!run.custom && ev.type === 'levelStart' && ev.level > save.unlocked) { save.unlocked = ev.level; store(); }
          if (!run.custom && ev.type === 'won') { save.unlocked = game.levels.length; }
        }
        acc -= STEP;
      }
      if (game.score > ui.best) ui.best = game.score;
      if (game.mode === 'over' || game.mode === 'won') endGame(game.mode === 'won');
    } else {
      acc = 0;
    }
    renderer.step(dt);
    renderer.draw(game || demoState, ui, screen === 'playing' ? acc / STEP : 1);
    root.requestAnimationFrame(frame);
  }

  // a level drawn behind the title screen
  var demoState = S.createGame({ seed: 3, startLevel: 0 });

  fillLegend();
  fillLevelSelect();
  show('title');
  root.ShatterlineDebug = { get game() { return game; }, start: startGame, get screen() { return screen; }, openEditor: openEditor };
  root.requestAnimationFrame(frame);
})(typeof globalThis !== 'undefined' ? globalThis : this);
