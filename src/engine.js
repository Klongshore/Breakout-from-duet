/*
 * Shatterline game engine: pure game state and physics, no DOM.
 * The browser front end (main.js) feeds it input and draws the state;
 * the tests drive it directly in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(Object.assign({}, require('./levels.js'), require('./powerups.js')));
  } else {
    root.Shatterline = Object.assign(root.Shatterline || {}, factory(root.Shatterline));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  var LEVELS = deps.LEVELS, levelParams = deps.levelParams, parseLevel = deps.parseLevel;
  var POWERUPS = deps.POWERUPS, pickPowerup = deps.pickPowerup;

  // ---- Playfield geometry (logical pixels) ----
  var W = 800, H = 600;
  var TOP = 44;                       // HUD strip; the ceiling sits here
  var BRICK = { cols: 13, w: 56, h: 22, gap: 4, left: 12, top: 72 };
  var PADDLE_Y = 556, PADDLE_H = 14;
  var BALL_R = 7;
  var NET_Y = H - 14;
  var MAX_BALLS = 12;
  var MAX_CAPSULES = 4;
  var MAX_BOUNCE = Math.PI / 3;       // 60 degrees either side of straight up
  var MIN_VERTICAL = 0.28;            // keeps balls from skimming sideways forever
  var PADDLE_SPEED = 960;             // paddle speed while it moves (pixels per second), the same from the first moment
  var PADDLE_STEP = 24;               // one arrow click moves the paddle this far
  var HOLD_DELAY = 0.25;              // seconds an arrow is held before the paddle keeps going on its own
  var WIDE_GROW = 1.6;                // Wide Paddle size
  var SHRINK = 0.75;                  // Shrink size
  var WIDE_WARN = 3;                  // seconds before Wide Paddle ends that the paddle blinks
  var BLINK_HALF = 0.2;               // seconds the paddle spends dim or bright in each blink
  var CAPSULE_SPEED = 150;
  var LASER_SPEED = 760;
  var LASER_COOLDOWN = 0.28;
  var CATCH_HOLD = 2.5;               // seconds a caught ball waits before launching itself
  var START_LIVES = 3, MAX_LIVES = 9;
  var MEGA_R = BALL_R * 2;
  var PORTAL_R = 20;
  var PORTAL_COOLDOWN = 0.35;         // seconds before a ball can use a portal again

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  var HP_COLORS = ['#4cc9f0', '#3ddc97', '#f9c74f', '#ff8c42', '#f72585'];
  function brickColor(b) {
    if (b.type === 'steel') return '#9aa5b1';
    if (b.type === 'bomb') return '#ef233c';
    if (b.type === 'hidden') return '#c77dff';
    return HP_COLORS[clamp(b.hp, 1, 5) - 1];
  }

  // ---- Setup ----

  function createGame(opts) {
    opts = opts || {};
    var state = {
      width: W, height: H, top: TOP,
      rng: opts.rng || mulberry32(opts.seed != null ? opts.seed : (Date.now() & 0xffffffff)),
      levels: opts.levels || LEVELS,
      levelIndex: 0,
      score: 0,
      lives: opts.lives != null ? opts.lives : START_LIVES,
      mode: 'serve',               // serve | play | cleared | over | won
      modeTimer: 0,
      bannerTimer: 0,
      time: 0,
      bricks: [], balls: [], capsules: [], lasers: [],
      effects: {},                 // effect name -> seconds left
      net: false,
      portals: null,               // [{x, y}, {x, y}] while the portal power-up runs
      paddle: { x: W / 2, y: PADDLE_Y, h: PADDLE_H, w: 76, baseW: 76, vx: 0, prevX: W / 2, goal: W / 2, holdDir: 0, holdTime: 0 },
      rally: 1,
      combo: 0,
      laserCooldown: 0,
      events: []
    };
    startLevel(state, opts.startLevel || 0);
    return state;
  }

  function buildBricks(def) {
    return parseLevel(def).map(function (c) {
      var b = {
        col: c.col, row: c.row, type: c.type,
        hp: c.hp, maxHp: c.type === 'hidden' ? 2 : c.hp,
        x: BRICK.left + c.col * (BRICK.w + BRICK.gap),
        y: BRICK.top + c.row * (BRICK.h + BRICK.gap),
        w: BRICK.w, h: BRICK.h,
        alive: true,
        visible: c.type !== 'hidden',
        flash: 0
      };
      return b;
    });
  }

  function startLevel(state, index) {
    state.levelIndex = index;
    state.params = levelParams(index);
    state.bricks = buildBricks(state.levels[index]);
    state.capsules = [];
    state.lasers = [];
    state.effects = {};
    state.net = false;
    state.portals = null;
    state.paddle.baseW = state.params.paddleWidth;
    state.paddle.w = state.params.paddleWidth;
    state.paddle.x = W / 2;
    state.paddle.prevX = W / 2;
    state.paddle.vx = 0;
    state.paddle.goal = W / 2;
    state.paddle.holdDir = 0;
    state.paddle.holdTime = 0;
    state.bannerTimer = 2.5;
    resetServe(state);
    emit(state, 'levelStart', { level: index + 1, name: state.levels[index].name });
  }

  function resetServe(state) {
    state.balls = [makeBall(state.paddle.x, PADDLE_Y - BALL_R - 0.5, 0, 0)];
    var ball = state.balls[0];
    ball.stuck = true;
    ball.stickOffset = 0;
    ball.stickTimer = Infinity;   // the serve waits for the player
    state.rally = 1;
    state.combo = 0;
    state.mode = 'serve';
  }

  function makeBall(x, y, vx, vy) {
    return { x: x, y: y, vx: vx, vy: vy, r: BALL_R, stuck: false, stickOffset: 0, stickTimer: 0, lost: false, trail: [], portalCd: 0 };
  }

  function emit(state, type, data) {
    var e = data || {};
    e.type = type;
    state.events.push(e);
  }

  function drainEvents(state) {
    var e = state.events;
    state.events = [];
    return e;
  }

  // ---- Derived values ----

  function targetPaddleWidth(state) {
    var w = state.paddle.baseW;
    if (state.effects.wide) w *= WIDE_GROW;
    if (state.effects.shrink) w *= SHRINK;
    return w;
  }

  /** True in the last few seconds of Wide Paddle, while the paddle blinks to warn it is about to shrink. */
  function paddleBlinking(state) {
    var left = state.effects.wide;
    return typeof left === 'number' && left > 0 && left <= WIDE_WARN;
  }

  /** While the paddle blinks, whether it is in the dim half of a blink right now. */
  function paddleDim(state) {
    return paddleBlinking(state) && Math.floor(state.effects.wide / BLINK_HALF) % 2 === 1;
  }

  function targetBallSpeed(state) {
    var s = state.params.ballSpeed * state.rally;
    if (state.effects.slow) s *= 0.65;
    if (state.effects.fast) s *= 1.3;
    return s;
  }

  function breakableLeft(state) {
    var n = 0;
    for (var i = 0; i < state.bricks.length; i++) {
      var b = state.bricks[i];
      if (b.alive && b.type !== 'steel') n++;
    }
    return n;
  }

  // ---- Update ----

  /**
   * Advance the game by dt seconds.
   * input: { pointerX: number|null, left: bool, right: bool, launch: bool (edge), fire: bool (held) }
   */
  function update(state, dt, input) {
    input = input || {};
    state.time += dt;
    // remember where things were, so the screen can draw smoothly between steps
    state.paddle.prevX = state.paddle.x;
    for (var pi = 0; pi < state.balls.length; pi++) { state.balls[pi].px = state.balls[pi].x; state.balls[pi].py = state.balls[pi].y; }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    if (state.mode === 'cleared') {
      state.modeTimer -= dt;
      if (state.modeTimer <= 0) {
        if (state.levelIndex + 1 >= state.levels.length) {
          state.mode = 'won';
          emit(state, 'won', { score: state.score });
        } else {
          startLevel(state, state.levelIndex + 1);
        }
      }
      return;
    }
    if (state.mode === 'over' || state.mode === 'won') return;

    movePaddle(state, dt, input);
    tickEffects(state, dt);
    for (var bi = 0; bi < state.bricks.length; bi++) {
      if (state.bricks[bi].flash > 0) state.bricks[bi].flash -= dt;
    }

    var launched = false;
    if (input.launch) launched = launchStuckBalls(state);

    if (state.mode === 'serve') {
      followPaddle(state, dt);
      return;
    }

    if (state.laserCooldown > 0) state.laserCooldown -= dt;
    if (state.effects.laser && (input.fire || input.launch) && !launched && state.laserCooldown <= 0) fireLasers(state);

    updateBalls(state, dt);
    updateCapsules(state, dt);
    updateLasers(state, dt);

    state.balls = state.balls.filter(function (b) { return !b.lost; });
    if (state.balls.length === 0) loseLife(state);
    else if (breakableLeft(state) === 0) clearLevel(state);
  }

  function movePaddle(state, dt, input) {
    var p = state.paddle;
    var target = targetPaddleWidth(state);
    p.w += (target - p.w) * Math.min(1, dt * 10);
    var lo = p.w / 2, hi = W - p.w / 2;
    if (typeof input.pointerX === 'number') {
      // used by the test autopilot only; players move the paddle with the arrows
      p.x = p.goal = input.pointerX;
      p.vx = 0;
    } else {
      // arrows: each click moves the paddle one step; holding past HOLD_DELAY keeps it going until let go
      var dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      var nudge = input.nudge || 0;
      input.nudge = 0;
      if (dir !== p.holdDir && p.holdDir !== 0 && p.holdTime >= HOLD_DELAY) p.goal = p.x; // let go after a long hold: stop right here
      if (nudge === 0 && dir !== 0 && dir !== p.holdDir) nudge = dir; // a press that came without a click count
      if (nudge !== 0) {
        var ahead = p.goal - p.x;
        var base = (ahead !== 0 && (ahead > 0) !== (nudge > 0)) ? p.x : p.goal; // turning around starts from here
        p.goal = base + nudge * PADDLE_STEP;
        p.holdTime = 0;
      }
      p.holdDir = dir;
      var reach = PADDLE_SPEED * dt;
      if (dir !== 0) {
        p.holdTime += dt;
        if (p.holdTime >= HOLD_DELAY && (p.goal - p.x) * dir < reach + 1e-6) p.goal += dir * PADDLE_STEP;
      } else {
        p.holdTime = 0;
      }
      p.goal = Math.max(lo, Math.min(hi, p.goal));
      var diff = p.goal - p.x;
      var move = Math.max(-reach, Math.min(reach, diff));
      p.x += move;
      if (Math.abs(p.goal - p.x) < 1e-6) p.x = p.goal;
      p.vx = dt > 0 ? move / dt : 0;
    }
    if (p.x <= lo) { p.x = lo; if (p.vx < 0) p.vx = 0; }
    if (p.x >= hi) { p.x = hi; if (p.vx > 0) p.vx = 0; }
    if (p.goal < lo) p.goal = lo;
    if (p.goal > hi) p.goal = hi;
  }

  function tickEffects(state, dt) {
    var names = Object.keys(state.effects);
    for (var i = 0; i < names.length; i++) {
      var name = names[i];
      var before = state.effects[name];
      state.effects[name] -= dt;
      if (name === 'wide' && before > WIDE_WARN && state.effects.wide <= WIDE_WARN && state.effects.wide > 0) emit(state, 'wideEnding', { x: state.paddle.x });
      if (state.effects[name] <= 0) {
        delete state.effects[name];
        if (name === 'catch') releaseCaught(state);
        if (name === 'portal') state.portals = null;
        emit(state, 'effectEnd', { effect: name });
      }
    }
  }

  function followPaddle(state) {
    for (var i = 0; i < state.balls.length; i++) {
      var b = state.balls[i];
      if (!b.stuck) continue;
      b.x = clamp(state.paddle.x + b.stickOffset, b.r, W - b.r);
      b.y = PADDLE_Y - b.r - 0.5;
    }
  }

  function launchBall(state, b) {
    b.stuck = false;
    var half = state.paddle.w / 2;
    // aim from where it sits on the paddle; a centred serve gets a small random tilt
    var offset = clamp(b.stickOffset / half, -1, 1);
    var angle = b.stickOffset === 0 ? (state.rng() - 0.5) * 0.5 : offset * MAX_BOUNCE;
    var s = targetBallSpeed(state);
    b.vx = s * Math.sin(angle);
    b.vy = -s * Math.cos(angle);
  }

  function launchStuckBalls(state) {
    var any = false;
    for (var i = 0; i < state.balls.length; i++) {
      if (state.balls[i].stuck) { launchBall(state, state.balls[i]); any = true; }
    }
    if (any) {
      if (state.mode === 'serve') state.mode = 'play';
      state.bannerTimer = 0;
      emit(state, 'launch');
    }
    return any;
  }

  function releaseCaught(state) {
    if (state.mode !== 'play') return;
    for (var i = 0; i < state.balls.length; i++) {
      if (state.balls[i].stuck) launchBall(state, state.balls[i]);
    }
  }

  function setSpeed(b, speed) {
    var cur = Math.hypot(b.vx, b.vy);
    if (cur === 0) { b.vx = 0; b.vy = -speed; return; }
    b.vx *= speed / cur;
    b.vy *= speed / cur;
  }

  function keepSteep(b) {
    var s = Math.hypot(b.vx, b.vy);
    if (Math.abs(b.vy) < s * MIN_VERTICAL) {
      var vy = (b.vy < 0 ? -1 : 1) * s * MIN_VERTICAL;
      var vx = (b.vx < 0 ? -1 : 1) * Math.sqrt(s * s - vy * vy);
      b.vx = vx; b.vy = vy;
    }
  }

  function updateBalls(state, dt) {
    var speed = targetBallSpeed(state);
    var radius = state.effects.mega ? MEGA_R : BALL_R;
    for (var i = 0; i < state.balls.length; i++) {
      var b = state.balls[i];
      b.r += (radius - b.r) * Math.min(1, dt * 8);
      if (Math.abs(b.r - radius) < 0.05) b.r = radius;
      if (b.portalCd > 0) b.portalCd -= dt;
      if (b.stuck) {
        b.x = clamp(state.paddle.x + b.stickOffset, b.r, W - b.r);
        b.y = PADDLE_Y - b.r - 0.5;
        b.stickTimer -= dt;
        if (b.stickTimer <= 0) launchBall(state, b);
        continue;
      }
      setSpeed(b, speed);
      var steps = Math.max(1, Math.ceil((speed * dt) / (b.r * 0.5)));
      var sdt = dt / steps;
      for (var s = 0; s < steps && !b.lost && !b.stuck; s++) {
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        collideWalls(state, b);
        if (b.lost) break;
        if (state.portals) usePortals(state, b);
        collidePaddle(state, b);
        collideBricks(state, b);
      }
      b.trail.push(b.x, b.y);
      if (b.trail.length > 16) b.trail.splice(0, 2);
    }
  }

  function collideWalls(state, b) {
    if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); keepSteep(b); emit(state, 'wall'); }
    else if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); keepSteep(b); emit(state, 'wall'); }
    if (b.y - b.r < TOP) { b.y = TOP + b.r; b.vy = Math.abs(b.vy); emit(state, 'wall'); }
    if (state.net && b.vy > 0 && b.y + b.r >= NET_Y) {
      b.y = NET_Y - b.r;
      b.vy = -Math.abs(b.vy);
      keepSteep(b);
      state.net = false;
      emit(state, 'netUsed', { x: b.x });
    }
    if (b.y - b.r > H) b.lost = true;
  }

  function collidePaddle(state, b) {
    var p = state.paddle;
    var left = p.x - p.w / 2, right = p.x + p.w / 2;
    if (b.vy <= 0) return;
    if (b.y + b.r < PADDLE_Y || b.y > PADDLE_Y + PADDLE_H) return;
    if (b.x < left - b.r || b.x > right + b.r) return;

    var offset = clamp((b.x - p.x) / (p.w / 2), -1, 1);
    var angle = offset * MAX_BOUNCE;
    var s = Math.hypot(b.vx, b.vy);
    b.vx = s * Math.sin(angle);
    b.vy = -s * Math.cos(angle);
    b.y = PADDLE_Y - b.r;
    state.rally = Math.min(1.25, state.rally + 0.01);
    state.combo = 0;
    emit(state, 'paddle', { x: b.x });

    if (state.effects.catch) {
      b.stuck = true;
      b.stickOffset = clamp(b.x - p.x, -p.w / 2, p.w / 2);
      b.stickTimer = CATCH_HOLD;
      b.y = PADDLE_Y - b.r - 0.5;
    }
  }

  function circleRect(b, r) {
    var cx = clamp(b.x, r.x, r.x + r.w);
    var cy = clamp(b.y, r.y, r.y + r.h);
    var dx = b.x - cx, dy = b.y - cy;
    var d2 = dx * dx + dy * dy;
    if (d2 >= b.r * b.r) return null;
    var d = Math.sqrt(d2);
    var nx, ny, depth;
    if (d === 0) {
      // centre is inside the rectangle: push out the way it came
      var sp = Math.hypot(b.vx, b.vy) || 1;
      nx = -b.vx / sp; ny = -b.vy / sp; depth = b.r;
    } else {
      nx = dx / d; ny = dy / d; depth = b.r - d;
    }
    return { nx: nx, ny: ny, depth: depth };
  }

  function usePortals(state, b) {
    if (b.portalCd > 0) return;
    for (var i = 0; i < 2; i++) {
      var p = state.portals[i];
      if (Math.hypot(b.x - p.x, b.y - p.y) > PORTAL_R) continue;
      var out = state.portals[1 - i];
      var sp = Math.hypot(b.vx, b.vy) || 1;
      var gap = PORTAL_R + b.r + 1;
      b.x = out.x + (b.vx / sp) * gap;
      b.y = out.y + (b.vy / sp) * gap;
      b.portalCd = PORTAL_COOLDOWN;
      b.trail = [];
      emit(state, 'portal', { fromX: p.x, fromY: p.y, x: out.x, y: out.y });
      return;
    }
  }

  /** Open two linked portals in the open space between the bricks and the paddle, one on each side. */
  function openPortals(state) {
    var lowest = BRICK.top;
    for (var i = 0; i < state.bricks.length; i++) {
      var b = state.bricks[i];
      if (b.alive) lowest = Math.max(lowest, b.y + b.h);
    }
    var minY = Math.min(lowest + 40, 440), maxY = 450;
    var y1 = minY + state.rng() * (maxY - minY);
    var y2 = minY + state.rng() * (maxY - minY);
    var x1 = 110 + state.rng() * 200;
    var x2 = W - 110 - state.rng() * 200;
    state.portals = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  }

  function collideBricks(state, b) {
    var fire = !!state.effects.fire;
    // a ghost ball rises through everything and only collides on the way down
    if (state.effects.ghost && b.vy < 0) return;
    var power = state.effects.mega ? 2 : 1;
    var best = null, bestHit = null;
    for (var i = 0; i < state.bricks.length; i++) {
      var brick = state.bricks[i];
      if (!brick.alive) continue;
      // quick reject
      if (b.x + b.r < brick.x || b.x - b.r > brick.x + brick.w || b.y + b.r < brick.y || b.y - b.r > brick.y + brick.h) continue;
      var hit = circleRect(b, brick);
      if (!hit) continue;
      if (b.vx * hit.nx + b.vy * hit.ny >= 0) continue; // already moving away
      if (fire && brick.type !== 'steel') {
        damageBrick(state, brick, brick.hp, 'fire');
        continue;
      }
      if (!best || hit.depth > bestHit.depth) { best = brick; bestHit = hit; }
    }
    if (!best) return;
    var dot = b.vx * bestHit.nx + b.vy * bestHit.ny;
    b.vx -= 2 * dot * bestHit.nx;
    b.vy -= 2 * dot * bestHit.ny;
    b.x += bestHit.nx * bestHit.depth;
    b.y += bestHit.ny * bestHit.depth;
    keepSteep(b);
    damageBrick(state, best, power, 'ball');
  }

  function damageBrick(state, brick, amount, source) {
    if (!brick.alive) return;
    brick.flash = 0.12;
    if (brick.type === 'steel') {
      emit(state, 'steel', { x: brick.x + brick.w / 2, y: brick.y + brick.h / 2 });
      return;
    }
    if (brick.type === 'hidden' && !brick.visible) {
      brick.visible = true;
      brick.hp -= 1;
      state.score += 10;
      emit(state, 'reveal', { x: brick.x + brick.w / 2, y: brick.y + brick.h / 2 });
      if (source === 'fire' || source === 'blast') amount = brick.hp;
      else if (amount > 1) amount -= 1;
      else return;
    }
    brick.hp -= amount;
    state.score += 10;
    if (brick.hp > 0) {
      emit(state, 'hit', { x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, color: brickColor(brick), hp: brick.hp });
      return;
    }
    destroyBrick(state, brick);
  }

  function destroyBrick(state, brick) {
    var color = brickColor(Object.assign({}, brick, { hp: brick.maxHp }));
    brick.alive = false;
    state.combo++;
    var mult = Math.min(3, 1 + (state.combo - 1) * 0.1);
    state.score += Math.round(25 * brick.maxHp * mult);
    var cx = brick.x + brick.w / 2, cy = brick.y + brick.h / 2;
    emit(state, 'break', { x: cx, y: cy, color: color, combo: state.combo });
    maybeDropCapsule(state, cx, cy);
    if (brick.type === 'bomb') explode(state, brick);
  }

  function explode(state, bomb) {
    emit(state, 'explode', { x: bomb.x + bomb.w / 2, y: bomb.y + bomb.h / 2 });
    for (var i = 0; i < state.bricks.length; i++) {
      var n = state.bricks[i];
      if (!n.alive || n.type === 'steel') continue;
      if (Math.abs(n.col - bomb.col) <= 1 && Math.abs(n.row - bomb.row) <= 1) {
        damageBrick(state, n, n.hp, 'blast');
      }
    }
  }

  function maybeDropCapsule(state, x, y) {
    if (state.capsules.length >= MAX_CAPSULES) return;
    if (state.rng() >= state.params.dropChance) return;
    var type = pickPowerup(state.rng, state.params.badLuck);
    state.capsules.push({ x: x, y: y, w: 40, h: 16, type: type, spin: 0 });
  }

  function updateCapsules(state, dt) {
    var p = state.paddle;
    var keep = [];
    for (var i = 0; i < state.capsules.length; i++) {
      var c = state.capsules[i];
      c.y += CAPSULE_SPEED * dt;
      c.spin += dt;
      var caught = c.y + c.h / 2 >= PADDLE_Y && c.y - c.h / 2 <= PADDLE_Y + PADDLE_H &&
                   c.x + c.w / 2 >= p.x - p.w / 2 && c.x - c.w / 2 <= p.x + p.w / 2;
      if (caught) applyPowerup(state, c.type);
      else if (c.y - c.h / 2 < H) keep.push(c);
    }
    state.capsules = keep;
  }

  function applyPowerup(state, type) {
    var def = POWERUPS[type];
    state.score += 100;
    switch (type) {
      case 'wide': delete state.effects.shrink; state.effects.wide = def.duration; break;
      case 'shrink': delete state.effects.wide; state.effects.shrink = def.duration; break;
      case 'slow': delete state.effects.fast; state.effects.slow = def.duration; break;
      case 'fast': delete state.effects.slow; state.effects.fast = def.duration; break;
      case 'laser': case 'catch': case 'fire': case 'ghost': case 'mega': state.effects[type] = def.duration; break;
      case 'portal': state.effects.portal = def.duration; openPortals(state); break;
      case 'net': state.net = true; break;
      case 'life': state.lives = Math.min(MAX_LIVES, state.lives + 1); break;
      case 'multi': splitBalls(state); break;
    }
    emit(state, 'powerup', { kind: type, name: def.name, good: def.good, x: state.paddle.x });
  }

  function splitBalls(state) {
    var originals = state.balls.slice();
    for (var i = 0; i < originals.length; i++) {
      if (originals[i].stuck) launchBall(state, originals[i]);
    }
    for (i = 0; i < originals.length && state.balls.length < MAX_BALLS; i++) {
      var o = originals[i];
      for (var k = -1; k <= 1 && state.balls.length < MAX_BALLS; k += 2) {
        var a = 0.45 * k;
        var cos = Math.cos(a), sin = Math.sin(a);
        var nb = makeBall(o.x, o.y, o.vx * cos - o.vy * sin, o.vx * sin + o.vy * cos);
        nb.r = o.r;
        keepSteep(nb);
        state.balls.push(nb);
      }
    }
  }

  function fireLasers(state) {
    var p = state.paddle;
    state.lasers.push({ x: p.x - p.w / 2 + 8, y: PADDLE_Y - 4 });
    state.lasers.push({ x: p.x + p.w / 2 - 8, y: PADDLE_Y - 4 });
    state.laserCooldown = LASER_COOLDOWN;
    emit(state, 'laser');
  }

  function updateLasers(state, dt) {
    var keep = [];
    for (var i = 0; i < state.lasers.length; i++) {
      var l = state.lasers[i];
      l.y -= LASER_SPEED * dt;
      var hitBrick = null;
      for (var j = 0; j < state.bricks.length; j++) {
        var b = state.bricks[j];
        if (!b.alive) continue;
        if (l.x >= b.x && l.x <= b.x + b.w && l.y <= b.y + b.h && l.y + 12 >= b.y) {
          if (!hitBrick || b.y > hitBrick.y) hitBrick = b; // lowest brick is hit first
        }
      }
      if (hitBrick) damageBrick(state, hitBrick, 1, 'laser');
      else if (l.y > TOP) keep.push(l);
    }
    state.lasers = keep;
  }

  function loseLife(state) {
    state.lives -= 1;
    state.capsules = [];
    state.lasers = [];
    state.effects = {};
    state.net = false;
    state.portals = null;
    if (state.lives <= 0) {
      state.lives = 0;
      state.mode = 'over';
      emit(state, 'gameOver', { score: state.score });
    } else {
      emit(state, 'lifeLost', { lives: state.lives });
      resetServe(state);
    }
  }

  function clearLevel(state) {
    var bonus = 500 + 100 * state.levelIndex;
    state.score += bonus;
    state.mode = 'cleared';
    state.modeTimer = 2.2;
    state.capsules = [];
    state.lasers = [];
    emit(state, 'levelClear', { level: state.levelIndex + 1, bonus: bonus });
  }

  return {
    MEGA_R: MEGA_R, PORTAL_R: PORTAL_R,
    W: W, H: H, TOP: TOP, BRICK: BRICK, PADDLE_Y: PADDLE_Y, PADDLE_H: PADDLE_H, BALL_R: BALL_R, NET_Y: NET_Y, MAX_BALLS: MAX_BALLS,
    mulberry32: mulberry32,
    createGame: createGame,
    startLevel: startLevel,
    update: update,
    drainEvents: drainEvents,
    applyPowerup: applyPowerup,
    damageBrick: damageBrick,
    breakableLeft: breakableLeft,
    targetBallSpeed: targetBallSpeed,
    targetPaddleWidth: targetPaddleWidth, paddleBlinking: paddleBlinking, paddleDim: paddleDim,
    PADDLE_SPEED: PADDLE_SPEED, PADDLE_STEP: PADDLE_STEP, HOLD_DELAY: HOLD_DELAY, WIDE_GROW: WIDE_GROW, SHRINK: SHRINK, WIDE_WARN: WIDE_WARN,
    brickColor: brickColor,
    makeBall: makeBall
  };
});
