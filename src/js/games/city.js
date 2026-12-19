/* 城语 — 24×24 的小城：铺路、划地、看它自己长起来 */
(function () {
  'use strict';
  var Q = window.Q;

  var N = 24, T = 22;               // 24×24 格，每格 22px
  var MX = 6, MY = 92;              // 地图左上角
  var MW = N * T, MH = N * T;

  var EMPTY = 0, ROAD = 1, RES = 2, COM = 3, IND = 4, OFF = 5, PARK = 6,
    PWR = 7, WAT = 8, SCH = 9, HOS = 10, POL = 11;
  var BULL = 99;

  /* 每级容量 */
  var POP = [0, 8, 16, 28];
  var JC = [0, 5, 11, 19];          // 商业岗位
  var JI = [0, 6, 13, 22];          // 工业岗位
  var JO = [0, 9, 18, 30];          // 办公岗位

  var TOOLS = [
    { k: ROAD, n: '道路', c: 10 },
    { k: RES, n: '住宅', c: 60 },
    { k: COM, n: '商业', c: 70 },
    { k: IND, n: '工业', c: 90 },
    { k: OFF, n: '办公', c: 120, need: 250 },
    { k: PARK, n: '公园', c: 150 },
    { k: PWR, n: '电站', c: 900 },
    { k: WAT, n: '水塔', c: 500 },
    { k: SCH, n: '学校', c: 800, need: 120 },
    { k: HOS, n: '医院', c: 1200, need: 400 },
    { k: POL, n: '警局', c: 700, need: 200 },
    { k: BULL, n: '拆除', c: 15 }
  ];

  var SAVE_KEY = 'quiddre.game.city.v1';

  /* 调色：每种功能一套「墙体 / 屋顶」 */
  var PAINT = {};
  PAINT[RES] = ['#27543c', '#4aa273'];
  PAINT[COM] = ['#26456b', '#5a90cf'];
  PAINT[IND] = ['#5c4a20', '#b08b3a'];
  PAINT[OFF] = ['#3a3163', '#7a68cc'];
  PAINT[PARK] = ['#1e4534', '#4fbf7d'];
  PAINT[PWR] = ['#4a3a1a', '#ffd66b'];
  PAINT[WAT] = ['#1b3f52', '#58c8e0'];
  PAINT[SCH] = ['#1f4f4b', '#46c2b4'];
  PAINT[HOS] = ['#4d2029', '#e0708c'];
  PAINT[POL] = ['#1f3350', '#6d9ad8'];

  Q.add({
    id: 'city',
    name: '城语',
    tag: '经营',
    accent: '#4fbf7d',
    desc: '24×24 的小城：先接一条路，再划地，然后看人口自己涨',
    icon: function (c, w, h) {
      var i, j;
      c.fillStyle = 'rgba(79,191,125,.08)';
      c.fillRect(0, h * 0.58, w, h * 0.42);
      /* 路网 */
      c.strokeStyle = 'rgba(255,214,107,.35)';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(w * 0.12, h * 0.86);
      c.lineTo(w * 0.5, h * 0.86);
      c.lineTo(w * 0.5, h * 0.5);
      c.lineTo(w * 0.86, h * 0.5);
      c.stroke();
      c.strokeStyle = 'rgba(255,214,107,.5)';
      c.lineWidth = 1;
      c.setLineDash([6, 6]);
      c.beginPath();
      c.moveTo(w * 0.12, h * 0.86);
      c.lineTo(w * 0.5, h * 0.86);
      c.lineTo(w * 0.5, h * 0.5);
      c.lineTo(w * 0.86, h * 0.5);
      c.stroke();
      c.setLineDash([]);
      /* 楼群：全部立在这条路上 */
      var bs = [
        [0.10, 34, 32, 'rgba(79,191,125,.85)'],
        [0.22, 52, 24, 'rgba(90,144,207,.8)'],
        [0.33, 40, 28, 'rgba(176,139,58,.8)'],
        [0.45, 62, 30, 'rgba(122,104,204,.8)'],
        [0.58, 28, 32, 'rgba(79,191,125,.6)'],
        [0.70, 46, 24, 'rgba(90,144,207,.55)'],
        [0.80, 36, 26, 'rgba(176,139,58,.55)']
      ];
      var foot = h * 0.84;
      for (i = 0; i < bs.length; i++) {
        var b = bs[i];
        var bx = w * b[0], bw = b[1], bh = b[2], by = foot;
        c.fillStyle = b[3];
        c.fillRect(bx, by - bh, bw, bh);
        c.fillStyle = 'rgba(255,255,255,.16)';
        for (j = 0; j < 3; j++) c.fillRect(bx + 5 + j * 8, by - bh + 6, 3, 3);
      }
      c.fillStyle = 'rgba(234,246,255,.9)';
      c.fillRect(0, h * 0.88, w, 1);
    },

    create: function (host) {
      var ctx = host.ctx;

      var n = N * N;
      var kind = new Uint8Array(n);
      var lvl = new Uint8Array(n);
      var age = new Uint16Array(n);
      var ruin = new Uint8Array(n);
      var conn = new Uint8Array(n);      // 路是否接到城里
      var poll = new Float32Array(n);
      var nearPark = new Uint8Array(n);

      var money = 10000, month = 0, speed = 1, acc = 0;
      var pop = 0, jobs = 0, hap = 72, unemp = 0;
      var pwrNeed = 0, pwrSup = 0, watNeed = 0, watSup = 0;
      var dR = 0.55, dC = 0.3, dI = 0.35, dO = -1;
      var income = 0, expense = 0;
      var dead = false;
      var layer = 0;                     // 0 无 / 1 电 / 2 污染
      var tool = 0;
      var dirty = true;
      var hint = '路要从边缘接进来，接到路边的地才会发展';
      var hintT = 6;

      var map = document.createElement('canvas');
      map.width = MW; map.height = MH;
      var mc = map.getContext('2d');

      /* 按钮 */
      var BTN = [], i;
      for (i = 0; i < TOOLS.length; i++) {
        var col = i % 4, row = Math.floor(i / 4);
        BTN.push({ x: 5 + col * 133, y: 706 + row * 76, w: 126, h: 70, t: TOOLS[i] });
      }
      var SB = {
        pause: { x: 356, y: 624, w: 34, h: 26 },
        x1: { x: 394, y: 624, w: 34, h: 26 },
        x2: { x: 432, y: 624, w: 34, h: 26 },
        layer: { x: 470, y: 624, w: 64, h: 26 },
        fresh: { x: 468, y: 934, w: 66, h: 20 }
      };

      /* ---------------- 存档 ---------------- */
      function save() {
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify({
            v: 1, k: Array.prototype.slice.call(kind), l: Array.prototype.slice.call(lvl),
            a: Array.prototype.slice.call(age), r: Array.prototype.slice.call(ruin),
            m: money, t: month
          }));
        } catch (e) {}
      }

      function load() {
        try {
          var raw = localStorage.getItem(SAVE_KEY);
          if (!raw) return false;
          var o = JSON.parse(raw);
          if (!o || o.v !== 1 || !o.k || o.k.length !== n) return false;
          for (var j = 0; j < n; j++) {
            kind[j] = o.k[j] | 0; lvl[j] = o.l[j] | 0;
            age[j] = o.a[j] | 0; ruin[j] = o.r[j] | 0;
          }
          money = +o.m || 10000;
          month = o.t | 0;
          return true;
        } catch (e) { return false; }
      }

      /* ---------------- 统计 ---------------- */
      function route() {
        conn.fill(0);
        var q = [], head = 0, x, y, id;
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            if (x !== 0 && y !== 0 && x !== N - 1 && y !== N - 1) continue;
            id = y * N + x;
            if (kind[id] === ROAD) { conn[id] = 1; q.push(id); }
          }
        }
        while (head < q.length) {
          id = q[head++];
          x = id % N; y = (id / N) | 0;
          var nb = [
            x > 0 ? id - 1 : -1, x < N - 1 ? id + 1 : -1,
            y > 0 ? id - N : -1, y < N - 1 ? id + N : -1
          ];
          for (var k = 0; k < 4; k++) {
            var t = nb[k];
            if (t < 0 || conn[t] || kind[t] !== ROAD) continue;
            conn[t] = 1; q.push(t);
          }
        }
      }

      function roadOk(x, y) {
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            if (Math.abs(dx) + Math.abs(dy) > 2) continue;
            var nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
            var id = ny * N + nx;
            if (kind[id] === ROAD && conn[id]) return true;
          }
        }
        return false;
      }

      function recount() {
        var p = 0, jb = 0, pr = 0, wr = 0, ps = 0, ws = 0;
        var rT = 0, cT = 0, iT = 0, oT = 0, parkT = 0;
        var cL = 0, iL = 0, oL = 0, scN = 0, hsN = 0, poN = 0;
        var x, y, id, k, l;

        poll.fill(0);
        nearPark.fill(0);

        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            k = kind[id]; l = lvl[id];
            if (k === EMPTY) continue;
            if (k === RES) { p += POP[l]; pr += 1 + l; wr += 1 + l; rT++; }
            else if (k === COM) { jb += JC[l]; pr += 1.5; wr += 1.5; cT++; cL += l; }
            else if (k === IND) { jb += JI[l]; pr += 2; wr += 2; iT++; iL += l; }
            else if (k === OFF) { jb += JO[l]; pr += 2.5; wr += 2.5; oT++; oL += l; }
            else if (k === PARK) { parkT++; wr += 0.5; }
            else if (k === PWR) { ps += 140; }
            else if (k === WAT) { ws += 130; }
            else if (k === SCH) { pr += 4; wr += 3; scN++; }
            else if (k === HOS) { pr += 6; wr += 6; hsN++; }
            else if (k === POL) { pr += 2; wr += 2; poN++; }
          }
        }

        /* 污染：工业向外扩散 3 格 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            if (kind[id] !== IND) continue;
            var s = 0.55 + lvl[id] * 0.22;
            for (var dy = -3; dy <= 3; dy++) {
              for (var dx = -3; dx <= 3; dx++) {
                var d = Math.abs(dx) + Math.abs(dy);
                if (d > 3) continue;
                var nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
                poll[ny * N + nx] += s * (1 - d / 4);
              }
            }
          }
        }
        /* 公园、学校的净化 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            if (kind[id] !== PARK && kind[id] !== SCH) continue;
            for (var dy2 = -3; dy2 <= 3; dy2++) {
              for (var dx2 = -3; dx2 <= 3; dx2++) {
                if (Math.abs(dx2) + Math.abs(dy2) > 3) continue;
                var nx2 = x + dx2, ny2 = y + dy2;
                if (nx2 < 0 || ny2 < 0 || nx2 >= N || ny2 >= N) continue;
                poll[ny2 * N + nx2] *= 0.62;
                if (kind[id] === PARK) nearPark[ny2 * N + nx2] = 1;
              }
            }
          }
        }

        pop = p; jobs = jb; pwrNeed = pr; pwrSup = ps; watNeed = wr; watSup = ws;

        var workers = Math.round(p * 0.55);
        unemp = (workers > 0 && jb < workers) ? 1 - jb / workers : 0;

        var bad = 0;
        for (var q = 0; q < n; q++) bad += poll[q];
        var avgPoll = bad / n;

        hap = 72 + parkT * 2.2 + scN * 5 + hsN * 7 + poN * 4 - avgPoll * 26 - unemp * 42;
        if (ps < pr) hap -= 12;
        if (ws < wr) hap -= 8;
        hap = Q.clamp(hap, 5, 100);

        dR = Q.clamp(0.30 + (jb - workers * 0.8) / Math.max(24, workers * 1.2), -1, 1);
        dC = Q.clamp((p / 25 + 0.9 - cL) / 3, -1, 0.95);
        dI = Q.clamp((p / 23 + 0.8 - iL) / 3, -1, 0.9);
        dO = p < 250 ? -1 : Q.clamp((p / 60 + 0.6 - oL) / 2, -1, 0.8);

        var roadT = 0, pw = 0, wt = 0, sc = 0, hs = 0, po = 0;
        for (var z = 0; z < n; z++) {
          if (kind[z] === ROAD) roadT++;
          else if (kind[z] === PWR) pw++;
          else if (kind[z] === WAT) wt++;
          else if (kind[z] === SCH) sc++;
          else if (kind[z] === HOS) hs++;
          else if (kind[z] === POL) po++;
        }
        income = p * 1.1 + jb * 0.7;
        expense = roadT * 0.7 + pw * 34 + wt * 16 + sc * 62 + hs * 95 + po * 45 + parkT * 6;
      }

      /* ---------------- 月度结算 ---------------- */
      function tick() {
        month++;
        recount();

        var hapF = 0.45 + hap / 150;
        var util = (pwrSup >= pwrNeed ? 1 : (pwrSup >= pwrNeed * 0.6 ? 0.6 : 0.32)) *
          (watSup >= watNeed ? 1 : (watSup >= watNeed * 0.6 ? 0.7 : 0.4));
        var x, y, id, k;

        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            k = kind[id];
            if (k === EMPTY || k === ROAD) continue;
            if (k === PWR || k === WAT || k === SCH || k === HOS || k === POL) continue;

            var isZone = (k === RES || k === COM || k === IND || k === OFF);
            if (!isZone) continue;

            if (ruin[id]) continue;
            if (!roadOk(x, y)) continue;
            if (k === RES && poll[id] > 0.85) continue;

            if (lvl[id] === 0) {
              var d = k === RES ? dR : (k === COM ? dC : (k === IND ? dI : (k === OFF ? dO : 0.2)));
              if (d <= 0) continue;
              if (Math.random() < 0.55 * d * util * hapF) {
                lvl[id] = 1; age[id] = 0; dirty = true;
              }
              continue;
            }

            age[id]++;
            /* 长高层 */
            if (lvl[id] < 3 && age[id] > 5) {
              var d2 = k === RES ? dR : (k === COM ? dC : (k === IND ? dI : dO));
              if (d2 > 0.1 && Math.random() < 0.15 * d2 * util * hapF) {
                lvl[id]++; dirty = true;
              }
            }
            /* 变旧、塌掉 */
            var limit = 66 + lvl[id] * 22;
            if (age[id] > limit) {
              var ch = 0.09 + (poll[id] > 0.6 ? 0.1 : 0) - (nearPark[id] ? 0.05 : 0);
              if (Math.random() < ch) {
                age[id] = 0;
                if (lvl[id] > 1) { lvl[id]--; }
                else { lvl[id] = 0; ruin[id] = 1; }
                dirty = true;
              }
            }
          }
        }

        money += income - expense;
        recount();
        dirty = true;
        save();

        if (money < -4000) end('资金见底，城市停摆');
        else if (pop >= 3000) end('三千人，这座城立住了');
      }

      function end(note) {
        if (dead) return;
        dead = true;
        /* 这一城到此为止：清掉存档，再来一局就是新城 */
        try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
        host.audio.blip(120, 0.5, 'sawtooth', 0.07);
        host.gameOver(pop, note);
      }

      /* ---------------- 放置 ---------------- */
      function place(tx, ty) {
        if (dead) return;
        if (tx < 0 || ty < 0 || tx >= N || ty >= N) return;
        var id = ty * N + tx;
        var t = TOOLS[tool];
        if (!t) return;
        if (t.need && pop < t.need) {
          hint = '人口到 ' + t.need + ' 才能建' + t.n;
          hintT = 2.4;
          host.audio.blip(180, 0.08, 'square', 0.03);
          return;
        }

        if (t.k === BULL) {
          if (kind[id] === EMPTY && !ruin[id]) return;
          if (money < 15) { noMoney(); return; }
          money -= 15;
          kind[id] = EMPTY; lvl[id] = 0; age[id] = 0; ruin[id] = 0;
          host.audio.blip(160, 0.06, 'square', 0.035);
          after();
          return;
        }

        if (t.k === ROAD) {
          if (kind[id] === ROAD) return;
          if (money < t.c) { noMoney(); return; }
          money -= t.c;
          kind[id] = ROAD; lvl[id] = 0; age[id] = 0; ruin[id] = 0;
          host.audio.blip(360, 0.05, 'square', 0.03);
          after();
          return;
        }

        /* 其它建筑：只能盖在空地或废墟上 */
        var clear = 0;
        if (kind[id] !== EMPTY) {
          if (kind[id] === ROAD) { hint = '先拆掉这段路'; hintT = 2; return; }
          return;
        }
        if (ruin[id]) clear = 15;
        if (money < t.c + clear) { noMoney(); return; }
        money -= t.c + clear;

        /* 分区之外的单体建筑只能有一格；分区可以连片 */
        kind[id] = t.k;
        lvl[id] = (t.k === RES || t.k === COM || t.k === IND || t.k === OFF) ? 0 : 1;
        age[id] = 0; ruin[id] = 0;
        host.audio.blip(520 + tool * 26, 0.05, 'triangle', 0.03);
        after();
      }

      function noMoney() {
        hint = '钱不够，先等几个月收税';
        hintT = 2;
        host.audio.blip(140, 0.1, 'square', 0.04);
      }

      function after() {
        route();
        recount();
        dirty = true;
        save();
      }

      /* ---------------- 输入 ---------------- */
      var prevDown = false, lastTile = '', painting = false;

      function tileAt(px, py) {
        if (px < MX || py < MY || px >= MX + MW || py >= MY + MH) return null;
        return { x: Math.floor((px - MX) / T), y: Math.floor((py - MY) / T) };
      }

      function hit(b, px, py) {
        return px >= b.x && py >= b.y && px < b.x + b.w && py < b.y + b.h;
      }

      function onDown(px, py) {
        var j;
        if (hit(SB.pause, px, py)) { speed = 0; return; }
        if (hit(SB.x1, px, py)) { speed = 1; return; }
        if (hit(SB.x2, px, py)) { speed = 2; return; }
        if (hit(SB.layer, px, py)) { layer = (layer + 1) % 3; dirty = true; return; }
        if (hit(SB.fresh, px, py)) { fresh(); return; }

        for (j = 0; j < BTN.length; j++) {
          if (hit(BTN[j], px, py)) {
            tool = j;
            hint = BTN[j].t.n + ' ' + BTN[j].t.c + ' 元';
            hintT = 1.6;
            host.audio.blip(620, 0.04, 'sine', 0.02);
            return;
          }
        }

        var cell = tileAt(px, py);
        if (cell) {
          painting = true;
          lastTile = cell.x + ',' + cell.y;
          place(cell.x, cell.y);
        }
      }

      function onDrag(px, py) {
        if (!painting) return;
        var cell = tileAt(px, py);
        if (!cell) return;
        var key = cell.x + ',' + cell.y;
        if (key === lastTile) return;
        lastTile = key;
        place(cell.x, cell.y);
      }

      function fresh() {
        kind.fill(0); lvl.fill(0); age.fill(0); ruin.fill(0);
        conn.fill(0); poll.fill(0); nearPark.fill(0);
        money = 10000; month = 0; pop = 0; jobs = 0; hap = 72;
        dead = false; speed = 1; acc = 0;
        dirty = true; save();
        hint = '新城开张，先从边缘铺一条路'; hintT = 3;
        host.audio.blip(480, 0.09, 'triangle', 0.04);
      }

      /* ---------------- 更新 ---------------- */
      var t = 0;

      function update(dt) {
        t += dt;
        if (hintT > 0) hintT -= dt;

        if (!dead && speed > 0) {
          acc += dt * speed;
          var step = 1.5;
          while (acc >= step) { acc -= step; tick(); }
        }

        var px = host.pointer.x, py = host.pointer.y;
        var down = host.pointer.down;
        if (down) {
          if (!prevDown) onDown(px, py);
          else onDrag(px, py);
        } else {
          painting = false;
          prevDown = false;
        }
        prevDown = down;
      }

      /* ---------------- 绘制 ---------------- */
      function tileHash(x, y) {
        var h = (x * 73856093) ^ (y * 19349663);
        return ((h >>> 0) % 1000) / 1000;
      }

      function drawMap() {
        var c = mc, x, y, id, k, l, px, py;

        c.clearRect(0, 0, MW, MH);
        c.fillStyle = '#0d1620';
        c.fillRect(0, 0, MW, MH);

        /* 草地底 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            var hv = tileHash(x, y);
            c.fillStyle = hv > 0.5 ? '#131f26' : '#121c23';
            c.fillRect(x * T, y * T, T, T);
          }
        }

        /* 网格 */
        c.strokeStyle = 'rgba(255,255,255,.035)';
        c.lineWidth = 1;
        for (x = 1; x < N; x++) {
          c.beginPath(); c.moveTo(x * T + .5, 0); c.lineTo(x * T + .5, MH); c.stroke();
        }
        for (y = 1; y < N; y++) {
          c.beginPath(); c.moveTo(0, y * T + .5); c.lineTo(MW, y * T + .5); c.stroke();
        }

        /* 四边入口提示 */
        c.strokeStyle = 'rgba(255,214,107,.16)';
        c.lineWidth = 1.6;
        var ea = [4, 12, 20], q;
        for (q = 0; q < 3; q++) {
          var cy2 = (ea[q] + .5) * T, cx2 = (ea[q] + .5) * T;
          c.beginPath(); c.moveTo(2, cy2 - 5); c.lineTo(9, cy2); c.lineTo(2, cy2 + 5); c.stroke();
          c.beginPath(); c.moveTo(MW - 2, cy2 - 5); c.lineTo(MW - 9, cy2); c.lineTo(MW - 2, cy2 + 5); c.stroke();
          c.beginPath(); c.moveTo(cx2 - 5, 2); c.lineTo(cx2, 9); c.lineTo(cx2 + 5, 2); c.stroke();
          c.beginPath(); c.moveTo(cx2 - 5, MH - 2); c.lineTo(cx2, MH - 9); c.lineTo(cx2 + 5, MH - 2); c.stroke();
        }

        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x; k = kind[id]; l = lvl[id];
            px = x * T; py = y * T;
            if (k === EMPTY) {
              if (ruin[id]) {
                c.fillStyle = 'rgba(120,120,120,.18)';
                c.fillRect(px + 5, py + 12, T - 10, 5);
                c.fillRect(px + 8, py + 7, 5, 5);
              }
              continue;
            }
            if (k === ROAD) {
              c.fillStyle = '#333f52';
              c.fillRect(px, py, T, T);
              c.fillStyle = 'rgba(255,255,255,.05)';
              c.fillRect(px, py, T, 1);
              var lr = (x > 0 && kind[id - 1] === ROAD) || (x < N - 1 && kind[id + 1] === ROAD);
              var ud = (y > 0 && kind[id - N] === ROAD) || (y < N - 1 && kind[id + N] === ROAD);
              c.strokeStyle = conn[id] ? 'rgba(255,214,107,.45)' : 'rgba(255,255,255,.10)';
              c.lineWidth = 1.4;
              c.setLineDash([4, 5]);
              c.beginPath();
              if (lr) { c.moveTo(px, py + T / 2); c.lineTo(px + T, py + T / 2); }
              if (ud) { c.moveTo(px + T / 2, py); c.lineTo(px + T / 2, py + T); }
              c.stroke();
              c.setLineDash([]);
              /* 边缘入口标箭头 */
              if (conn[id] && (x === 0 || y === 0 || x === N - 1 || y === N - 1)) {
                c.fillStyle = 'rgba(255,214,107,.75)';
                c.beginPath();
                c.arc(px + T / 2, py + T / 2, 2.4, 0, 6.2832);
                c.fill();
              }
              continue;
            }

            if (k === PARK) {
              c.fillStyle = '#16301f';
              c.fillRect(px + 1, py + 1, T - 2, T - 2);
              var tg = tileHash(x + 7, y + 3);
              c.fillStyle = '#3d9a63';
              c.beginPath(); c.arc(px + 7 + tg * 4, py + 8, 3.6, 0, 6.2832); c.fill();
              c.beginPath(); c.arc(px + 14, py + 15 - tg * 3, 3, 0, 6.2832); c.fill();
              continue;
            }

            if (k === PWR) {
              c.fillStyle = '#241f10';
              c.fillRect(px + 1, py + 1, T - 2, T - 2);
              c.strokeStyle = 'rgba(255,214,107,.85)';
              c.lineWidth = 1.8;
              c.beginPath();
              c.moveTo(px + 12, py + 4); c.lineTo(px + 8, py + 12);
              c.lineTo(px + 13, py + 12); c.lineTo(px + 9, py + 19);
              c.stroke();
              continue;
            }
            if (k === WAT) {
              c.fillStyle = '#0f2a36';
              c.fillRect(px + 1, py + 1, T - 2, T - 2);
              c.strokeStyle = 'rgba(88,200,224,.85)';
              c.lineWidth = 1.6;
              c.beginPath(); c.arc(px + T / 2, py + T / 2, 6, 0, 6.2832); c.stroke();
              c.beginPath(); c.arc(px + T / 2, py + T / 2, 2.6, 0, 6.2832); c.stroke();
              continue;
            }

            /* 建筑类 */
            var p = PAINT[k] || ['#333', '#888'];
            var hgt = k === SCH || k === HOS || k === POL ? 8 : 3 + l * 4;
            if (k === RES && l === 0) hgt = 0;
            if (k === COM && l === 0) hgt = 0;
            if (k === IND && l === 0) hgt = 0;
            if (k === OFF && l === 0) hgt = 0;

            /* 地皮 */
            c.fillStyle = 'rgba(255,255,255,.04)';
            c.fillRect(px + 1, py + 1, T - 2, T - 2);

            if (l === 0 && (k === RES || k === COM || k === IND || k === OFF)) {
              /* 划好但还没盖 */
              c.strokeStyle = 'rgba(255,255,255,.18)';
              c.lineWidth = 1;
              c.setLineDash([3, 3]);
              c.strokeRect(px + 4.5, py + 4.5, T - 9, T - 9);
              c.setLineDash([]);
              continue;
            }

            if (ruin[id]) {
              c.fillStyle = 'rgba(90,90,90,.5)';
              c.fillRect(px + 4, py + 10, T - 8, T - 14);
              c.fillStyle = 'rgba(140,140,140,.5)';
              c.fillRect(px + 6, py + 7, 5, 5);
              c.fillRect(px + 13, py + 9, 4, 4);
              continue;
            }

            /* 影子 */
            c.fillStyle = 'rgba(0,0,0,.35)';
            c.fillRect(px + 4, py + T - 5, T - 8, 4);

            /* 立面上长 */
            c.fillStyle = p[0];
            c.fillRect(px + 3, py + 4, T - 6, T - 7);
            c.fillRect(px + 3, py + 4 - hgt, T - 6, hgt);

            /* 屋顶 */
            c.fillStyle = p[1];
            c.fillRect(px + 3, py + 3 - hgt, T - 6, 4);

            /* 窗户 */
            if (l >= 2 && hgt > 6) {
              c.fillStyle = 'rgba(255,240,200,.55)';
              c.fillRect(px + 7, py + 6 - hgt, 2, 2);
              c.fillRect(px + 13, py + 6 - hgt, 2, 2);
            }

            /* 衰败压暗 */
            if (age[id] > 60) {
              c.fillStyle = 'rgba(20,20,20,' + Math.min(0.45, (age[id] - 60) / 120) + ')';
              c.fillRect(px + 3, py + 3 - hgt, T - 6, T - 4 + hgt);
            }
          }
        }

        /* 图层 */
        if (layer === 1) {
          for (y = 0; y < N; y++) {
            for (x = 0; x < N; x++) {
              id = y * N + x;
              if (kind[id] === EMPTY || kind[id] === ROAD || kind[id] === PWR) continue;
              if (pwrSup < pwrNeed) {
                c.fillStyle = 'rgba(255,92,138,.18)';
                c.fillRect(x * T, y * T, T, T);
              } else {
                c.fillStyle = 'rgba(255,214,107,.10)';
                c.fillRect(x * T, y * T, T, T);
              }
            }
          }
        } else if (layer === 2) {
          for (y = 0; y < N; y++) {
            for (x = 0; x < N; x++) {
              var pv = poll[y * N + x];
              if (pv < 0.05) continue;
              c.fillStyle = 'rgba(160,90,220,' + Math.min(0.42, pv * 0.3) + ')';
              c.fillRect(x * T, y * T, T, T);
            }
          }
        }
        dirty = false;
      }

      function bar(x, y, w, h, v, col) {
        ctx.fillStyle = 'rgba(255,255,255,.09)';
        Q.rr(ctx, x, y, w, h, h / 2); ctx.fill();
        ctx.fillStyle = col;
        Q.rr(ctx, x, y, Math.max(2, w * Q.clamp(v, 0, 1)), h, h / 2); ctx.fill();
      }

      function drawUI() {
        var c = ctx, i;

        /* 顶部 */
        Q.text(c, '¥ ' + Math.round(money).toLocaleString('en-US'), 22, 40, 30,
          money < 0 ? '#ff8fa8' : '#eaf6ff', 'left', 800);
        Q.text(c, '人口 ' + pop + ' · 岗位 ' + jobs, 22, 70, 12, '#7f8ea3', 'left', 500);
        Q.text(c, '第 ' + month + ' 月', 518, 40, 13, '#8b9bb0', 'right', 600);
        var net = income - expense;
        Q.text(c, (net >= 0 ? '+' : '') + Math.round(net) + ' / 月', 518, 70, 12,
          net >= 0 ? '#4fbf7d' : '#ff8fa8', 'right', 500);

        /* 地图外框 */
        c.strokeStyle = 'rgba(255,255,255,.08)';
        c.lineWidth = 1;
        c.strokeRect(MX - .5, MY - .5, MW + 1, MH + 1);

        /* 电 / 水 */
        var pr2 = Math.round(pwrNeed), ps2 = Math.round(pwrSup);
        var wr2 = Math.round(watNeed), ws2 = Math.round(watSup);
        Q.text(c, '电', 6, 638, 10, '#8b9bb0', 'left', 600);
        bar(20, 630, 130, 12, pwrSup ? pwrNeed / pwrSup : (pwrNeed ? 2 : 0),
          pwrSup >= pwrNeed ? '#ffd66b' : '#ff5c8a');
        Q.text(c, pr2 + ' / ' + ps2, 85, 636, 8.5, ps2 > 0 ? '#10161d' : '#8b9bb0', 'center', 700);
        Q.text(c, '水', 166, 638, 10, '#8b9bb0', 'left', 600);
        bar(180, 630, 130, 12, watSup ? watNeed / watSup : (watNeed ? 2 : 0),
          watSup >= watNeed ? '#58c8e0' : '#ff5c8a');
        Q.text(c, wr2 + ' / ' + ws2, 245, 636, 8.5, ws2 > 0 ? '#10161d' : '#8b9bb0', 'center', 700);

        /* RCI */
        var bars = [
          ['住', dR, '#4fbf7d'], ['商', dC, '#5a90cf'], ['工', dI, '#b08b3a']
        ];
        for (i = 0; i < 3; i++) {
          Q.text(c, bars[i][0], 8 + i * 34, 670, 10, '#7f8ea3', 'left', 500);
          bar(24 + i * 34, 665, 14, 12, (bars[i][1] + 1) / 2, bars[i][2]);
        }
        Q.text(c, '满意度 ' + Math.round(hap), 118, 671, 11,
          hap > 60 ? '#8b9bb0' : '#ff8fa8', 'left', 500);

        /* 速度 */
        var sp = [[SB.pause, 'Ⅱ', speed === 0], [SB.x1, '1×', speed === 1],
          [SB.x2, '2×', speed === 2]];
        for (i = 0; i < 3; i++) {
          var b = sp[i][0];
          Q.panel(c, b.x, b.y, b.w, b.h, 7,
            sp[i][2] ? 'rgba(79,191,125,.22)' : 'rgba(255,255,255,.05)',
            sp[i][2] ? 'rgba(79,191,125,.5)' : 'rgba(255,255,255,.08)');
          Q.text(c, sp[i][1], b.x + b.w / 2, b.y + b.h / 2, 11,
            sp[i][2] ? '#8ff0bb' : '#7f8ea3', 'center', 600);
        }
        Q.panel(c, SB.layer.x, SB.layer.y, SB.layer.w, SB.layer.h, 7,
          layer ? 'rgba(160,90,220,.2)' : 'rgba(255,255,255,.05)',
          'rgba(255,255,255,.08)');
        Q.text(c, layer === 0 ? '图层' : (layer === 1 ? '电力' : '污染'),
          SB.layer.x + SB.layer.w / 2, SB.layer.y + SB.layer.h / 2, 11,
          layer ? '#c9a8ff' : '#7f8ea3', 'center', 600);

        /* 提示 */
        if (hintT > 0) {
          c.globalAlpha = Math.min(1, hintT * 1.6);
          Q.text(c, hint, 270, 690, 10.5, '#9fb0c6', 'left', 400);
          c.globalAlpha = 1;
        }

        /* 工具栏 */
        for (i = 0; i < BTN.length; i++) {
          var bt = BTN[i], tl = bt.t;
          var on = tool === i;
          var locked = tl.need && pop < tl.need;
          Q.panel(c, bt.x, bt.y, bt.w, bt.h, 10,
            on ? 'rgba(79,191,125,.16)' : 'rgba(255,255,255,.035)',
            on ? 'rgba(79,191,125,.55)' : 'rgba(255,255,255,.07)');
          drawToolIcon(c, tl.k, bt.x + 22, bt.y + 34, on ? 1 : 0.72);
          Q.text(c, tl.n, bt.x + 44, bt.y + 26, 13,
            locked ? '#4d5a70' : (on ? '#eaf6ff' : '#b9c7d8'), 'left', 600);
          Q.text(c, locked ? ('人口 ' + tl.need) : (tl.c + ' 元'), bt.x + 44, bt.y + 46, 10,
            locked ? '#7a5cff' : '#5d6c82', 'left', 400);
        }

        /* 底部 */
        Q.text(c, '拖动可以连片划地 · 路要接到地图边缘', 22, 946, 10, '#3f4b5f', 'left', 400);
        Q.panel(c, SB.fresh.x, SB.fresh.y, SB.fresh.w, SB.fresh.h, 6,
          'rgba(255,92,138,.1)', 'rgba(255,92,138,.25)');
        Q.text(c, '重开新城', SB.fresh.x + SB.fresh.w / 2, SB.fresh.y + SB.fresh.h / 2,
          9.5, '#ff8fa8', 'center', 500);
      }

      function drawToolIcon(c, k, cx, cy, a) {
        c.globalAlpha = a;
        if (k === ROAD) {
          c.fillStyle = '#2a3442';
          c.fillRect(cx - 9, cy - 5, 18, 10);
          c.strokeStyle = '#ffd66b';
          c.lineWidth = 1.4;
          c.setLineDash([3, 3]);
          c.beginPath(); c.moveTo(cx - 9, cy); c.lineTo(cx + 9, cy); c.stroke();
          c.setLineDash([]);
        } else if (k === BULL) {
          c.strokeStyle = '#ff8fa8';
          c.lineWidth = 1.6;
          c.beginPath(); c.arc(cx, cy - 1, 6, 0, 6.2832); c.stroke();
          c.beginPath(); c.moveTo(cx - 5, cy + 8); c.lineTo(cx + 5, cy - 6); c.stroke();
        } else if (k === PARK) {
          c.fillStyle = '#3d9a63';
          c.beginPath(); c.arc(cx - 4, cy + 2, 5, 0, 6.2832); c.fill();
          c.beginPath(); c.arc(cx + 5, cy - 2, 6, 0, 6.2832); c.fill();
        } else if (k === PWR) {
          c.strokeStyle = '#ffd66b';
          c.lineWidth = 1.8;
          c.beginPath();
          c.moveTo(cx + 2, cy - 8); c.lineTo(cx - 4, cy + 1);
          c.lineTo(cx + 1, cy + 1); c.lineTo(cx - 3, cy + 9);
          c.stroke();
        } else if (k === WAT) {
          c.strokeStyle = '#58c8e0';
          c.lineWidth = 1.6;
          c.beginPath(); c.arc(cx, cy, 7, 0, 6.2832); c.stroke();
          c.beginPath(); c.arc(cx, cy, 3, 0, 6.2832); c.stroke();
        } else {
          var p = PAINT[k] || ['#333', '#888'];
          c.fillStyle = p[0];
          c.fillRect(cx - 8, cy - 4, 16, 12);
          c.fillStyle = p[1];
          c.fillRect(cx - 8, cy - 10, 16, 7);
        }
        c.globalAlpha = 1;
      }

      function render(c) {
        if (dirty) drawMap();
        c.drawImage(map, MX, MY);
        drawUI();

        /* 手指落点高亮 */
        if (host.pointer.down) {
          var cell = tileAt(host.pointer.x, host.pointer.y);
          if (cell) {
            c.strokeStyle = 'rgba(234,246,255,.65)';
            c.lineWidth = 1.5;
            c.strokeRect(MX + cell.x * T + .5, MY + cell.y * T + .5, T - 1, T - 1);
          }
        }
      }

      /* ---------------- 启动 ---------------- */
      var loaded = load();
      route();
      recount();
      if (!loaded) {
        hint = '先从地图边缘铺一条路，路边的地才能开发';
        hintT = 8;
      } else {
        hint = '接着上次的城，第 ' + month + ' 月';
        hintT = 4;
      }

      return {
        update: update,
        render: render,
        destroy: function () { save(); }
      };
    }
  });
})();
