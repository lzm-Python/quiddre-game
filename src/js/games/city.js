/* 城语 1.1.5 — 48×48 的城市：地价、通勤、覆盖、高密度 */
(function () {
  'use strict';
  var Q = window.Q;

  var N = 48, T = 22;                       /* 48×48 格，一格 22px */
  var VX = 6, VY = 88, VW = 528, VH = 516;  /* 视口（相机窗口） */
  var MW = N * T, MH = N * T;

  var EMPTY = 0, ROAD = 1, RES = 2, COM = 3, IND = 4, OFF = 5, PARK = 6,
    PWR = 7, WAT = 8, SCH = 9, HOS = 10, POL = 11, RESH = 12, COMH = 13, AVE = 14;
  var BULL = 99, HAND = 98;

  /* 每级容量：低密度三层，高密度四层 */
  var POP = {};
  POP[RES] = [0, 12, 26, 44];
  POP[RESH] = [0, 45, 100, 170, 260];
  var JC = {};
  JC[COM] = [0, 6, 14, 24];
  JC[COMH] = [0, 24, 55, 95, 150];
  var JI = [0, 7, 15, 26];
  var JO = [0, 10, 20, 34, 50];
  var MAXLV = {};
  MAXLV[RES] = 3; MAXLV[COM] = 3; MAXLV[IND] = 3; MAXLV[OFF] = 4;
  MAXLV[RESH] = 4; MAXLV[COMH] = 4;

  /* 服务覆盖半径 */
  var RAD = {};
  RAD[PARK] = 4; RAD[SCH] = 6; RAD[HOS] = 9; RAD[POL] = 7;

  var TOOLS = [
    { k: ROAD, n: '路', c: 12 },
    { k: AVE, n: '大道', c: 30 },
    { k: RES, n: '住宅', c: 70 },
    { k: COM, n: '商业', c: 80 },
    { k: IND, n: '工业', c: 100 },
    { k: OFF, n: '办公', c: 150, need: 600 },
    { k: RESH, n: '高层宅', c: 220, need: 1200 },
    { k: COMH, n: '高楼商', c: 260, need: 1200 },
    { k: PARK, n: '公园', c: 160 },
    { k: PWR, n: '电站', c: 900 },
    { k: WAT, n: '水塔', c: 500 },
    { k: SCH, n: '学校', c: 800, need: 300 },
    { k: HOS, n: '医院', c: 1400, need: 900 },
    { k: POL, n: '警局', c: 700, need: 500 },
    { k: BULL, n: '拆除', c: 15 },
    { k: HAND, n: '移动', c: 0 }
  ];

  var SAVE_KEY = 'quiddre.game.city.v2';

  var PAINT = {};
  PAINT[RES] = ['#27543c', '#4aa273'];
  PAINT[RESH] = ['#1f4a37', '#57bd8a'];
  PAINT[COM] = ['#26456b', '#5a90cf'];
  PAINT[COMH] = ['#1e3c66', '#6fa4e6'];
  PAINT[IND] = ['#5c4a20', '#b08b3a'];
  PAINT[OFF] = ['#3a3163', '#7a68cc'];
  PAINT[PARK] = ['#1e4534', '#4fbf7d'];
  PAINT[PWR] = ['#4a3a1a', '#ffd66b'];
  PAINT[WAT] = ['#1b3f52', '#58c8e0'];
  PAINT[SCH] = ['#1f4f4b', '#46c2b4'];
  PAINT[HOS] = ['#4d2029', '#e0708c'];
  PAINT[POL] = ['#1f3350', '#6d9ad8'];

  function isRes(k) { return k === RES || k === RESH; }
  function isCom(k) { return k === COM || k === COMH; }
  function isJobK(k) { return k === COM || k === COMH || k === IND || k === OFF; }
  function isZone(k) { return k === RES || k === RESH || k === COM || k === COMH || k === IND || k === OFF; }
  function isRoad(k) { return k === ROAD || k === AVE; }

  Q.add({
    id: 'city',
    name: '城语',
    tag: '经营',
    accent: '#4fbf7d',
    desc: '48×48 的大城：接路、划地、拉服务，看它长到一万五千人',
    icon: function (c, w, h) {
      var i, j;
      c.fillStyle = 'rgba(79,191,125,.08)';
      c.fillRect(0, h * 0.56, w, h * 0.44);
      c.strokeStyle = 'rgba(255,214,107,.30)';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(w * 0.08, h * 0.86); c.lineTo(w * 0.54, h * 0.86);
      c.lineTo(w * 0.54, h * 0.62); c.lineTo(w * 0.94, h * 0.62);
      c.stroke();
      c.strokeStyle = 'rgba(255,214,107,.55)';
      c.lineWidth = 1;
      c.setLineDash([6, 6]);
      c.beginPath();
      c.moveTo(w * 0.08, h * 0.86); c.lineTo(w * 0.54, h * 0.86);
      c.lineTo(w * 0.54, h * 0.62); c.lineTo(w * 0.94, h * 0.62);
      c.stroke();
      c.setLineDash([]);
      var bs = [
        [0.10, 30, 30, 'rgba(79,191,125,.85)'],
        [0.21, 46, 22, 'rgba(87,189,138,.8)'],
        [0.30, 34, 26, 'rgba(90,144,207,.8)'],
        [0.40, 58, 28, 'rgba(122,104,204,.75)'],
        [0.51, 40, 22, 'rgba(176,139,58,.7)'],
        [0.60, 30, 30, 'rgba(79,191,125,.6)'],
        [0.71, 50, 24, 'rgba(111,164,230,.6)'],
        [0.83, 36, 26, 'rgba(176,139,58,.5)']
      ];
      var foot = h * 0.84;
      for (i = 0; i < bs.length; i++) {
        var b = bs[i];
        c.fillStyle = b[3];
        c.fillRect(w * b[0], foot - b[2], b[1], b[2]);
        c.fillStyle = 'rgba(255,255,255,.14)';
        for (j = 0; j < 3; j++) c.fillRect(w * b[0] + 5 + j * 7, foot - b[2] + 5, 2.5, 2.5);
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
      var conn = new Uint8Array(n);
      var poll = new Float32Array(n);
      var landv = new Float32Array(n);
      var rdist = new Float32Array(n);
      var covP = new Uint8Array(n), covS = new Uint8Array(n),
        covH = new Uint8Array(n), covO = new Uint8Array(n);
      var commute = new Float32Array(n);

      var money = 25000, month = 0, speed = 1, acc = 0, tax = 1;
      var pop = 0, jobs = 0, jobsC = 0, jobsI = 0, jobsO = 0;
      var hap = 70, unemp = 0, avgLV = 0, avgComm = 0;
      var pwrNeed = 0, pwrSup = 0, watNeed = 0, watSup = 0;
      var dR = 0.5, dC = 0.3, dI = 0.4, dO = -1;
      var income = 0, expense = 0;
      var dead = false, layer = 0, tool = 0;
      var camX = (MW - VW) / 2, camY = (MH - VH) / 2;
      var hint = '先点“移动”拖地图看一看，再挑“路”从边缘铺进城', hintT = 9;
      var dirty = true;

      /* ---------------- 按钮布局 ---------------- */
      var BTN = [], i;
      for (i = 0; i < TOOLS.length; i++) {
        var col = i % 4, row = Math.floor(i / 4);
        BTN.push({ x: 5 + col * 133, y: 688 + row * 62, w: 126, h: 56, t: TOOLS[i] });
      }
      var SB = {
        pause: { x: 336, y: 610, w: 32, h: 24 },
        x1: { x: 372, y: 610, w: 32, h: 24 },
        x2: { x: 408, y: 610, w: 32, h: 24 },
        layer: { x: 448, y: 610, w: 86, h: 24 },
        tax: { x: 448, y: 642, w: 86, h: 26 },
        fresh: { x: 466, y: 932, w: 68, h: 20 }
      };
      var MM = { x: VX + VW - 92, y: VY + 8, s: 84 };

      var mm = document.createElement('canvas');
      mm.width = MM.s; mm.height = MM.s;
      var mc = mm.getContext('2d');

      /* 视口缓冲：只有脏了或相机移动才重画 */
      var vc = document.createElement('canvas');
      vc.width = VW; vc.height = VH;
      var vx = vc.getContext('2d');
      var vDirty = true;

      /* ---------------- 存档 ---------------- */
      function save() {
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify({
            v: 2, k: Array.prototype.slice.call(kind), l: Array.prototype.slice.call(lvl),
            a: Array.prototype.slice.call(age), r: Array.prototype.slice.call(ruin),
            m: money, t: month, x: Math.round(camX), y: Math.round(camY), tx: tax
          }));
        } catch (e) {}
      }

      function load() {
        try {
          var raw = localStorage.getItem(SAVE_KEY);
          if (!raw) return false;
          var o = JSON.parse(raw);
          if (!o || o.v !== 2 || !o.k || o.k.length !== n) return false;
          for (var j = 0; j < n; j++) {
            kind[j] = o.k[j] | 0; lvl[j] = o.l[j] | 0;
            age[j] = o.a[j] | 0; ruin[j] = o.r[j] | 0;
          }
          money = isFinite(o.m) ? o.m : 25000;
          month = o.t | 0;
          tax = o.tx | 0;
          if (isFinite(o.x)) camX = o.x;
          if (isFinite(o.y)) camY = o.y;
          return true;
        } catch (e) { return false; }
      }

      /* ---------------- 路网连通 ---------------- */
      function route() {
        conn.fill(0);
        var q = [], head = 0, x, y, id, t2;
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            if (x !== 0 && y !== 0 && x !== N - 1 && y !== N - 1) continue;
            id = y * N + x;
            if (isRoad(kind[id])) { conn[id] = 1; q.push(id); }
          }
        }
        while (head < q.length) {
          id = q[head++];
          x = id % N; y = (id / N) | 0;
          if (x > 0) { t2 = id - 1; if (!conn[t2] && isRoad(kind[t2])) { conn[t2] = 1; q.push(t2); } }
          if (x < N - 1) { t2 = id + 1; if (!conn[t2] && isRoad(kind[t2])) { conn[t2] = 1; q.push(t2); } }
          if (y > 0) { t2 = id - N; if (!conn[t2] && isRoad(kind[t2])) { conn[t2] = 1; q.push(t2); } }
          if (y < N - 1) { t2 = id + N; if (!conn[t2] && isRoad(kind[t2])) { conn[t2] = 1; q.push(t2); } }
        }
      }

      /* ---------------- 通勤距离（路网加权最短路） ---------------- */
      function commuteField() {
        var INF = 99999, W = 5, maxUnits = 600;
        var buckets = [], b, u, id, x, y, nd, t2, nb;
        for (b = 0; b <= maxUnits; b++) buckets.push(null);
        for (u = 0; u < n; u++) rdist[u] = INF;

        /* 起点：所有已建成商业/工业/办公旁的路 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            if (!isJobK(kind[id]) || lvl[id] === 0) continue;
            if (x > 0 && isRoad(kind[id - 1])) push(id - 1, 0);
            if (x < N - 1 && isRoad(kind[id + 1])) push(id + 1, 0);
            if (y > 0 && isRoad(kind[id - N])) push(id - N, 0);
            if (y < N - 1 && isRoad(kind[id + N])) push(id + N, 0);
          }
        }
        function push(t, d) {
          if (rdist[t] <= d) return;
          rdist[t] = d;
          if (!buckets[d]) buckets[d] = [];
          buckets[d].push(t);
        }
        for (b = 0; b <= maxUnits; b++) {
          var list = buckets[b];
          if (!list) continue;
          for (u = 0; u < list.length; u++) {
            id = list[u];
            if (rdist[id] < b) continue;
            x = id % N; y = (id / N) | 0;
            /* 四邻 */
            for (nb = 0; nb < 4; nb++) {
              if (nb === 0) { if (x === 0) continue; t2 = id - 1; }
              else if (nb === 1) { if (x === N - 1) continue; t2 = id + 1; }
              else if (nb === 2) { if (y === 0) continue; t2 = id - N; }
              else { if (y === N - 1) continue; t2 = id + N; }
              if (!conn[t2] || !isRoad(kind[t2])) continue;
              nd = b + (kind[t2] === AVE ? 3 : W);
              if (nd < rdist[t2] && nd <= maxUnits) push(t2, nd);
            }
          }
        }
      }

      /* ---------------- 统计 + 地价 ---------------- */
      function recount() {
        var p = 0, jC = 0, jI = 0, jO = 0, pr = 0, wr = 0, ps = 0, ws = 0;
        var parkT = 0, scN = 0, hsN = 0, poN = 0, rd = 0, av = 0, pw = 0, wt = 0;
        var x, y, id, k, l;

        poll.fill(0);
        covP.fill(0); covS.fill(0); covH.fill(0); covO.fill(0);

        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            k = kind[id]; l = lvl[id];
            if (k === EMPTY) continue;
            if (isRes(k)) { p += POP[k][l]; pr += 1 + l * 0.5; wr += 1 + l * 0.4; }
            else if (isCom(k)) { jC += JC[k][l]; pr += 1.2; wr += 1.2; }
            else if (k === IND) { jI += JI[l]; pr += 1.6; wr += 1.8; }
            else if (k === OFF) { jO += JO[l]; pr += 2; wr += 2; }
            else if (k === PARK) { parkT++; wr += 0.3; }
            else if (k === PWR) { ps += 800; pw++; }
            else if (k === WAT) { ws += 700; wt++; }
            else if (k === SCH) { pr += 3; wr += 3; scN++; }
            else if (k === HOS) { pr += 5; wr += 5; hsN++; }
            else if (k === POL) { pr += 1.5; wr += 1.5; poN++; }
            else if (k === ROAD) rd++;
            else if (k === AVE) av++;
          }
        }

        /* 污染：工业扩散 4 格 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            if (kind[id] !== IND) continue;
            var s = 0.5 + lvl[id] * 0.2;
            for (var dy = -4; dy <= 4; dy++) {
              for (var dx = -4; dx <= 4; dx++) {
                var d = Math.abs(dx) + Math.abs(dy);
                if (d > 4) continue;
                var nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
                poll[ny * N + nx] += s * (1 - d / 5);
              }
            }
          }
        }

        /* 服务覆盖 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            var kk = kind[id];
            if (kk !== PARK && kk !== SCH && kk !== HOS && kk !== POL) continue;
            var r = RAD[kk];
            var arr = kk === PARK ? covP : (kk === SCH ? covS : (kk === HOS ? covH : covO));
            for (var dy2 = -r; dy2 <= r; dy2++) {
              for (var dx2 = -r; dx2 <= r; dx2++) {
                if (Math.abs(dx2) + Math.abs(dy2) > r) continue;
                var nx2 = x + dx2, ny2 = y + dy2;
                if (nx2 < 0 || ny2 < 0 || nx2 >= N || ny2 >= N) continue;
                arr[ny2 * N + nx2] = Math.min(2, arr[ny2 * N + nx2] + 1);
              }
            }
          }
        }

        /* 地价 */
        var lvSum = 0, lvN = 0, cmSum = 0, cmN = 0;
        for (id = 0; id < n; id++) {
          var lv = 0.26
            + 0.15 * covP[id] + 0.17 * covS[id] + 0.19 * covH[id] + 0.12 * covO[id]
            - 0.34 * Math.min(1.2, poll[id]);
          if (ps < pr) lv -= 0.06;
          if (ws < wr) lv -= 0.05;
          landv[id] = Q.clamp(lv, 0.02, 1);
          lvSum += landv[id]; lvN++;
        }
        avgLV = lvN ? lvSum / lvN : 0;

        pop = p; jobs = jC + jI + jO; jobsC = jC; jobsI = jI; jobsO = jO;
        pwrNeed = pr; pwrSup = ps; watNeed = wr; watSup = ws;

        var workers = Math.round(p * 0.55);
        unemp = (workers > 0 && jobs < workers) ? 1 - jobs / workers : 0;

        /* 通勤：住宅到最近岗位的路程（格） */
        commuteField();
        for (id = 0; id < n; id++) {
          if (!isRes(kind[id]) || lvl[id] === 0) { commute[id] = 0; continue; }
          x = id % N; y = (id / N) | 0;
          var best = 999;
          for (var dy3 = -2; dy3 <= 2; dy3++) {
            for (var dx3 = -2; dx3 <= 2; dx3++) {
              if (Math.abs(dx3) + Math.abs(dy3) > 2) continue;
              var nx3 = x + dx3, ny3 = y + dy3;
              if (nx3 < 0 || ny3 < 0 || nx3 >= N || ny3 >= N) continue;
              var j2 = ny3 * N + nx3;
              if (isRoad(kind[j2]) && conn[j2] && rdist[j2] < 9999) {
                var d4 = rdist[j2] / 5 + Math.abs(dx3) + Math.abs(dy3);
                if (d4 < best) best = d4;
              }
            }
          }
          commute[id] = best > 900 ? 0 : best;   /* 还没岗位时算 0，不惩罚 */
          if (commute[id] > 0) { cmSum += commute[id]; cmN++; }
        }
        avgComm = cmN ? cmSum / cmN : 0;

        hap = 50 + avgLV * 40 - unemp * 32
          + (tax === 0 ? 8 : (tax === 2 ? -14 : 0))
          - (ps < pr ? 12 : 0) - (ws < wr ? 8 : 0);
        hap = Q.clamp(hap, 5, 100);

        dR = Q.clamp(0.30 + (jobs - workers * 0.8) / Math.max(30, workers * 1.2), -1, 1);
        dC = Q.clamp((p * 0.25 + 6 - jC) / Math.max(20, p * 0.10), -1, 0.95);
        dI = Q.clamp((p * 0.30 + 10 - jI) / Math.max(20, p * 0.12), -1, 0.9);
        dO = p < 600 ? -1 : Q.clamp((p * 0.10 + 6 - jO) / Math.max(12, p * 0.06), -1, 0.8);

        income = (p * 1.1 + jobs * 0.7) * (tax === 0 ? 0.8 : (tax === 2 ? 1.3 : 1));
        expense = rd * 0.7 + av * 1.2 + pw * 34 + wt * 16
          + scN * 70 + hsN * 120 + poN * 48 + parkT * 6;
      }

      /* ---------------- 月度 ---------------- */
      function tick() {
        month++;
        recount();

        var hapF = 0.45 + hap / 150;
        var util = (pwrSup >= pwrNeed ? 1 : (pwrSup >= pwrNeed * 0.6 ? 0.6 : 0.32)) *
          (watSup >= watNeed ? 1 : (watSup >= watNeed * 0.6 ? 0.7 : 0.4));
        var x, y, id, k, l;

        /* 该地块能长到几层：由地价决定 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            k = kind[id]; l = lvl[id];
            if (!isZone(k)) continue;

            var cap = Math.min(MAXLV[k], 1 + Math.floor(landv[id] * 4.2));

            if (ruin[id]) continue;
            if (!roadNear(x, y)) continue;
            if (isRes(k) && poll[id] > 0.9) continue;

            if (l === 0) {
              if (cap < 1) continue;
              var d = (k === RES || k === RESH) ? dR : (isCom(k) ? dC : (k === IND ? dI : dO));
              if (d <= 0) continue;
              var cm = commute[id];
              var cf = cm <= 0 ? 1 : Q.clamp(1 - (cm - 24) / 46, 0.2, 1);
              if (Math.random() < 0.85 * d * util * hapF * cf) { lvl[id] = 1; age[id] = 0; dirty = true; }
              continue;
            }

            age[id]++;
            if (l > cap) {
              if (Math.random() < 0.22) { lvl[id] = l - 1; age[id] = 0; dirty = true; }
              continue;
            }
            if (l < cap && age[id] > 4) {
              var d2 = (k === RES || k === RESH) ? dR : (isCom(k) ? dC : (k === IND ? dI : dO));
              var cm2 = commute[id];
              var cf2 = cm2 <= 0 ? 1 : Q.clamp(1 - (cm2 - 24) / 46, 0.2, 1);
              if (d2 > 0.1 && Math.random() < 0.22 * d2 * util * hapF * cf2) { lvl[id]++; dirty = true; }
            }
            var limit = 120 + l * 30;
            if (age[id] > limit) {
              var ch = 0.04 + (poll[id] > 0.6 ? 0.05 : 0) - (covP[id] ? 0.02 : 0);
              if (Math.random() < ch) {
                age[id] = 0;
                lvl[id] = lvl[id] > 1 ? lvl[id] - 1 : 0;
                dirty = true;
              }
            }
          }
        }

        money += income - expense;
        recount();
        dirty = true;
        save();

        if (money < -12000) end('资金见底，城市停摆');
        else if (pop >= 15000) end('一万五千人，这座城立住了');
      }

      function end(note) {
        if (dead) return;
        dead = true;
        try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
        host.audio.blip(120, 0.5, 'sawtooth', 0.07);
        host.gameOver(pop, note);
      }

      function roadNear(x, y) {
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            if (Math.abs(dx) + Math.abs(dy) > 2) continue;
            var nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
            var id = ny * N + nx;
            if (isRoad(kind[id]) && conn[id]) return true;
          }
        }
        return false;
      }

      /* ---------------- 放置 ---------------- */
      function place(tx, ty) {
        if (dead) return;
        if (tx < 0 || ty < 0 || tx >= N || ty >= N) return;
        var id = ty * N + tx;
        var t = TOOLS[tool];
        if (!t) return;

        if (t.k === HAND) return;

        if (t.need && pop < t.need) {
          hint = '人口到 ' + t.need + ' 才能建' + t.n; hintT = 2.4;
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

        if (isRoad(t.k)) {
          if (kind[id] === t.k) return;
          if (money < t.c) { noMoney(); return; }
          money -= t.c;
          kind[id] = t.k; lvl[id] = 0; age[id] = 0; ruin[id] = 0;
          host.audio.blip(360, 0.05, 'square', 0.03);
          after();
          return;
        }

        var clear = 0;
        if (kind[id] !== EMPTY) {
          if (isRoad(kind[id])) { hint = '先拆掉这段路'; hintT = 2; return; }
          return;
        }
        if (ruin[id]) clear = 15;
        if (money < t.c + clear) { noMoney(); return; }
        money -= t.c + clear;
        kind[id] = t.k;
        lvl[id] = isZone(t.k) ? 0 : 1;
        age[id] = 0; ruin[id] = 0;
        host.audio.blip(520 + (tool % 8) * 26, 0.05, 'triangle', 0.03);
        after();
      }

      function noMoney() {
        hint = '钱不够，先等几个月收税'; hintT = 2;
        host.audio.blip(140, 0.1, 'square', 0.04);
      }

      function after() { route(); recount(); dirty = true; save(); }

      /* ---------------- 坐标 ---------------- */
      function tileAt(px, py) {
        if (px < VX || py < VY || px >= VX + VW || py >= VY + VH) return null;
        var x = Math.floor((px - VX + camX) / T);
        var y = Math.floor((py - VY + camY) / T);
        if (x < 0 || y < 0 || x >= N || y >= N) return null;
        return { x: x, y: y };
      }

      function clampCam() {
        camX = Q.clamp(camX, 0, Math.max(0, MW - VW));
        camY = Q.clamp(camY, 0, Math.max(0, MH - VH));
      }

      /* ---------------- 输入 ---------------- */
      var prevDown = false, lastTile = '', painting = false;
      var panning = false, lastPX = 0, lastPY = 0;

      function hit(b, px, py) {
        return px >= b.x && py >= b.y && px < b.x + b.w && py < b.y + b.h;
      }

      function onDown(px, py) {
        var j;
        if (hit(SB.pause, px, py)) { speed = 0; return; }
        if (hit(SB.x1, px, py)) { speed = 1; return; }
        if (hit(SB.x2, px, py)) { speed = 2; return; }
        if (hit(SB.layer, px, py)) { layer = (layer + 1) % 4; dirty = true; return; }
        if (hit(SB.tax, px, py)) {
          tax = (tax + 1) % 3;
          hint = '税率：' + ['低', '中', '高'][tax]; hintT = 1.6;
          dirty = true; recount(); return;
        }
        if (hit(SB.fresh, px, py)) { fresh(); return; }

        if (px >= MM.x && py >= MM.y && px < MM.x + MM.s && py < MM.y + MM.s) {
          var fx = (px - MM.x) / MM.s, fy = (py - MM.y) / MM.s;
          camX = Q.clamp(fx * MW - VW / 2, 0, MW - VW);
          camY = Q.clamp(fy * MH - VH / 2, 0, MH - VH);
          vDirty = true;
          return;
        }

        for (j = 0; j < BTN.length; j++) {
          if (hit(BTN[j], px, py)) {
            tool = j;
            hint = BTN[j].t.k === HAND ? '拖动地图' : (BTN[j].t.n + ' ' + BTN[j].t.c + ' 元');
            hintT = 1.6;
            host.audio.blip(620, 0.04, 'sine', 0.02);
            return;
          }
        }

        var t = TOOLS[tool];
        if (t && t.k === HAND) {
          panning = true; lastPX = px; lastPY = py;
          return;
        }

        var cell = tileAt(px, py);
        if (cell) {
          painting = true;
          lastTile = cell.x + ',' + cell.y;
          place(cell.x, cell.y);
        }
      }

      function onDrag(px, py) {
        if (panning) {
          camX -= px - lastPX;
          camY -= py - lastPY;
          vDirty = true;
          clampCam();
          lastPX = px; lastPY = py;
          return;
        }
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
        conn.fill(0); poll.fill(0); landv.fill(0); rdist.fill(0);
        money = 25000; month = 0; pop = 0; jobs = 0; hap = 70;
        dead = false; speed = 1; acc = 0; tax = 1;
        camX = (MW - VW) / 2; camY = (MH - VH) / 2;
        dirty = true; save();
        hint = '新城开张，先从地图边缘接一条路进来'; hintT = 4;
        host.audio.blip(480, 0.09, 'triangle', 0.04);
      }

      /* ---------------- 更新 ---------------- */
      function update(dt) {
        if (hintT > 0) hintT -= dt;

        if (!dead && speed > 0) {
          acc += dt * speed;
          while (acc >= 1.5) { acc -= 1.5; tick(); }
        }

        var px = host.pointer.x, py = host.pointer.y, down = host.pointer.down;
        if (down) {
          if (!prevDown) onDown(px, py);
          else onDrag(px, py);
        } else {
          painting = false; panning = false;
        }
        prevDown = down;
      }

      /* ---------------- 绘制 ---------------- */
      function tileHash(x, y) {
        var h = (x * 73856093) ^ (y * 19349663);
        return ((h >>> 0) % 1000) / 1000;
      }

      function drawMinimap() {
        var s = MM.s / N;
        mc.clearRect(0, 0, MM.s, MM.s);
        mc.fillStyle = '#0a1118';
        mc.fillRect(0, 0, MM.s, MM.s);
        for (var y = 0; y < N; y++) {
          for (var x = 0; x < N; x++) {
            var id = y * N + x, k = kind[id];
            if (k === EMPTY) {
              if (ruin[id]) { mc.fillStyle = '#4a4a4a'; }
              else continue;
            } else if (isRoad(k)) mc.fillStyle = k === AVE ? '#8c7a3a' : '#5a6472';
            else if (k === RES || k === RESH) mc.fillStyle = '#3f9a6a';
            else if (k === COM || k === COMH) mc.fillStyle = '#4f86c6';
            else if (k === IND) mc.fillStyle = '#a58536';
            else if (k === OFF) mc.fillStyle = '#6c5bb8';
            else if (k === PARK) mc.fillStyle = '#2f7a55';
            else mc.fillStyle = '#8fb0c8';
            mc.fillRect(x * s, y * s, Math.ceil(s), Math.ceil(s));
          }
        }
        var wx = camX / MW * MM.s, wy = camY / MH * MM.s;
        var ww = VW / MW * MM.s, wh = VH / MH * MM.s;
        mc.strokeStyle = 'rgba(255,255,255,.75)';
        mc.lineWidth = 1;
        mc.strokeRect(wx + .5, wy + .5, ww - 1, wh - 1);
        mmDirty = false;
      }

      var mmDirty = true;

      function drawMap() {
        var c = vx;
        var x0 = Math.max(0, Math.floor(camX / T));
        var x1 = Math.min(N - 1, Math.floor((camX + VW) / T));
        var y0 = Math.max(0, Math.floor(camY / T));
        var y1 = Math.min(N - 1, Math.floor((camY + VH) / T));
        var x, y, id, k, l, px, py;

        c.setTransform(1, 0, 0, 1, -VX, -VY);
        c.clearRect(VX, VY, VW, VH);
        c.fillStyle = '#0a1218';
        c.fillRect(VX, VY, VW, VH);

        c.save();
        c.beginPath();
        c.rect(VX, VY, VW, VH);
        c.clip();

        for (y = y0; y <= y1; y++) {
          py = VY + y * T - camY;
          for (x = x0; x <= x1; x++) {
            px = VX + x * T - camX;
            id = y * N + x;
            c.fillStyle = tileHash(x, y) > 0.5 ? '#121c23' : '#111a20';
            c.fillRect(px, py, T, T);
          }
        }

        c.strokeStyle = 'rgba(255,255,255,.045)';
        c.lineWidth = 1;
        for (x = x0; x <= x1 + 1; x++) {
          px = VX + x * T - camX + .5;
          c.beginPath(); c.moveTo(px, VY); c.lineTo(px, VY + VH); c.stroke();
        }
        for (y = y0; y <= y1 + 1; y++) {
          py = VY + y * T - camY + .5;
          c.beginPath(); c.moveTo(VX, py); c.lineTo(VX + VW, py); c.stroke();
        }

        for (y = y0; y <= y1; y++) {
          py = VY + y * T - camY;
          for (x = x0; x <= x1; x++) {
            px = VX + x * T - camX;
            id = y * N + x; k = kind[id]; l = lvl[id];

            if (k === EMPTY) {
              if (ruin[id]) {
                c.fillStyle = 'rgba(120,120,120,.18)';
                c.fillRect(px + 5, py + 12, T - 10, 5);
                c.fillRect(px + 8, py + 7, 5, 5);
              }
              continue;
            }

            if (isRoad(k)) {
              var ave = k === AVE;
              c.fillStyle = ave ? '#3b4252' : '#2f3a4a';
              c.fillRect(px, py, T, T);
              if (ave) {
                c.fillStyle = 'rgba(255,255,255,.06)';
                c.fillRect(px, py, T, 2);
                c.fillRect(px, py + T - 2, T, 2);
              }
              var lr = (x > 0 && isRoad(kind[id - 1])) || (x < N - 1 && isRoad(kind[id + 1]));
              var ud = (y > 0 && isRoad(kind[id - N])) || (y < N - 1 && isRoad(kind[id + N]));
              c.strokeStyle = conn[id] ? (ave ? 'rgba(255,214,107,.75)' : 'rgba(255,214,107,.42)')
                : 'rgba(255,255,255,.10)';
              c.lineWidth = ave ? 1.8 : 1.3;
              c.setLineDash([4, 5]);
              c.beginPath();
              if (lr) { c.moveTo(px, py + T / 2); c.lineTo(px + T, py + T / 2); }
              if (ud) { c.moveTo(px + T / 2, py); c.lineTo(px + T / 2, py + T); }
              c.stroke();
              c.setLineDash([]);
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

            var p = PAINT[k] || ['#333', '#888'];
            var high = (k === RESH || k === COMH || k === OFF);
            var hgt = Math.min(high ? 19 : 14, 3 + l * (high ? 4.6 : 3.4) + tileHash(x * 3 + 1, y * 5 + 2) * 2.4);
            if (l === 0) hgt = 0;

            c.fillStyle = 'rgba(255,255,255,.04)';
            c.fillRect(px + 1, py + 1, T - 2, T - 2);

            if (l === 0 && isZone(k)) {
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

            c.fillStyle = 'rgba(0,0,0,.4)';
            c.fillRect(px + 5, py + T - 4, T - 9, 3);

            /* 楼体：底面 + 立面 */
            c.fillStyle = p[0];
            c.fillRect(px + 4, py + 6, T - 8, T - 7);
            c.fillRect(px + 4, py + 6 - hgt, T - 8, hgt);
            /* 左右两道明暗，撑出体积 */
            c.fillStyle = 'rgba(0,0,0,.28)';
            c.fillRect(px + 4, py + 6 - hgt, 2, hgt);
            c.fillStyle = 'rgba(255,255,255,.12)';
            c.fillRect(px + T - 6, py + 6 - hgt, 2, hgt);
            /* 屋顶 */
            c.fillStyle = p[1];
            c.fillRect(px + 4, py + 5 - hgt, T - 8, 4);

            if (l >= 2 && hgt > 8) {
              c.fillStyle = 'rgba(255,240,200,.55)';
              c.fillRect(px + 8, py + 10 - hgt, 2, 2);
              c.fillRect(px + 13, py + 10 - hgt, 2, 2);
              if (hgt > 14) {
                c.fillRect(px + 8, py + 16 - hgt, 2, 2);
                c.fillRect(px + 13, py + 16 - hgt, 2, 2);
              }
            }

            if (age[id] > 70) {
              c.fillStyle = 'rgba(20,20,20,' + Math.min(0.45, (age[id] - 70) / 140) + ')';
              c.fillRect(px + 4, py + 5 - hgt, T - 8, T - 3 + hgt);
            }
          }
        }

        /* 图层 */
        if (layer === 1) {
          for (y = y0; y <= y1; y++) {
            for (x = x0; x <= x1; x++) {
              id = y * N + x;
              if (kind[id] === EMPTY || isRoad(kind[id]) || kind[id] === PWR) continue;
              px = VX + x * T - camX; py = VY + y * T - camY;
              c.fillStyle = (pwrSup < pwrNeed) ? 'rgba(255,92,138,.16)' : 'rgba(255,214,107,.10)';
              c.fillRect(px, py, T, T);
            }
          }
        } else if (layer === 2) {
          for (y = y0; y <= y1; y++) {
            for (x = x0; x <= x1; x++) {
              var pv = poll[y * N + x];
              if (pv < 0.05) continue;
              px = VX + x * T - camX; py = VY + y * T - camY;
              c.fillStyle = 'rgba(160,90,220,' + Math.min(0.42, pv * 0.3) + ')';
              c.fillRect(px, py, T, T);
            }
          }
        } else if (layer === 3) {
          for (y = y0; y <= y1; y++) {
            for (x = x0; x <= x1; x++) {
              id = y * N + x;
              px = VX + x * T - camX; py = VY + y * T - camY;
              var lv2 = landv[id];
              c.fillStyle = 'rgba(' + Math.round(60 + lv2 * 60) + ',' +
                Math.round(90 + lv2 * 120) + ',' + Math.round(140 - lv2 * 60) + ',' +
                (0.10 + lv2 * 0.28) + ')';
              c.fillRect(px, py, T, T);
            }
          }
        }

        c.restore();
        vDirty = false;
      }

      function bar(x, y, w, h, v, col) {
        ctx.fillStyle = 'rgba(255,255,255,.09)';
        Q.rr(ctx, x, y, w, h, h / 2); ctx.fill();
        ctx.fillStyle = col;
        Q.rr(ctx, x, y, Math.max(2, w * Q.clamp(v, 0, 1)), h, h / 2); ctx.fill();
      }

      function drawUI() {
        var c = ctx, i;
        var pr2 = Math.round(pwrNeed), ps2 = Math.round(pwrSup);
        var wr2 = Math.round(watNeed), ws2 = Math.round(watSup);

        Q.text(c, '¥ ' + Math.round(money).toLocaleString('en-US'), 22, 40, 29,
          money < 0 ? '#ff8fa8' : '#eaf6ff', 'left', 800);
        Q.text(c, '人口 ' + pop + ' · 岗位 ' + jobs, 22, 70, 12, '#7f8ea3', 'left', 500);
        Q.text(c, '第 ' + month + ' 月', 518, 40, 13, '#8b9bb0', 'right', 600);
        var net = income - expense;
        Q.text(c, (net >= 0 ? '+' : '') + Math.round(net) + ' / 月', 518, 70, 12,
          net >= 0 ? '#4fbf7d' : '#ff8fa8', 'right', 500);

        c.strokeStyle = 'rgba(255,255,255,.08)';
        c.lineWidth = 1;
        c.strokeRect(VX - .5, VY - .5, VW + 1, VH + 1);

        /* 电 / 水 */
        Q.text(c, '电', 6, 622, 10, '#8b9bb0', 'left', 600);
        bar(20, 614, 96, 12, pwrSup ? pwrNeed / pwrSup : (pwrNeed ? 2 : 0),
          pwrSup >= pwrNeed ? '#ffd66b' : '#ff5c8a');
        Q.text(c, pr2 + '/' + ps2, 68, 620, 8.5, ps2 > 0 ? '#10161d' : '#8b9bb0', 'center', 700);
        Q.text(c, '水', 126, 622, 10, '#8b9bb0', 'left', 600);
        bar(140, 614, 96, 12, watSup ? watNeed / watSup : (watNeed ? 2 : 0),
          watSup >= watNeed ? '#58c8e0' : '#ff5c8a');
        Q.text(c, wr2 + '/' + ws2, 188, 620, 8.5, ws2 > 0 ? '#10161d' : '#8b9bb0', 'center', 700);
        Q.text(c, '通勤 ' + Math.round(avgComm) + ' 格', 250, 622, 9.5, '#7f8ea3', 'left', 500);

        /* RCI */
        var bars = [['住', dR, '#4fbf7d'], ['商', dC, '#5a90cf'], ['工', dI, '#b08b3a']];
        for (i = 0; i < 3; i++) {
          Q.text(c, bars[i][0], 6 + i * 32, 656, 10, '#7f8ea3', 'left', 500);
          bar(22 + i * 32, 650, 12, 12, (bars[i][1] + 1) / 2, bars[i][2]);
        }
        Q.text(c, '满意 ' + Math.round(hap), 108, 656, 10.5,
          hap > 60 ? '#8b9bb0' : '#ff8fa8', 'left', 500);
        Q.text(c, '地价 ' + Math.round(avgLV * 100), 176, 656, 10.5, '#8b9bb0', 'left', 500);

        /* 速度 */
        var sp = [[SB.pause, 'Ⅱ', speed === 0], [SB.x1, '1×', speed === 1], [SB.x2, '2×', speed === 2]];
        for (i = 0; i < 3; i++) {
          var b = sp[i][0];
          Q.panel(c, b.x, b.y, b.w, b.h, 6,
            sp[i][2] ? 'rgba(79,191,125,.22)' : 'rgba(255,255,255,.05)',
            sp[i][2] ? 'rgba(79,191,125,.5)' : 'rgba(255,255,255,.08)');
          Q.text(c, sp[i][1], b.x + b.w / 2, b.y + b.h / 2, 10.5,
            sp[i][2] ? '#8ff0bb' : '#7f8ea3', 'center', 600);
        }
        Q.panel(c, SB.layer.x, SB.layer.y, SB.layer.w, SB.layer.h, 6,
          layer ? 'rgba(160,90,220,.2)' : 'rgba(255,255,255,.05)', 'rgba(255,255,255,.08)');
        Q.text(c, ['图层', '电力', '污染', '地价'][layer],
          SB.layer.x + SB.layer.w / 2, SB.layer.y + SB.layer.h / 2, 10.5,
          layer ? '#c9a8ff' : '#7f8ea3', 'center', 600);

        Q.panel(c, SB.tax.x, SB.tax.y, SB.tax.w, SB.tax.h, 6,
          tax === 2 ? 'rgba(255,92,138,.14)' : 'rgba(255,255,255,.05)', 'rgba(255,255,255,.08)');
        Q.text(c, '税 ' + ['低', '中', '高'][tax],
          SB.tax.x + SB.tax.w / 2, SB.tax.y + SB.tax.h / 2, 10.5,
          tax === 2 ? '#ff8fa8' : '#9fb0c6', 'center', 600);

        /* 提示 */
        if (hintT > 0) {
          c.globalAlpha = Math.min(1, hintT * 1.6);
          Q.text(c, hint, 22, 678, 10, '#9fb0c6', 'left', 400);
          c.globalAlpha = 1;
        }

        /* 工具栏 */
        for (i = 0; i < BTN.length; i++) {
          var bt = BTN[i], tl = bt.t;
          var on = tool === i;
          var locked = tl.need && pop < tl.need;
          Q.panel(c, bt.x, bt.y, bt.w, bt.h, 9,
            on ? 'rgba(79,191,125,.16)' : 'rgba(255,255,255,.035)',
            on ? 'rgba(79,191,125,.55)' : 'rgba(255,255,255,.07)');
          drawToolIcon(c, tl.k, bt.x + 22, bt.y + 30, on ? 1 : 0.72);
          Q.text(c, tl.n, bt.x + 40, bt.y + 24, 12,
            locked ? '#4d5a70' : (on ? '#eaf6ff' : '#b9c7d8'), 'left', 600);
          Q.text(c, locked ? ('人口 ' + tl.need) : (tl.c ? (tl.c + ' 元') : '拖动'),
            bt.x + 40, bt.y + 42, 9.5, locked ? '#7a5cff' : '#5d6c82', 'left', 400);
        }

        /* 小地图 */
        c.globalAlpha = 0.9;
        c.drawImage(mm, MM.x, MM.y);
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(255,255,255,.18)';
        c.strokeRect(MM.x - .5, MM.y - .5, MM.s + 1, MM.s + 1);

        /* 底部 */
        Q.text(c, '拖动连片划地 · 绿=低密 亮绿=高层 · 点小地图跳位置', 22, 946, 9.5, '#3f4b5f', 'left', 400);
        Q.panel(c, SB.fresh.x, SB.fresh.y, SB.fresh.w, SB.fresh.h, 6,
          'rgba(255,92,138,.1)', 'rgba(255,92,138,.25)');
        Q.text(c, '重开新城', SB.fresh.x + SB.fresh.w / 2, SB.fresh.y + SB.fresh.h / 2,
          9.5, '#ff8fa8', 'center', 500);
      }

      function drawToolIcon(c, k, cx, cy, a) {
        c.globalAlpha = a;
        if (k === ROAD || k === AVE) {
          c.fillStyle = k === AVE ? '#3b4252' : '#2a3442';
          c.fillRect(cx - 9, cy - (k === AVE ? 7 : 5), 18, k === AVE ? 14 : 10);
          c.strokeStyle = '#ffd66b';
          c.lineWidth = 1.2;
          c.setLineDash([3, 3]);
          c.beginPath(); c.moveTo(cx - 9, cy); c.lineTo(cx + 9, cy); c.stroke();
          c.setLineDash([]);
        } else if (k === BULL) {
          c.strokeStyle = '#ff8fa8';
          c.lineWidth = 1.6;
          c.beginPath(); c.arc(cx, cy - 1, 6, 0, 6.2832); c.stroke();
          c.beginPath(); c.moveTo(cx - 5, cy + 8); c.lineTo(cx + 5, cy - 6); c.stroke();
        } else if (k === HAND) {
          c.strokeStyle = '#9fb0c6';
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(cx - 7, cy); c.lineTo(cx, cy - 7); c.lineTo(cx + 7, cy);
          c.lineTo(cx, cy + 7); c.closePath(); c.stroke();
          c.beginPath(); c.moveTo(cx - 4, cy); c.lineTo(cx + 4, cy); c.stroke();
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
          var hh = (k === RESH || k === COMH) ? 16 : 11;
          c.fillStyle = p[0];
          c.fillRect(cx - 7, cy - 3, 14, 11);
          c.fillRect(cx - 7, cy - 3 - hh, 14, hh);
          c.fillStyle = p[1];
          c.fillRect(cx - 7, cy - 4 - hh, 14, 4);
        }
        c.globalAlpha = 1;
      }

      function render(c) {
        if (mmDirty) drawMinimap();
        if (dirty || vDirty) drawMap();
        c.drawImage(vc, VX, VY);
        drawUI();

        if (host.pointer.down) {
          var cell = tileAt(host.pointer.x, host.pointer.y);
          if (cell) {
            var px = VX + cell.x * T - camX, py = VY + cell.y * T - camY;
            c.strokeStyle = 'rgba(234,246,255,.7)';
            c.lineWidth = 1.5;
            c.strokeRect(px + .5, py + .5, T - 1, T - 1);
          }
        }
      }

      /* ---------------- 启动 ---------------- */
      var loaded = load();
      clampCam();
      route();
      recount();
      if (!loaded) {
        hint = '48×48 的大城，四边都有入口；先“移动”看看全图';
        hintT = 10;
      } else {
        hint = '接着上次的城，第 ' + month + ' 月';
        hintT = 4;
      }
      mmDirty = true;

      return {
        update: update,
        render: render,
        destroy: function () { save(); }
      };
    }
  });
})();
