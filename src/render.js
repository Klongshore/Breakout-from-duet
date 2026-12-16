/* Shatterline drawing: everything on one canvas, plus particles and screen shake driven by engine events. */
(function (root) {
  'use strict';
  var S = root.Shatterline;

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.floaters = [];   // floating text (power-up names, bonus)
    this.shake = 0;
    this.stars = [];
    for (var i = 0; i < 70; i++) {
      this.stars.push({ x: Math.random() * S.W, y: Math.random() * S.H, r: Math.random() * 1.4 + 0.2, tw: Math.random() * 6 });
    }
    this.resize();
  }

  Renderer.prototype.resize = function () {
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    this.canvas.width = S.W * dpr;
    this.canvas.height = S.H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  Renderer.prototype.handle = function (e) {
    switch (e.type) {
      case 'break': this.burst(e.x, e.y, e.color, 14, 220); break;
      case 'hit': this.burst(e.x, e.y, e.color, 5, 120); break;
      case 'steel': this.burst(e.x, e.y, '#dfe7ef', 4, 90); break;
      case 'reveal': this.burst(e.x, e.y, '#c77dff', 8, 140); break;
      case 'explode': this.burst(e.x, e.y, '#ffb703', 36, 380); this.burst(e.x, e.y, '#ef233c', 20, 260); this.shake = Math.max(this.shake, 9); break;
      case 'lifeLost': this.shake = Math.max(this.shake, 12); break;
      case 'portal': this.burst(e.fromX, e.fromY, '#4cc9f0', 10, 160); this.burst(e.x, e.y, '#ff8c42', 10, 160); break;
      case 'netUsed': this.burst(e.x, S.NET_Y, '#90e0ef', 16, 200); break;
      case 'wideEnding': this.floaters.push({ text: 'Wide paddle ending', x: e.x, y: S.PADDLE_Y - 24, t: 1.4, color: '#3ddc97' }); break;
      case 'powerup': this.floaters.push({ text: e.name, x: e.x, y: S.PADDLE_Y - 24, t: 1.4, color: e.good ? '#ffffff' : '#ff6b6b' }); break;
      case 'levelClear': this.floaters.push({ text: '+' + e.bonus + ' clear bonus', x: S.W / 2, y: 360, t: 2, color: '#f9c74f' }); break;
    }
  };

  Renderer.prototype.burst = function (x, y, color, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.5, max: 1, color: color, size: 2 + Math.random() * 3 });
    }
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
  };

  Renderer.prototype.step = function (dt) {
    var keep = [];
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      p.life -= dt; if (p.life <= 0) continue;
      p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      keep.push(p);
    }
    this.particles = keep;
    this.floaters = this.floaters.filter(function (f) { f.t -= dt; f.y -= 30 * dt; return f.t > 0; });
    this.shake = Math.max(0, this.shake - dt * 40);
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  /** How far between the last two game steps to draw moving things (0 to 1), for smooth motion on any screen. */
  function lerp(from, to, a) {
    if (typeof from !== 'number' || Math.abs(to - from) > 60) return to; // a jump (new serve, portal): no blending
    return from + (to - from) * a;
  }

  Renderer.prototype.draw = function (state, ui, alpha) {
    var ctx = this.ctx;
    this.alpha = typeof alpha === 'number' ? alpha : 1;
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    this.drawBackground(ctx, state);
    if (state) {
      this.drawBricks(ctx, state);
      this.drawNet(ctx, state);
      this.drawPortals(ctx, state);
      this.drawCapsules(ctx, state);
      this.drawLasers(ctx, state);
      this.drawPaddle(ctx, state);
      this.drawBalls(ctx, state);
    }
    this.drawParticles(ctx);
    ctx.restore();
    if (state) this.drawHud(ctx, state, ui);
    if (state) this.drawBanner(ctx, state, ui);
  };

  Renderer.prototype.drawBackground = function (ctx, state) {
    var g = ctx.createLinearGradient(0, 0, 0, S.H);
    var hue = state ? (state.levelIndex * 23) % 360 : 250;
    g.addColorStop(0, 'hsl(' + hue + ',45%,9%)');
    g.addColorStop(1, 'hsl(' + ((hue + 40) % 360) + ',55%,4%)');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, S.W + 40, S.H + 40);
    var t = performance.now() / 1000;
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.3 + s.tw);
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // faint perspective grid near the floor
    ctx.strokeStyle = 'rgba(120,160,255,0.07)';
    ctx.lineWidth = 1;
    for (var y = 420; y < S.H; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S.W, y); ctx.stroke(); }
    for (var x = -400; x <= S.W + 400; x += 60) { ctx.beginPath(); ctx.moveTo(S.W / 2 + (x - S.W / 2) * 0.4, 420); ctx.lineTo(x, S.H); ctx.stroke(); }
  };

  Renderer.prototype.drawBricks = function (ctx, state) {
    for (var i = 0; i < state.bricks.length; i++) {
      var b = state.bricks[i];
      if (!b.alive) continue;
      if (!b.visible) {
        // hidden bricks: a barely-there shimmer
        ctx.strokeStyle = 'rgba(199,125,255,' + (0.05 + 0.04 * Math.sin(state.time * 3 + i)) + ')';
        roundRect(ctx, b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 4); ctx.stroke();
        continue;
      }
      var color = S.brickColor(b);
      var g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      if (b.type === 'steel') {
        g.addColorStop(0, '#e3e9ef'); g.addColorStop(0.45, '#8d99ae'); g.addColorStop(1, '#4a5563');
      } else {
        g.addColorStop(0, shade(color, 60)); g.addColorStop(0.5, color); g.addColorStop(1, shade(color, -70));
      }
      ctx.shadowColor = b.type === 'steel' ? 'transparent' : color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = g;
      roundRect(ctx, b.x, b.y, b.w, b.h, 4); ctx.fill();
      ctx.shadowBlur = 0;
      if (b.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (b.flash / 0.12) * 0.7 + ')'; roundRect(ctx, b.x, b.y, b.w, b.h, 4); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(b.x + 4, b.y + 3, b.w - 8, 2);
      // markings
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (b.type === 'steel') {
        ctx.fillStyle = 'rgba(40,50,60,0.6)';
        ctx.fillRect(b.x + 6, b.y + b.h / 2 - 1, b.w - 12, 2);
        ctx.beginPath(); ctx.arc(b.x + 6, b.y + 6, 1.6, 0, 7); ctx.arc(b.x + b.w - 6, b.y + 6, 1.6, 0, 7); ctx.fill();
      } else if (b.type === 'bomb') {
        ctx.fillStyle = '#1b1b1b';
        ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2 + 1, 6, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(b.x + b.w / 2 + 3, b.y + b.h / 2 - 4); ctx.lineTo(b.x + b.w / 2 + 7, b.y + 3); ctx.stroke();
      } else if (b.maxHp > 1 && b.type === 'normal') {
        ctx.fillText(String(b.hp), b.x + b.w / 2, b.y + b.h / 2 + 1);
      } else if (b.type === 'hidden') {
        ctx.fillText('?', b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
    }
  };

  Renderer.prototype.drawNet = function (ctx, state) {
    if (!state.net) return;
    var a = 0.6 + 0.3 * Math.sin(state.time * 6);
    ctx.strokeStyle = 'rgba(144,224,239,' + a + ')';
    ctx.shadowColor = '#90e0ef'; ctx.shadowBlur = 12; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, S.NET_Y); ctx.lineTo(S.W, S.NET_Y); ctx.stroke();
    ctx.shadowBlur = 0; ctx.lineWidth = 1;
  };

  Renderer.prototype.drawPortals = function (ctx, state) {
    if (!state.portals) return;
    var colors = ['#4cc9f0', '#ff8c42'];
    var left = state.effects.portal || 0;
    var fade = left < 2 ? 0.4 + 0.6 * Math.abs(Math.sin(state.time * 10)) : 1;
    for (var i = 0; i < 2; i++) {
      var p = state.portals[i];
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      var g = ctx.createRadialGradient(0, 0, 2, 0, 0, S.PORTAL_R);
      g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(0.7, 'rgba(10,10,30,0.6)'); g.addColorStop(1, colors[i]);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, S.PORTAL_R, 0, 7); ctx.fill();
      ctx.shadowColor = colors[i]; ctx.shadowBlur = 16;
      ctx.strokeStyle = colors[i]; ctx.lineWidth = 3;
      for (var k = 0; k < 3; k++) {
        var a = state.time * (i ? -3 : 3) + k * 2.094;
        ctx.beginPath(); ctx.arc(0, 0, S.PORTAL_R + 1, a, a + 1.3); ctx.stroke();
      }
      ctx.restore();
    }
  };

  Renderer.prototype.drawCapsules = function (ctx, state) {
    for (var i = 0; i < state.capsules.length; i++) {
      var c = state.capsules[i];
      var def = S.POWERUPS[c.type];
      var x = c.x - c.w / 2, y = c.y - c.h / 2;
      ctx.shadowColor = def.color; ctx.shadowBlur = 14;
      var g = ctx.createLinearGradient(0, y, 0, y + c.h);
      g.addColorStop(0, shade(def.color, 70)); g.addColorStop(0.5, def.color); g.addColorStop(1, shade(def.color, -80));
      ctx.fillStyle = g;
      roundRect(ctx, x, y, c.w, c.h, c.h / 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (!def.good) { ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 2; roundRect(ctx, x + 1, y + 1, c.w - 2, c.h - 2, c.h / 2); ctx.stroke(); ctx.lineWidth = 1; }
      ctx.fillStyle = def.good ? '#10131a' : '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(def.label, c.x, c.y + 1);
    }
  };

  Renderer.prototype.drawLasers = function (ctx, state) {
    ctx.fillStyle = '#ff5d8f'; ctx.shadowColor = '#ff5d8f'; ctx.shadowBlur = 10;
    for (var i = 0; i < state.lasers.length; i++) { var l = state.lasers[i]; ctx.fillRect(l.x - 2, l.y, 4, 12); }
    ctx.shadowBlur = 0;
  };

  Renderer.prototype.drawPaddle = function (ctx, state) {
    var p = state.paddle, x = lerp(p.prevX, p.x, this.alpha) - p.w / 2, y = p.y;
    var glow = state.effects.catch ? '#f9c74f' : state.effects.laser ? '#ff5d8f' : state.effects.shrink ? '#8d99ae' : state.effects.wide ? '#3ddc97' : '#4cc9f0';
    var dim = S.paddleDim(state);   // Wide Paddle about to end: blink
    ctx.save();
    if (dim) ctx.globalAlpha = 0.3;
    ctx.shadowColor = glow; ctx.shadowBlur = dim ? 0 : 16;
    var g = ctx.createLinearGradient(0, y, 0, y + p.h);
    g.addColorStop(0, '#f1f5ff'); g.addColorStop(0.5, '#9fb7d9'); g.addColorStop(1, '#3a4a66');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, p.w, p.h, p.h / 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = glow;
    roundRect(ctx, x + 2, y + 2, 12, p.h - 4, 4); ctx.fill();
    roundRect(ctx, x + p.w - 14, y + 2, 12, p.h - 4, 4); ctx.fill();
    if (state.effects.laser) {
      ctx.fillStyle = '#ff5d8f';
      ctx.fillRect(x + 5, y - 6, 6, 7); ctx.fillRect(x + p.w - 11, y - 6, 6, 7);
    }
    ctx.restore();
  };

  Renderer.prototype.drawBalls = function (ctx, state) {
    var fire = !!state.effects.fire, ghost = !!state.effects.ghost;
    var core = fire ? '#ffd166' : state.effects.mega ? '#fff3c4' : '#ffffff', halo = fire ? '#ff6b00' : state.effects.mega ? '#ffd166' : '#9be7ff';
    for (var i = 0; i < state.balls.length; i++) {
      var b = state.balls[i];
      var bx = lerp(b.px, b.x, this.alpha), by = lerp(b.py, b.y, this.alpha);
      // trail
      for (var t = 0; t < b.trail.length; t += 2) {
        var a = (t / b.trail.length) * (fire ? 0.6 : 0.3);
        ctx.fillStyle = fire ? 'rgba(255,120,0,' + a + ')' : 'rgba(155,231,255,' + a + ')';
        ctx.beginPath(); ctx.arc(b.trail[t], b.trail[t + 1], b.r * (0.4 + t / b.trail.length * 0.6), 0, 7); ctx.fill();
      }
      ctx.shadowColor = halo; ctx.shadowBlur = fire ? 22 : 14;
      ctx.fillStyle = core;
      // a ghost ball fades while it rises through bricks
      if (ghost) ctx.globalAlpha = b.vy < 0 ? 0.35 : 0.85;
      ctx.beginPath(); ctx.arc(bx, by, b.r, 0, 7); ctx.fill();
      if (ghost) {
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        ctx.strokeStyle = '#e0e1ff'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(bx, by, b.r + 3, 0, 7); ctx.stroke();
        ctx.setLineDash([]); ctx.lineWidth = 1;
      }
      ctx.shadowBlur = 0;
    }
    if (state.mode === 'serve' || state.balls.some(function (b) { return b.stuck; })) {
      // aim guide for a ball waiting on the paddle
      var sb = state.balls.filter(function (b) { return b.stuck; })[0];
      if (sb) {
        var off = Math.max(-1, Math.min(1, sb.stickOffset / (state.paddle.w / 2)));
        var ang = off * Math.PI / 3;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([4, 6]);
        var sx = lerp(sb.px, sb.x, this.alpha), sy = lerp(sb.py, sb.y, this.alpha);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.sin(ang) * 70, sy - Math.cos(ang) * 70); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  };

  Renderer.prototype.drawParticles = function (ctx) {
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var j = 0; j < this.floaters.length; j++) {
      var f = this.floaters[j];
      ctx.globalAlpha = Math.min(1, f.t);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  };

  Renderer.prototype.drawHud = function (ctx, state, ui) {
    ctx.fillStyle = 'rgba(5,8,20,0.75)';
    ctx.fillRect(0, 0, S.W, S.TOP);
    ctx.strokeStyle = 'rgba(120,160,255,0.35)';
    ctx.beginPath(); ctx.moveTo(0, S.TOP + 0.5); ctx.lineTo(S.W, S.TOP + 0.5); ctx.stroke();
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = '#e6edff';
    ctx.fillText('SCORE ' + state.score, 14, 22);
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText('BEST ' + Math.max(ui.best || 0, state.score), 150, 22);
    ctx.textAlign = 'center'; ctx.fillStyle = '#e6edff';
    ctx.fillText('LEVEL ' + (state.levelIndex + 1) + ' / ' + state.levels.length, 400, 22);
    // lives as small paddles
    ctx.fillStyle = '#4cc9f0';
    if (state.lives <= 5) {
      for (var i = 0; i < state.lives; i++) { roundRect(ctx, S.W - 32 - i * 24, 17, 18, 8, 4); ctx.fill(); }
    } else {
      roundRect(ctx, S.W - 72, 17, 18, 8, 4); ctx.fill();
      ctx.fillStyle = '#e6edff'; ctx.textAlign = 'left';
      ctx.fillText('\u00d7 ' + state.lives, S.W - 48, 22);
    }
    // active effects
    var keys = Object.keys(state.effects);
    if (state.net) keys.push('net');
    // active power-ups: a row of small timers just under the HUD strip
    var x = 10;
    for (var k = 0; k < keys.length; k++) {
      var def = S.POWERUPS[keys[k]];
      var left = keys[k] === 'net' ? 1 : Math.max(0, state.effects[keys[k]] / def.duration);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(ctx, x, S.TOP + 4, 22, 18, 5); ctx.fill();
      ctx.fillStyle = def.color;
      ctx.fillRect(x, S.TOP + 4 + 18 * (1 - left), 22, 18 * left);
      ctx.fillStyle = '#10131a'; ctx.textAlign = 'center'; ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(def.label, x + 11, S.TOP + 14);
      x += 26;
    }
    if (ui.muted) { ctx.fillStyle = '#9fb3d9'; ctx.textAlign = 'left'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText('muted', 280, 22); }
  };

  Renderer.prototype.drawBanner = function (ctx, state, ui) {
    var lines = null;
    if (state.mode === 'serve' && !ui.overlay) {
      lines = [{ t: 'Level ' + (state.levelIndex + 1) + ': ' + state.levels[state.levelIndex].name, s: 30 },
               { t: ui.touch ? 'Tap Launch to serve' : 'Press Launch or Space to serve', s: 16 }];
    } else if (state.mode === 'cleared') {
      lines = [{ t: 'Level ' + (state.levelIndex + 1) + ' cleared!', s: 34 }];
    }
    if (!lines) return;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var y = 440;
    for (var i = 0; i < lines.length; i++) {
      ctx.font = 'bold ' + lines[i].s + 'px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(lines[i].t, S.W / 2 + 2, y + 2);
      ctx.fillStyle = i === 0 ? '#ffffff' : '#b8c7e6'; ctx.fillText(lines[i].t, S.W / 2, y);
      y += lines[i].s + 14;
    }
  };

  root.ShatterlineRenderer = Renderer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
