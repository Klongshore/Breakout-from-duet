/* Shatterline level editor: paint bricks on a 13 x 12 grid, test-play, save to this browser, share as text. */
(function (root) {
  'use strict';
  var S = root.Shatterline;
  var doc = root.document;
  var $ = function (id) { return doc.getElementById(id); };

  var STORE = 'shatterline.levels.v1';
  var ROWS = S.MAX_ROWS, COLS = S.COLS;

  var TOOLS = [
    { ch: '1', label: '1 hit', key: '1' },
    { ch: '2', label: '2 hits', key: '2' },
    { ch: '3', label: '3 hits', key: '3' },
    { ch: '4', label: '4 hits', key: '4' },
    { ch: '5', label: '5 hits', key: '5' },
    { ch: '#', label: 'Steel', key: 's' },
    { ch: '*', label: 'Bomb', key: 'b' },
    { ch: '?', label: 'Hidden', key: 'h' },
    { ch: '.', label: 'Eraser', key: 'e' }
  ];

  var grid = [];          // ROWS strings of COLS chars
  var tool = '1';
  var undo = [];
  var painting = null;    // char being painted during a drag
  var cells = [];
  var hooks = { onTest: null, onClose: null };

  // ---- Saved levels ----
  function loadSaved() {
    try {
      var list = JSON.parse(root.localStorage.getItem(STORE) || '[]');
      return Array.isArray(list) ? list.filter(function (l) { return S.validateLevel(l).ok; }) : [];
    } catch (e) { return []; }
  }
  function storeSaved(list) {
    try { root.localStorage.setItem(STORE, JSON.stringify(list)); return true; } catch (e) { return false; }
  }

  // ---- Grid state ----
  function blank() { var g = []; for (var r = 0; r < ROWS; r++) g.push(new Array(COLS + 1).join('.')); return g; }
  function setGrid(rows) {
    grid = blank();
    for (var r = 0; r < Math.min(rows.length, ROWS); r++) grid[r] = rows[r];
    drawGrid();
  }
  function currentLevel() {
    var name = $('edName').value.trim() || 'My level';
    return S.trimLevel({ name: name, rows: grid.slice() });
  }
  function snapshot() { undo.push(grid.slice()); if (undo.length > 100) undo.shift(); }

  function setCell(r, c, ch) {
    if (grid[r][c] === ch) return;
    grid[r] = grid[r].slice(0, c) + ch + grid[r].slice(c + 1);
    paintCell(r, c);
  }

  // ---- Drawing ----
  function buildGrid() {
    var el = $('edGrid');
    el.innerHTML = '';
    cells = [];
    for (var r = 0; r < ROWS; r++) {
      cells.push([]);
      for (var c = 0; c < COLS; c++) {
        var d = doc.createElement('div');
        d.className = 'cell';
        d.dataset.r = r; d.dataset.c = c;
        el.appendChild(d);
        cells[r].push(d);
      }
    }
  }
  var CLASS = { '.': '', '1': 'b1', '2': 'b2', '3': 'b3', '4': 'b4', '5': 'b5', '#': 'steel', '*': 'bomb', '?': 'hidden' };
  function paintCell(r, c) {
    var ch = grid[r][c];
    var d = cells[r][c];
    d.className = 'cell ' + CLASS[ch];
    d.textContent = ch === '.' || ch === '1' ? '' : ch === '#' ? '' : ch === '*' ? '●' : ch;
  }
  function drawGrid() {
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) paintCell(r, c);
    refreshText();
  }

  function buildPalette() {
    var el = $('edPalette');
    el.innerHTML = '';
    TOOLS.forEach(function (t) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'tool';
      b.setAttribute('role', 'radio');
      b.dataset.ch = t.ch;
      b.title = t.label + ' (key ' + t.key.toUpperCase() + ')';
      var sw = doc.createElement('span');
      sw.className = 'swatch cell ' + CLASS[t.ch];
      sw.textContent = t.ch === '*' ? '●' : (t.ch === '?' || (t.ch >= '2' && t.ch <= '5')) ? t.ch : '';
      b.appendChild(sw);
      b.appendChild(doc.createTextNode(t.label));
      b.addEventListener('click', function () { selectTool(t.ch); });
      el.appendChild(b);
    });
    selectTool(tool);
  }
  function selectTool(ch) {
    tool = ch;
    var btns = $('edPalette').querySelectorAll('.tool');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-checked', btns[i].dataset.ch === ch ? 'true' : 'false');
  }

  function fillLoadList(selectName) {
    var sel = $('edLoad');
    sel.innerHTML = '';
    var add = function (parent, value, text) {
      var o = doc.createElement('option'); o.value = value; o.textContent = text; parent.appendChild(o); return o;
    };
    add(sel, '', 'Choose a level...');
    var saved = loadSaved();
    if (saved.length) {
      var g1 = doc.createElement('optgroup'); g1.label = 'My levels'; sel.appendChild(g1);
      saved.forEach(function (l, i) { add(g1, 'mine:' + i, l.name); });
    }
    var g2 = doc.createElement('optgroup'); g2.label = 'Built-in levels (opens a copy)'; sel.appendChild(g2);
    S.LEVELS.forEach(function (l, i) { add(g2, 'game:' + i, (i + 1) + '. ' + l.name); });
    sel.value = '';
    if (selectName) {
      var idx = saved.findIndex(function (l) { return l.name === selectName; });
      if (idx >= 0) sel.value = 'mine:' + idx;
    }
    $('edDelete').disabled = !saved.length;
  }

  function refreshText() { $('edText').value = S.encodeLevel(currentLevel()); }

  function say(text, bad) {
    var m = $('edMsg');
    m.textContent = text;
    m.classList.toggle('bad', !!bad);
  }

  // ---- Pointer painting ----
  function cellFromEvent(e) {
    var t = doc.elementFromPoint(e.clientX, e.clientY);
    if (!t || !t.classList || !t.classList.contains('cell') || t.dataset.r == null) return null;
    return { r: +t.dataset.r, c: +t.dataset.c };
  }
  function onDown(e) {
    var hit = cellFromEvent(e);
    if (!hit) return;
    e.preventDefault();
    snapshot();
    var ch = e.button === 2 ? '.' : tool;
    // clicking a cell that already holds the chosen brick clears it
    if (e.button !== 2 && grid[hit.r][hit.c] === tool && tool !== '.') ch = '.';
    painting = ch;
    setCell(hit.r, hit.c, ch);
    try { $('edGrid').setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
  }
  function onMove(e) {
    if (painting == null) return;
    var hit = cellFromEvent(e);
    if (hit) setCell(hit.r, hit.c, painting);
  }
  function onUp() {
    if (painting == null) return;
    painting = null;
    refreshText();
    checkLevel(true);
  }

  function checkLevel(quiet) {
    var v = S.validateLevel(currentLevel());
    if (!v.ok) { say(v.errors[0], true); return false; }
    if (!quiet) say('Looks good.');
    else say('Pick a brick, then click or drag on the grid. Right-click erases. Click a brick again to remove it.');
    return true;
  }

  // ---- Buttons ----
  function wire() {
    var g = $('edGrid');
    g.addEventListener('pointerdown', onDown);
    g.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    g.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    $('edName').addEventListener('input', refreshText);
    $('edUndo').addEventListener('click', function () {
      if (!undo.length) { say('Nothing to undo.'); return; }
      grid = undo.pop(); drawGrid(); checkLevel(true);
    });
    $('edNew').addEventListener('click', function () {
      snapshot(); setGrid(blank()); $('edName').value = ''; refreshText(); say('Grid cleared. Undo brings it back.');
    });
    $('edMirror').addEventListener('click', function () {
      snapshot();
      for (var r = 0; r < ROWS; r++) {
        var row = grid[r].split('');
        for (var c = 0; c < Math.floor(COLS / 2); c++) row[COLS - 1 - c] = row[c];
        grid[r] = row.join('');
      }
      drawGrid(); checkLevel(true);
    });
    $('edLoad').addEventListener('change', function () {
      var v = this.value;
      if (!v) return;
      snapshot();
      var parts = v.split(':'), i = +parts[1];
      var def = parts[0] === 'mine' ? loadSaved()[i] : S.LEVELS[i];
      if (!def) return;
      $('edName').value = parts[0] === 'mine' ? def.name : def.name + ' (my copy)';
      setGrid(def.rows);
      say('Opened ' + def.name + '.');
    });
    $('edDelete').addEventListener('click', function () {
      var v = $('edLoad').value;
      if (!/^mine:/.test(v)) { say('Choose one of your saved levels in Open first, then press Delete.', true); return; }
      var list = loadSaved();
      var i = +v.split(':')[1];
      var name = list[i] && list[i].name;
      if (!name) return;
      if ($('edDelete').dataset.confirm !== v) {
        $('edDelete').dataset.confirm = v;
        $('edDelete').textContent = 'Press again to delete "' + name + '"';
        return;
      }
      list.splice(i, 1);
      storeSaved(list);
      resetDelete();
      fillLoadList();
      say('Deleted ' + name + '.');
    });
    $('edSave').addEventListener('click', save);
    $('edTest').addEventListener('click', function () {
      if (!checkLevel()) return;
      if (hooks.onTest) hooks.onTest(currentLevel());
    });
    $('edClose').addEventListener('click', function () { if (hooks.onClose) hooks.onClose(); });
    $('edCopy').addEventListener('click', function () {
      refreshText();
      var text = $('edText').value;
      var done = function () { say('Level text copied.'); };
      var fallback = function () { $('edText').select(); say('Select the text and copy it with Ctrl+C or Cmd+C.'); };
      try { root.navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
    });
    $('edImport').addEventListener('click', function () {
      var def = S.decodeLevel($('edText').value);
      if (!def) { say('No level rows found. Each row needs 13 of . 1 2 3 4 5 # * ?', true); return; }
      snapshot();
      $('edName').value = def.name;
      setGrid(def.rows);
      checkLevel();
    });
    doc.addEventListener('keydown', function (e) {
      if ($('editor').classList.contains('hidden')) return;
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); $('edUndo').click(); return; }
      var k = e.key.toLowerCase();
      if (k === '0') k = 'e';
      for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].key === k) { selectTool(TOOLS[i].ch); e.preventDefault(); }
    });
  }

  function resetDelete() {
    delete $('edDelete').dataset.confirm;
    $('edDelete').textContent = 'Delete saved level';
  }

  function save() {
    if (!checkLevel()) return;
    var def = currentLevel();
    var list = loadSaved();
    var at = list.findIndex(function (l) { return l.name === def.name; });
    if (at >= 0) list[at] = def; else list.push(def);
    if (!storeSaved(list)) { say('This browser would not save the level. Copy the text below to keep it.', true); return; }
    $('edName').value = def.name;
    fillLoadList(def.name);
    resetDelete();
    say((at >= 0 ? 'Updated ' : 'Saved ') + def.name + '. It is on the title screen under My levels.');
  }

  var built = false;
  function open(def) {
    if (!built) { buildGrid(); buildPalette(); wire(); built = true; }
    if (def) { $('edName').value = def.name; setGrid(def.rows); }
    else if (!grid.length) setGrid(blank());
    fillLoadList(def && def.name);
    resetDelete();
    checkLevel(true);
  }

  root.ShatterlineEditor = {
    open: open,
    loadSaved: loadSaved,
    on: function (name, fn) { hooks[name] = fn; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
