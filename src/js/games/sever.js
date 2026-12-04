/* 断尾 — 长度是资源，也是枷锁，割掉一半换武器 */
(function () {
  'use strict';
  var Q = window.Q;

  Q.add({
    id: 'sever',
    name: '断尾',
    tag: '街机',
    accent: '#ffd66b',
    desc: '一直在变长，撞刺掉肉，点一下自断半截当武器',
    icon: function (c, w, h) {
      var i;
      for (i = 0; i < 34; i++) {
        var x = 42 + i * 7.2;
        var y = h * 0.62 - Math.sin(i * 0.32) * 20;
        c.fillStyle = 'rgba(255,214,107,' + (0.95 - i * 0.024) + ')';
        c.beginPath(); c.arc(x, y, 9 - i * 0.2, 0, 6.2832); c.fill();
      }
      c.fillStyle = '#eaf6ff';
      c.beginPath(); c.arc(42, h * 0.62, 10, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(255,92,138,.85)';
      c.lineWidth = 2;
      for (i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(250 + i * 12, h * 0.32);
        c.lineTo(256 + i * 12, h * 0.32 - 14);
        c.stroke();
        c.beginPath();
        c.moveTo(246 + i * 12, h * 0.32);
        c.lineTo(256 + i * 12, h * 0.32);
        c.stroke();
      }
    },

    create: function (host) {
      var ctx = host.ctx, W = host.W, H = host.H;
      var BOX = { x: 40, y: 190, w: W - 80, h: 726 };
      var SEG = 9, HR = 13;

      var hx, hy, pts, len, t, score, phase, inv, hazards, shards, spawnT;
      var dirX, dirY, lastX, lastY, kills, fade;

      function reset() {
        hx = BOX.x + BOX.w / 2;
        hy = BOX.y + BOX.h * 0.55;
        pts = [];
        for (var i = 0; i < 30; i++) pts.push({ x: hx, y: hy + i * SEG });
        len = 30;
        t = 0; score = 0; phase = 'play'; inv = 0; fade = 0; kills = 0;
        hazards = []; shards = []; spawnT = 1.4;
        dirX = 0; dirY = -1;
        lastX = hx; lastY = hy;
      }
      reset();

      function die() {
        if (phase !== 'play') return;
        phase = 'dead';
        fade = 0;
        host.audio.blip(110, 0.4, 'sawtooth', 0.07);
        host.gameOver(Math.floor(score), '长度归零');
      }

      function spawn() {
        var side = Q.randi(0, 3);
        var x, y, vx, vy, sp = Q.rand(70, 130);
        if (side === 0) { x = Q.rand(BOX.x + 30, BOX.x + BOX.w - 30); y = BOX.y - 20; vy = sp; vx = Q.rand(-50, 50); }
        else if (side === 1) { x = Q.rand(BOX.x + 30, BOX.x + BOX.w - 30); y = BOX.y + BOX.h + 20; vy = -sp; vx = Q.rand(-50, 50); }
        else if (side === 2) { x = BOX.x - 20; y = Q.rand(BOX.y + 30, BOX.y + BOX.h - 30); vx = sp; vy = Q.rand(-50, 50); }
        else { x = BOX.x + BOX.w + 20; y = Q.rand(BOX.y + 30, BOX.y + BOX.h - 30); vx = -sp; vy = Q.rand(-50, 50); }
        hazards.push({ x: x, y: y, vx: vx, vy: vy, r: Q.rand(14, 24), ph: Q.rand(0, 6.28) });
      }

      function sever() {
        if (pts.length < 28) return;
        var cut = Math.floor(pts.length * 0.5);
        var gone = pts.splice(cut, pts.length - cut);
        if (!gone.length) return;
        var sp = 820;
        shards.push({
          x: gone[0].x, y: gone[0].y,
          ox: gone[0].x, oy: gone[0].y,
          vx: dirX * sp, vy: dirY * sp,
          pts: gone, life: 1.5, hits: 0
        });
        host.audio.blip(240, 0.14, 'square', 0.05);
        host.audio.blip(160, 0.2, 'sawtooth', 0.04);
        len = pts.length;
      }

      function update(dt) {
        if (phase !== 'play') {
          fade += dt;
          return;
        }
        t += dt;
        score += dt * 4;
        if (inv > 0) inv -= dt;

        /* 头跟手指 */
        if (host.pointer.down) {
          var k = Math.min(1, dt * 11);
          hx += (host.pointer.x - hx) * k;
          hy += (host.pointer.y - hy) * k;
        } else {
          hx += dirX * dt * 95;
          hy += dirY * dt * 95;
        }

        /* 方向 */
        var mx = hx - lastX, my = hy - lastY;
        var md = Math.sqrt(mx * mx + my * my);
        if (md > 0.8) { dirX = mx / md; dirY = my / md; }
        lastX = hx; lastY = hy;

        /* 撞墙 */
        if (hx < BOX.x + HR || hx > BOX.x + BOX.w - HR ||
          hy < BOX.y + HR || hy > BOX.y + BOX.h - HR) {
          die(); return;
        }

        /* 身体 */
        var d = Q.dist(hx, hy, pts[0].x, pts[0].y);
        if (d > SEG) {
          var nx = pts[0].x + (hx - pts[0].x) / d * SEG;
          var ny = pts[0].y + (hy - pts[0].y) / d * SEG;
          pts.unshift({ x: nx, y: ny });
        }
        len = Math.min(160, 26 + t * 1.9);
        while (pts.length > len) pts.pop();

        /* 断尾 */
        if (host.takeTap()) sever();

        /* 危险物 */
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.7, 2.6 - t * 0.05);
          if (hazards.length < 9) spawn();
        }
        var i, j;
        for (i = hazards.length - 1; i >= 0; i--) {
          var hz = hazards[i];
          hz.x += hz.vx * dt;
          hz.y += hz.vy * dt;
          if (hz.x < BOX.x + hz.r) { hz.x = BOX.x + hz.r; hz.vx = Math.abs(hz.vx); }
          if (hz.x > BOX.x + BOX.w - hz.r) { hz.x = BOX.x + BOX.w - hz.r; hz.vx = -Math.abs(hz.vx); }
          if (hz.y < BOX.y + hz.r) { hz.y = BOX.y + hz.r; hz.vy = Math.abs(hz.vy); }
          if (hz.y > BOX.y + BOX.h - hz.r) { hz.y = BOX.y + BOX.h - hz.r; hz.vy = -Math.abs(hz.vy); }

          if (Q.dist(hx, hy, hz.x, hz.y) < HR + hz.r) {
            if (inv <= 0) {
              inv = 1.15;
              host.audio.blip(180, 0.16, 'sawtooth', 0.06);
              var lose = Math.min(pts.length - 12, 18);
              for (j = 0; j < lose; j++) pts.pop();
              if (pts.length < 14) { die(); return; }
              /* 被顶开 */
              var ax = hx - hz.x, ay = hy - hz.y;
              var ad = Math.sqrt(ax * ax + ay * ay) || 1;
              hx += ax / ad * 16;
              hy += ay / ad * 16;
            }
          }
        }

        /* 断下来的那截当炮弹 */
        for (i = shards.length - 1; i >= 0; i--) {
          var sh = shards[i];
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vx *= 0.985; sh.vy *= 0.985;
          sh.life -= dt;
          for (j = hazards.length - 1; j >= 0; j--) {
            var h2 = hazards[j];
            if (Q.dist(sh.x, sh.y, h2.x, h2.y) < 26 + h2.r) {
              hazards.splice(j, 1);
              kills++;
              score += 80;
              host.audio.blip(560, 0.08, 'square', 0.05);
            }
          }
          if (sh.life <= 0 || sh.x < BOX.x - 60 || sh.x > BOX.x + BOX.w + 60 ||
            sh.y < BOX.y - 60 || sh.y > BOX.y + BOX.h + 60) {
            shards.splice(i, 1);
          }
        }
      }

      function render(c) {
        var i;

        /* 场地 */
        Q.panel(c, BOX.x - 8, BOX.y - 8, BOX.w + 16, BOX.h + 16, 18,
          'rgba(9,14,22,.92)', 'rgba(255,214,107,.12)');

        /* 断尾残片 */
        for (i = 0; i < shards.length; i++) {
          var sh = shards[i];
          var dx = sh.x - sh.ox, dy = sh.y - sh.oy;
          c.globalAlpha = Math.min(1, sh.life);
          for (var k = 0; k < sh.pts.length; k += 2) {
            c.fillStyle = 'rgba(255,214,107,.75)';
            c.beginPath();
            c.arc(sh.pts[k].x + dx, sh.pts[k].y + dy, 6, 0, 6.2832);
            c.fill();
          }
          c.globalAlpha = 1;
        }

        /* 身体 */
        var n = pts.length;
        for (i = n - 1; i >= 0; i--) {
          var p = pts[i];
          var r = 12 * (1 - (i / n) * 0.72);
          c.fillStyle = i < 4 ? '#eaf6ff' : 'rgba(255,214,107,' + (0.92 - i / n * 0.36) + ')';
          c.beginPath(); c.arc(p.x, p.y, r, 0, 6.2832); c.fill();
        }

        /* 头 */
        if (phase === 'play' && inv > 0) {
          c.globalAlpha = 0.4 + Math.sin(performance.now() / 60) * 0.35;
        }
        c.fillStyle = '#eaf6ff';
        c.beginPath(); c.arc(hx, hy, HR, 0, 6.2832); c.fill();
        c.strokeStyle = 'rgba(255,214,107,.9)';
        c.lineWidth = 2;
        c.beginPath(); c.arc(hx, hy, HR + 5, 0, 6.2832); c.stroke();
        c.globalAlpha = 1;

        /* 危险物 */
        for (i = 0; i < hazards.length; i++) {
          var hz = hazards[i];
          var ang0 = performance.now() / 700 + hz.ph;
          c.fillStyle = 'rgba(255,92,138,.14)';
          c.beginPath(); c.arc(hz.x, hz.y, hz.r, 0, 6.2832); c.fill();
          c.strokeStyle = '#ff5c8a';
          c.lineWidth = 2;
          for (var s = 0; s < 8; s++) {
            var a = ang0 + s / 8 * 6.2832;
            c.beginPath();
            c.moveTo(hz.x + Math.cos(a) * hz.r, hz.y + Math.sin(a) * hz.r);
            c.lineTo(hz.x + Math.cos(a + 0.24) * (hz.r + 8), hz.y + Math.sin(a + 0.24) * (hz.r + 8));
            c.stroke();
          }
          c.beginPath(); c.arc(hz.x, hz.y, hz.r, 0, 6.2832); c.stroke();
        }

        /* HUD */
        Q.text(c, t.toFixed(1) + ' s', 26, 52, 20, '#eaf6ff', 'left', 700);
        Q.text(c, '长度 ' + Math.round(pts.length), 26, 78, 11.5, '#8b9bb0', 'left', 400);
        Q.text(c, '击碎 ' + kills, W - 26, 52, 14, '#ffd66b', 'right', 600);
        Q.text(c, '分数 ' + Math.floor(score), W - 26, 78, 11.5, '#5d6c82', 'right', 400);

        if (t < 4) {
          c.globalAlpha = Math.min(1, (4 - t) / 1) * 0.85;
          Q.text(c, '点一下屏幕：把尾巴割掉一半甩出去', W / 2, BOX.y + 34, 12, '#9fb0c6', 'center', 500);
          c.globalAlpha = 1;
        }

        if (phase !== 'play') {
          c.fillStyle = 'rgba(6,8,12,.35)';
          c.fillRect(0, 0, W, H);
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