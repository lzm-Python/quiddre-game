/* 旧我 — 你死过的每一局都会回来撞你 */
(function () {
  'use strict';
  var Q = window.Q;

  /* 残影活在一次“进入游戏”的会话里，退出首页才清空 */
  var ghosts = [], gSession = -1;

  Q.add({
    id: 'ghost',
    name: '旧我',
    tag: '街机',
    accent: '#3ef2c8',
    desc: '每死一次，那局的你就留在场上，下一局追着撞你',
    icon: function (c, w, h) {
      var i, x, y;
      c.lineWidth = 2;
      for (i = 0; i < 3; i++) {
        c.strokeStyle = 'rgba(62,242,200,' + (0.5 - i * 0.13) + ')';
        c.beginPath();
        for (x = 0; x <= w; x += 6) {
          y = h * 0.62 + Math.sin((x + i * 46) * 0.045) * 15;
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.fillStyle = 'rgba(62,242,200,.34)';
      c.beginPath(); c.arc(w * 0.3, h * 0.66, 9, 0, 6.2832); c.fill();
      c.beginPath(); c.arc(w * 0.68, h * 0.52, 9, 0, 6.2832); c.fill();
      c.fillStyle = '#eaf6ff';
      c.beginPath(); c.arc(w * 0.5, h * 0.74, 10, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(234,246,255,.5)';
      c.beginPath(); c.arc(w * 0.5, h * 0.74, 17, 0, 6.2832); c.stroke();
    },

    create: function (host) {
      var ctx = host.ctx, W = host.W, H = host.H;
      var PY = H - 300, R = 15;

      var px, trail, gates, orbs, rec, recAcc, t, spawnGap, orbGap, score, dead, ghostInfo;
      if (gSession !== host.session) { ghosts = []; gSession = host.session; }

      function reset() {
        px = W / 2;
        trail = [];
        gates = [];
        orbs = [];
        rec = [];
        recAcc = 0;
        t = 0;
        spawnGap = 0.55;
        orbGap = 1.5;
        score = 0;
        dead = false;
      }
      reset();

      function speed() { return Math.min(520, 210 + t * 7.5); }
      function gapW() { return Math.max(106, 200 - t * 3.2); }

      /* 同一条线上的一维碰撞，残影和玩家跑在同一个轨道上 */
      function ghostX(g, time) {
        var idx = Math.floor(time / 0.05);
        if (idx < 0) idx = 0;
        if (idx >= g.path.length) idx = g.path.length - 1;
        return g.path[idx];
      }

      function die() {
        if (dead) return;
        dead = true;
        if (rec.length > 8) {
          ghosts.push({ path: rec.slice() });
          if (ghosts.length > 5) ghosts.shift();
        }
        host.audio.blip(110, 0.4, 'sawtooth', 0.07);
        ghostInfo = ghosts.length;
        host.gameOver(Math.floor(score), '场上现在有 ' + ghostInfo + ' 个旧我');
      }

      function update(dt) {
        if (dead) return;
        t += dt;
        score += dt * 6;

        /* 控制 */
        if (host.key('ArrowLeft') || host.key('KeyA')) px -= 660 * dt;
        else if (host.key('ArrowRight') || host.key('KeyD')) px += 660 * dt;
        else if (host.pointer.down) {
          px += (host.pointer.x - px) * Math.min(1, dt * 18);
        }
        px = Q.clamp(px, R + 6, W - R - 6);

        /* 录影：20 帧每秒 */
        recAcc += dt;
        while (recAcc >= 0.05) { recAcc -= 0.05; rec.push(px); }

        trail.push({ x: px, life: 1 });
        if (trail.length > 26) trail.shift();
        for (var i = 0; i < trail.length; i++) trail[i].life -= dt * 3.2;

        /* 闸门 */
        var sp = speed();
        spawnGap -= dt;
        if (spawnGap <= 0) {
          spawnGap = 300 / sp;
          var gw = gapW();
          gates.push({
            y: -26, h: 26,
            gap: Q.rand(gw / 2 + 24, W - gw / 2 - 24),
            gw: gw, hit: false
          });
        }

        for (var g = gates.length - 1; g >= 0; g--) {
          var gt = gates[g];
          gt.y += sp * dt;
          if (PY + R > gt.y && PY - R < gt.y + gt.h) {
            if (px - R < gt.gap - gt.gw / 2 || px + R > gt.gap + gt.gw / 2) {
              die(); return;
            }
          }
          if (!gt.hit && gt.y > PY + R) { gt.hit = true; score += 6; }
          if (gt.y > H + 50) gates.splice(g, 1);
        }

        /* 光点 */
        orbGap -= dt;
        if (orbGap <= 0) {
          orbGap = Q.rand(1.0, 1.9);
          orbs.push({ x: Q.rand(52, W - 52), y: -20, v: sp * 0.92, ph: Q.rand(0, 6.28) });
        }
        for (var o = orbs.length - 1; o >= 0; o--) {
          var ob = orbs[o];
          ob.y += ob.v * dt;
          if (Q.dist(ob.x, ob.y, px, PY) < R + 12) {
            score += 20;
            orbs.splice(o, 1);
            host.audio.blip(920, 0.06, 'triangle');
            continue;
          }
          if (ob.y > H + 30) orbs.splice(o, 1);
        }

        /* 旧我 */
        for (var k = 0; k < ghosts.length; k++) {
          if (Math.abs(ghostX(ghosts[k], t) - px) < R * 1.75) { die(); return; }
        }
      }

      function render(c) {
        var i, j;

        /* 轨道 */
        c.strokeStyle = 'rgba(255,255,255,.05)';
        c.lineWidth = 1;
        for (var y = 60; y < H; y += 60) {
          c.beginPath(); c.moveTo(0, y + .5); c.lineTo(W, y + .5); c.stroke();
        }
        c.fillStyle = 'rgba(62,242,200,.05)';
        c.fillRect(0, PY - 2, W, 4);

        /* 旧我：历史轨迹 + 当前位置 */
        for (i = 0; i < ghosts.length; i++) {
          var gp = ghosts[i].path;
          var idx = Math.min(Math.floor(t / 0.05), gp.length - 1);
          c.strokeStyle = 'rgba(122,92,255,.18)';
          c.lineWidth = 2;
          c.beginPath();
          for (j = 0; j <= idx; j += 3) {
            if (j === 0) c.moveTo(gp[0], PY); else c.lineTo(gp[j], PY);
          }
          c.stroke();

          var gx = gp[idx];
          c.fillStyle = 'rgba(122,92,255,.55)';
          c.beginPath(); c.arc(gx, PY, R, 0, 6.2832); c.fill();
          c.strokeStyle = 'rgba(180,160,255,.7)';
          c.lineWidth = 1.5;
          c.beginPath(); c.arc(gx, PY, R + 5, 0, 6.2832); c.stroke();
        }

        /* 闸门 */
        for (i = 0; i < gates.length; i++) {
          var gt = gates[i];
          var lw = Math.max(0, gt.gap - gt.gw / 2);
          var rx = Math.min(W, gt.gap + gt.gw / 2);
          c.fillStyle = '#22324a';
          c.fillRect(0, gt.y, lw, gt.h);
          c.fillRect(rx, gt.y, W - rx, gt.h);
          c.fillStyle = 'rgba(62,242,200,.85)';
          c.fillRect(Math.max(0, lw - 3), gt.y, 3, gt.h);
          c.fillRect(rx, gt.y, 3, gt.h);
        }

        /* 光点 */
        for (i = 0; i < orbs.length; i++) {
          var ob = orbs[i];
          var pl = 3 + Math.sin(performance.now() / 260 + ob.ph) * 1.6;
          c.fillStyle = '#ffd66b';
          c.beginPath(); c.arc(ob.x, ob.y, 6 + pl * 0.4, 0, 6.2832); c.fill();
          c.strokeStyle = 'rgba(255,214,107,.35)';
          c.lineWidth = 1.5;
          c.beginPath(); c.arc(ob.x, ob.y, 13, 0, 6.2832); c.stroke();
        }

        /* 尾迹 */
        for (i = 0; i < trail.length; i++) {
          var tr = trail[i];
          if (tr.life <= 0) continue;
          c.globalAlpha = tr.life * 0.35;
          c.fillStyle = '#3ef2c8';
          c.beginPath(); c.arc(tr.x, PY, R * tr.life * 0.7, 0, 6.2832); c.fill();
        }
        c.globalAlpha = 1;

        /* 玩家 */
        c.fillStyle = '#eaf6ff';
        c.beginPath(); c.arc(px, PY, R, 0, 6.2832); c.fill();
        c.strokeStyle = 'rgba(62,242,200,.9)';
        c.lineWidth = 2;
        c.beginPath(); c.arc(px, PY, R + 6, 0, 6.2832); c.stroke();

        /* HUD */
        Q.text(c, t.toFixed(1) + ' s', 24, 48, 24, '#eaf6ff', 'left', 700);
        Q.text(c, '仍在跑', 24, 76, 11, '#5d6c82', 'left', 400);

        var gc = ghosts.length;
        Q.text(c, '旧我 ' + gc, W - 24, 48, 18, gc ? '#8f7bff' : '#3f4b5f', 'right', 700);
        Q.text(c, '得分 ' + Math.floor(score), W - 24, 76, 12, '#5d6c82', 'right', 400);

        if (t < 2.4) {
          c.globalAlpha = Math.min(1, (2.4 - t) / 0.6) * 0.8;
          Q.text(c, '左右躲开闸门' + (gc ? '，也躲开你自己' : ''), W / 2, PY + 92, 13, '#9fb0c6', 'center', 500);
          c.globalAlpha = 1;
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