/* 护道 — 你碰不到主角，只能搬动他周围的世界 */
(function () {
  'use strict';
  var Q = window.Q;

  Q.add({
    id: 'warden',
    name: '护道',
    tag: '解谜',
    accent: '#7a5cff',
    desc: '你控制不了他，只能拖动墙块替他改路',
    icon: function (c, w, h) {
      var i;
      c.strokeStyle = 'rgba(122,92,255,.22)';
      c.lineWidth = 1;
      for (i = 1; i < 6; i++) {
        c.beginPath(); c.moveTo(i * w / 6, 12); c.lineTo(i * w / 6, h - 12); c.stroke();
        c.beginPath(); c.moveTo(12, i * h / 6); c.lineTo(w - 12, i * h / 6); c.stroke();
      }
      c.fillStyle = 'rgba(122,92,255,.55)';
      Q.rr(c, w * 0.32, 24, 30, 30, 6); c.fill();
      Q.rr(c, w * 0.52, h - 62, 30, 30, 6); c.fill();
      c.fillStyle = '#eaf6ff';
      c.beginPath(); c.arc(w * 0.6, h * 0.5, 9, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(122,92,255,.9)';
      c.lineWidth = 2;
      c.beginPath(); c.arc(w * 0.22, h * 0.42, 13, 0, 6.2832); c.stroke();
    },

    create: function (host) {
      var ctx = host.ctx, W = host.W, H = host.H;
      var CELL = 52, COLS = 9, ROWS = 9;
      var OX = (W - COLS * CELL) / 2, OY = 246;

      var LEVELS = [
        [
          '.........',
          '.........',
          '.........',
          '..@..o.G.',
          '.........',
          '.........',
          '.........',
          '.........',
          '.........'
        ],
        [
          '.........',
          '.........',
          '.........',
          '..@..o.G.',
          '.........',
          '....^....',
          '.........',
          '.........',
          '.........'
        ],
        [
          '.........',
          '.........',
          '.........',
          '..@.oo.G.',
          '.........',
          '.........',
          '.........',
          '.........',
          '.........'
        ],
        [
          '.........',
          '.........',
          '.........',
          '..@..^..G',
          '.........',
          '....o....',
          '.........',
          '.........',
          '.........'
        ],
        [
          '.........',
          '....#....',
          '.........',
          '..@..^..G',
          '.........',
          '....o....',
          '.........',
          '.........',
          '.........'
        ]
      ];

      var li = 0, map, walker, dir, timer, prep, phase, moves, drag, score, fade, stuck;

      function cellOf(x, y) {
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
        return map[y][x];
      }

      function load(i) {
        li = Math.min(i, LEVELS.length - 1);
        var src = LEVELS[li];
        map = [];
        walker = { x: 2, y: 3 };
        for (var y = 0; y < ROWS; y++) {
          var row = [];
          for (var x = 0; x < COLS; x++) {
            var ch = src[y][x];
            if (ch === '@') { walker = { x: x, y: y }; ch = '.'; }
            row.push(ch);
          }
          map.push(row);
        }
        dir = { x: 1, y: 0 };
        timer = 0;
        prep = 2.2;
        phase = 'prep';
        moves = 0;
        drag = null;
        fade = 0;
        stuck = 0;
      }

      function reset() {
        score = 0;
        load(0);
      }
      reset();

      function blocked(x, y) {
        var c = cellOf(x, y);
        return c === '#' || c === 'o';
      }

      function step() {
        var tries = [
          { x: dir.x, y: dir.y },
          { x: -dir.y, y: dir.x },
          { x: dir.y, y: -dir.x },
          { x: -dir.x, y: -dir.y }
        ];
        for (var i = 0; i < tries.length; i++) {
          var nx = walker.x + tries[i].x, ny = walker.y + tries[i].y;
          if (!blocked(nx, ny)) {
            dir = tries[i];
            walker.x = nx;
            walker.y = ny;
            stuck = 0;
            host.audio.blip(420 + i * 40, 0.04, 'sine', 0.03);
            var c = cellOf(nx, ny);
            if (c === '^') {
              phase = 'dead';
              fade = 0;
              host.audio.blip(120, 0.3, 'sawtooth', 0.06);
            } else if (c === 'G') {
              phase = 'win';
              fade = 0;
              score++;
              host.audio.blip(760, 0.1, 'triangle');
              setTimeout(function () { host.audio.blip(980, 0.12, 'triangle'); }, 110);
            }
            return;
          }
        }
        stuck += 1;
      }

      /* ---------- 拖块 ---------- */
      function pickUp() {
        var gx = Math.floor((host.pointer.x - OX) / CELL);
        var gy = Math.floor((host.pointer.y - OY) / CELL);
        if (gx < 0 || gy < 0 || gx >= COLS || gy >= ROWS) return false;
        if (map[gy][gx] !== 'o') return false;
        map[gy][gx] = '.';
        drag = { x: gx, y: gy, ox: gx, oy: gy };
        host.audio.blip(300, 0.04, 'square', 0.03);
        return true;
      }

      function drop() {
        if (!drag) return;
        var gx = Math.floor((host.pointer.x - OX) / CELL);
        var gy = Math.floor((host.pointer.y - OY) / CELL);
        var ok = gx >= 0 && gy >= 0 && gx < COLS && gy < ROWS;
        if (ok && (map[gy][gx] === '.' || map[gy][gx] === '^')) {
          if (gx === walker.x && gy === walker.y) {
            /* 不许盖在主角头上 */
          } else {
            if (map[gy][gx] === '^') { map[gy][gx] = 'x'; }
            else { map[gy][gx] = 'o'; }
            moves++;
            host.audio.blip(520, 0.05, 'square', 0.035);
            drag = null;
            return;
          }
        }
        if (drag) { map[drag.ox][drag.oy] = 'o'; drag = null; }
      }

      function update(dt) {
        if (phase === 'prep') {
          prep -= dt;
          if (prep <= 0) { prep = 0; phase = 'run'; }
        } else if (phase === 'run') {
          timer += dt;
          if (timer >= 0.62) {
            timer -= 0.62;
            step();
          }
        } else {
          fade += dt;
          if (fade > 0.85) {
            if (phase === 'dead') load(li);
            else if (li < LEVELS.length - 1) load(li + 1);
            else { host.gameOver(score, '五关全通'); }
          }
        }

        /* 指针：按下拾块，松开落块 */
        if (host.pointer.down) {
          if (!drag) pickUp();
        } else if (drag) {
          drop();
        }
      }

      function drawCell(c, x, y, ch, t) {
        var cx = OX + x * CELL, cy = OY + y * CELL;
        if (ch === '#') {
          Q.rr(c, cx + 2, cy + 2, CELL - 4, CELL - 4, 7);
          c.fillStyle = 'rgba(255,255,255,.06)';
          c.fill();
          c.strokeStyle = 'rgba(255,255,255,.1)';
          c.lineWidth = 1;
          c.stroke();
        } else if (ch === 'o') {
          Q.rr(c, cx + 4, cy + 4, CELL - 8, CELL - 8, 8);
          c.fillStyle = 'rgba(122,92,255,.85)';
          c.fill();
          c.fillStyle = 'rgba(255,255,255,.18)';
          Q.rr(c, cx + 12, cy + 12, CELL - 24, 6, 3);
          c.fill();
        } else if (ch === 'x') {
          Q.rr(c, cx + 5, cy + 5, CELL - 10, CELL - 10, 7);
          c.fillStyle = 'rgba(122,92,255,.16)';
          c.fill();
        } else if (ch === '^') {
          c.strokeStyle = 'rgba(255,92,138,.9)';
          c.lineWidth = 2;
          var i;
          for (i = 0; i < 3; i++) {
            c.beginPath();
            c.moveTo(cx + 10 + i * 11, cy + CELL - 12);
            c.lineTo(cx + 15 + i * 11, cy + 14);
            c.lineTo(cx + 20 + i * 11, cy + CELL - 12);
            c.stroke();
          }
        } else if (ch === 'G') {
          var pl = 0.5 + Math.sin(t / 300) * 0.25;
          c.strokeStyle = 'rgba(62,242,200,' + pl + ')';
          c.lineWidth = 2.5;
          Q.rr(c, cx + 7, cy + 7, CELL - 14, CELL - 14, 9);
          c.stroke();
          c.fillStyle = 'rgba(62,242,200,.12)';
          c.fill();
        }
      }

      function render(c) {
        var now = performance.now();

        /* 棋盘 */
        Q.panel(c, OX - 12, OY - 12, COLS * CELL + 24, ROWS * CELL + 24, 16,
          'rgba(10,16,26,.85)', 'rgba(255,255,255,.05)');
        c.strokeStyle = 'rgba(255,255,255,.032)';
        c.lineWidth = 1;
        var i;
        for (i = 1; i < COLS; i++) {
          c.beginPath(); c.moveTo(OX + i * CELL + .5, OY); c.lineTo(OX + i * CELL + .5, OY + ROWS * CELL); c.stroke();
        }
        for (i = 1; i < ROWS; i++) {
          c.beginPath(); c.moveTo(OX, OY + i * CELL + .5); c.lineTo(OX + COLS * CELL, OY + i * CELL + .5); c.stroke();
        }

        var x, y;
        for (y = 0; y < ROWS; y++) {
          for (x = 0; x < COLS; x++) {
            if (map[y][x] !== '.') drawCell(c, x, y, map[y][x], now);
          }
        }

        /* 主角 */
        var wx = OX + walker.x * CELL + CELL / 2;
        var wy = OY + walker.y * CELL + CELL / 2;
        c.fillStyle = '#eaf6ff';
        c.beginPath(); c.arc(wx, wy, 12, 0, 6.2832); c.fill();
        c.strokeStyle = 'rgba(122,92,255,.95)';
        c.lineWidth = 2;
        c.beginPath(); c.arc(wx, wy, 17, 0, 6.2832); c.stroke();
        c.strokeStyle = 'rgba(234,246,255,.75)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(wx, wy);
        c.lineTo(wx + dir.x * 22, wy + dir.y * 22);
        c.stroke();

        /* 拖着的块 */
        if (drag) {
          c.globalAlpha = 0.8;
          Q.rr(c, host.pointer.x - CELL / 2 + 4, host.pointer.y - CELL / 2 + 4, CELL - 8, CELL - 8, 8);
          c.fillStyle = 'rgba(122,92,255,.7)';
          c.fill();
          c.globalAlpha = 1;
        }

        /* HUD */
        Q.text(c, '第 ' + (li + 1) + ' 关 / ' + LEVELS.length, 26, 52, 15, '#8b9bb0', 'left', 600);
        Q.text(c, '步数 ' + moves, W - 26, 52, 15, '#8b9bb0', 'right', 600);
        Q.text(c, '他只会直走，撞墙就右转', 26, 82, 11, '#4d5a70', 'left', 400);

        if (phase === 'prep') {
          var n = Math.ceil(prep);
          c.globalAlpha = 0.5;
          Q.text(c, String(n), W / 2, OY + ROWS * CELL / 2, 96, '#7a5cff', 'center', 800);
          c.globalAlpha = 1;
          Q.text(c, '拖紫色块，趁他还没动', W / 2, OY + ROWS * CELL / 2 + 74, 13, '#8b9bb0', 'center', 500);
        }

        if (stuck > 2 && phase === 'run') {
          Q.text(c, '他卡住了，把挡路的块拖走', W / 2, OY + ROWS * CELL + 40, 12, '#ff8fa8', 'center', 500);
        }

        if (phase === 'dead' || phase === 'win') {
          c.fillStyle = phase === 'dead' ? 'rgba(60,10,22,.55)' : 'rgba(10,40,32,.55)';
          c.fillRect(0, 0, W, H);
          Q.text(c, phase === 'dead' ? '没走通' : '过关', W / 2, H / 2 - 10, 30,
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