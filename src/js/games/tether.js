/* 系绳 — 一个手指，两个球，一根不能断的绳 */
(function () {
  'use strict';
  var Q = window.Q;

  Q.add({
    id: 'tether',
    name: '系绳',
    tag: '手感',
    accent: '#ff9d5c',
    desc: '你只能拖一个球，另一个被绳子甩着走',
    icon: function (c, w, h) {
      var i;
      c.strokeStyle = 'rgba(255,157,92,.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(w * 0.32, h * 0.62);
      c.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.68, h * 0.44);
      c.stroke();
      c.fillStyle = '#eaf6ff';
      c.beginPath(); c.arc(w * 0.32, h * 0.62, 9, 0, 6.2832); c.fill();
      c.fillStyle = '#ff9d5c';
      c.beginPath(); c.arc(w * 0.68, h * 0.44, 9, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(255,157,92,.35)';
      c.lineWidth = 1.5;
      c.beginPath(); c.arc(w * 0.2, h * 0.34, 14, 0, 6.2832); c.stroke();
      c.beginPath(); c.arc(w * 0.78, h * 0.66, 14, 0, 6.2832); c.stroke();
    },

    create: function (host) {
      var ctx = host.ctx, W = host.W, H = host.H;

      var ROOM = { x: 46, y: 210, w: W - 92, h: 630 };
      var L = [];

      function lvl(a, b, ga, gb, rope, pillars, spikes) {
        L.push({ a: a, b: b, ga: ga, gb: gb, rope: rope, pillars: pillars || [], spikes: spikes || [] });
      }

      lvl({ x: 180, y: 700 }, { x: 330, y: 700 }, { x: 150, y: 330 }, { x: 400, y: 330 }, 210,
        [], [{ x: 270, y: 500, r: 34 }]);

      lvl({ x: 150, y: 740 }, { x: 380, y: 740 }, { x: 400, y: 320 }, { x: 140, y: 320 }, 200,
        [{ x: 270, y: 520, r: 40 }], []);

      lvl({ x: 110, y: 760 }, { x: 430, y: 760 }, { x: 430, y: 300 }, { x: 110, y: 300 }, 230,
        [{ x: 200, y: 520, r: 34 }, { x: 340, y: 520, r: 34 }], [{ x: 270, y: 620, r: 26 }]);

      lvl({ x: 270, y: 780 }, { x: 270, y: 640 }, { x: 120, y: 300 }, { x: 420, y: 300 }, 260,
        [{ x: 270, y: 520, r: 36 }], [{ x: 150, y: 600, r: 22 }, { x: 390, y: 600, r: 22 }]);

      lvl({ x: 120, y: 780 }, { x: 420, y: 780 }, { x: 420, y: 280 }, { x: 120, y: 280 }, 240,
        [{ x: 270, y: 450, r: 44 }], [{ x: 200, y: 640, r: 20 }, { x: 340, y: 640, r: 20 }, { x: 270, y: 700, r: 20 }]);

      var li = 0, a, b, ga, gb, rope, pillars, spikes, hold, phase, fade, score, t;

      function load(i) {
        li = i;
        var d = L[i];
        a = { x: d.a.x, y: d.a.y };
        b = { x: d.b.x, y: d.b.y, vx: 0, vy: 0 };
        ga = { x: d.ga.x, y: d.ga.y, r: 34 };
        gb = { x: d.gb.x, y: d.gb.y, r: 34 };
        rope = d.rope;
        pillars = d.pillars;
        spikes = d.spikes;
        hold = 0;
        phase = 'play';
        fade = 0;
        t = 0;
      }

      function reset() { score = 0; load(0); }
      reset();

      function inside(x, y, r) {
        return x > ROOM.x + r && x < ROOM.x + ROOM.w - r &&
          y > ROOM.y + r && y < ROOM.y + ROOM.h - r;
      }

      function pushOut(o, px, py, rr, solid) {
        var dx = o.x - px, dy = o.y - py;
        var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        if (d < rr) {
          var nx = dx / d, ny = dy / d;
          o.x = px + nx * rr;
          o.y = py + ny * rr;
          if (solid) {
            var vn = o.vx * nx + o.vy * ny;
            if (vn < 0) { o.vx -= nx * vn; o.vy -= ny * vn; }
          }
          return true;
        }
        return false;
      }

      function die() {
        if (phase !== 'play') return;
        phase = 'dead';
        fade = 0;
        host.audio.blip(120, 0.35, 'sawtooth', 0.07);
      }

      function update(dt) {
        t += dt;

        if (phase === 'play') {
          /* A 跟手指 */
          var tx = host.pointer.x, ty = host.pointer.y;
          if (!host.pointer.down) { tx = a.x; ty = a.y; }
          var k = Math.min(1, dt * 15);
          var pax = a.x, pay = a.y;
          a.x += (tx - a.x) * k;
          a.y += (ty - a.y) * k;

          var i;
          for (i = 0; i < pillars.length; i++) {
            pushOut(a, pillars[i].x, pillars[i].y, pillars[i].r + 15, false);
          }
          a.x = Q.clamp(a.x, ROOM.x + 15, ROOM.x + ROOM.w - 15);
          a.y = Q.clamp(a.y, ROOM.y + 15, ROOM.y + ROOM.h - 15);

          /* B 带惯性 */
          var pbx = b.x, pby = b.y;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= 0.965;
          b.vy *= 0.965;

          var dx = b.x - a.x, dy = b.y - a.y;
          var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
          if (d > rope) {
            var nx = dx / d, ny = dy / d;
            var over = d - rope;
            b.x -= nx * over;
            b.y -= ny * over;
            var vn = b.vx * nx + b.vy * ny;
            if (vn > 0) { b.vx -= nx * vn; b.vy -= ny * vn; }
          }

          for (i = 0; i < pillars.length; i++) {
            pushOut(b, pillars[i].x, pillars[i].y, pillars[i].r + 13, true);
          }
          b.x = Q.clamp(b.x, ROOM.x + 13, ROOM.x + ROOM.w - 13);
          b.y = Q.clamp(b.y, ROOM.y + 13, ROOM.y + ROOM.h - 13);

          /* 位移转成速度，制造甩动 */
          b.vx += (b.x - pbx) * 6;
          b.vy += (b.y - pby) * 6;
          b.vx = Q.clamp(b.vx, -1400, 1400);
          b.vy = Q.clamp(b.vy, -1400, 1400);

          /* 刺 */
          for (i = 0; i < spikes.length; i++) {
            var s = spikes[i];
            if (Q.dist(a.x, a.y, s.x, s.y) < s.r + 14 ||
              Q.dist(b.x, b.y, s.x, s.y) < s.r + 12) { die(); return; }
          }

          /* 双门同时进 */
          var ain = Q.dist(a.x, a.y, ga.x, ga.y) < ga.r - 6;
          var bin = Q.dist(b.x, b.y, gb.x, gb.y) < gb.r - 6;
          if (ain && bin) {
            hold += dt;
            if (hold > 0.55) {
              phase = 'win';
              fade = 0;
              score++;
              host.audio.blip(700, 0.1, 'triangle');
              setTimeout(function () { host.audio.blip(950, 0.14, 'triangle'); }, 120);
            }
          } else {
            hold = Math.max(0, hold - dt * 2);
          }
        } else {
          fade += dt;
          if (fade > 0.9) {
            if (phase === 'dead') load(li);
            else if (li < L.length - 1) load(li + 1);
            else host.gameOver(score, '五关全通');
          }
        }
      }

      function drawSpike(c, s) {
        c.fillStyle = 'rgba(255,92,138,.16)';
        c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.2832); c.fill();
        c.strokeStyle = '#ff5c8a';
        c.lineWidth = 2;
        var i;
        for (i = 0; i < 10; i++) {
          var ang = i / 10 * 6.2832 + s.x * 0.01;
          c.beginPath();
          c.moveTo(s.x + Math.cos(ang) * s.r, s.y + Math.sin(ang) * s.r);
          c.lineTo(s.x + Math.cos(ang + 0.22) * (s.r + 9), s.y + Math.sin(ang + 0.22) * (s.r + 9));
          c.stroke();
        }
        c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.2832); c.stroke();
      }

      function render(c) {
        var i;

        /* 房间 */
        Q.panel(c, ROOM.x - 10, ROOM.y - 10, ROOM.w + 20, ROOM.h + 20, 18,
          'rgba(10,16,26,.9)', 'rgba(255,255,255,.06)');

        /* 门 */
        var pa = 0.45 + Math.sin(performance.now() / 420) * 0.2;
        c.strokeStyle = 'rgba(62,242,200,' + pa + ')';
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(ga.x, ga.y, ga.r, 0, 6.2832); c.stroke();
        c.fillStyle = 'rgba(62,242,200,.07)';
        c.fill();

        c.strokeStyle = 'rgba(255,157,92,' + pa + ')';
        c.beginPath(); c.arc(gb.x, gb.y, gb.r, 0, 6.2832); c.stroke();
        c.fillStyle = 'rgba(255,157,92,.07)';
        c.fill();

        /* 柱子 */
        for (i = 0; i < pillars.length; i++) {
          var p = pillars[i];
          c.fillStyle = 'rgba(255,255,255,.05)';
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.2832); c.fill();
          c.strokeStyle = 'rgba(255,255,255,.12)';
          c.lineWidth = 1.5;
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.2832); c.stroke();
        }

        for (i = 0; i < spikes.length; i++) drawSpike(c, spikes[i]);

        /* 绳 */
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        var taut = d > rope - 2;
        c.strokeStyle = taut ? 'rgba(255,157,92,.95)' : 'rgba(255,157,92,.45)';
        c.lineWidth = taut ? 2.6 : 2;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + (taut ? 0 : 16), b.x, b.y);
        c.stroke();

        /* 两球 */
        c.fillStyle = '#ff9d5c';
        c.beginPath(); c.arc(b.x, b.y, 12, 0, 6.2832); c.fill();
        c.fillStyle = 'rgba(255,157,92,.2)';
        c.beginPath(); c.arc(b.x, b.y, 20, 0, 6.2832); c.fill();

        c.fillStyle = '#eaf6ff';
        c.beginPath(); c.arc(a.x, a.y, 14, 0, 6.2832); c.fill();
        c.strokeStyle = 'rgba(62,242,200,.9)';
        c.lineWidth = 2;
        c.beginPath(); c.arc(a.x, a.y, 20, 0, 6.2832); c.stroke();

        /* HUD */
        Q.text(c, '第 ' + (li + 1) + ' 关 / ' + L.length, 26, 52, 15, '#8b9bb0', 'left', 600);
        Q.text(c, '两根绳长 ' + rope, W - 26, 52, 12, '#4d5a70', 'right', 400);
        Q.text(c, '两个球同时进圈 0.5 秒才算过', 26, 82, 11, '#4d5a70', 'left', 400);

        if (hold > 0.02) {
          c.fillStyle = 'rgba(62,242,200,.9)';
          c.fillRect(0, H - 6, W * Math.min(1, hold / 0.55), 6);
        }

        if (phase !== 'play') {
          c.fillStyle = phase === 'dead' ? 'rgba(60,10,22,.55)' : 'rgba(10,40,32,.55)';
          c.fillRect(0, 0, W, H);
          Q.text(c, phase === 'dead' ? '绳断了' : '过关', W / 2, H / 2 - 10, 30,
            phase === 'dead' ? '#ff8fa8' : '#3ef2c8', 'center', 800);
          Q.text(c, phase === 'dead' ? '重来这一关' : '下一关', W / 2, H / 2 + 34, 13, '#9fb0c6', 'center', 400);
        }
      }

      return {
        update: update,
        render: render,
        destroy: function () {}
      };
    }
  });
})();