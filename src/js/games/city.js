/* 城语 2.0 — 48×48 的等距三维城市：地价、通勤、覆盖、高密度 */
(function () {
  'use strict';
  var Q = window.Q;

  var N = 48;                               /* 48×48 格 */
  var TW = 34, TH = 17;                     /* 等距菱形：宽 34、高 17（2:1） */
  var hw = TW / 2, hh = TH / 2;
  var VX = 6, VY = 88, VW = 528, VH = 516;  /* 视口（相机窗口） */
  var MW = N * TW, MH = N * TH;             /* 等距世界：1632 × 816 */
  var CXW = N * TW / 2;
  var HMAX = 78;                            /* 最高楼高，顶部留白用 */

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

  /* 等距立面的三个面：左暗、右亮、顶最亮 */
  function shade(hex, f) {
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16),
      b = parseInt(hex.substr(5, 2), 16);
    r = Math.min(255, Math.round(r * f)); g = Math.min(255, Math.round(g * f));
    b = Math.min(255, Math.round(b * f));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  var PAINT3 = {};
  (function () {
    var kk;
    for (kk in PAINT) {
      if (!PAINT.hasOwnProperty(kk)) continue;
      PAINT3[kk] = [shade(PAINT[kk][0], 1.15), shade(PAINT[kk][0], 1.62), PAINT[kk][1]];
    }
  })();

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
    desc: '等距三维的 48×48 大城：接路、划地、拉服务，看它长到一万五千人',
    icon: function (c, w, h) {
      var cx0 = w / 2, cy0 = h * 0.54;
      var gw = w * 0.84, gh = gw * 0.5;

      /* 地面：一大块菱形 */
      c.beginPath();
      c.moveTo(cx0 - gw / 2, cy0); c.lineTo(cx0, cy0 - gh / 2);
      c.lineTo(cx0 + gw / 2, cy0); c.lineTo(cx0, cy0 + gh / 2);
      c.closePath();
      c.fillStyle = 'rgba(30,62,48,.55)'; c.fill();
      c.strokeStyle = 'rgba(120,200,165,.16)'; c.lineWidth = 1; c.stroke();

      /* 一条大道斜穿地面 */
      c.strokeStyle = 'rgba(255,214,107,.35)';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(cx0 - gw * 0.44, cy0 + gh * 0.10);
      c.lineTo(cx0, cy0 + gh * 0.33);
      c.stroke();
      c.strokeStyle = 'rgba(255,214,107,.7)';
      c.lineWidth = 1.4;
      c.setLineDash([6, 7]);
      c.beginPath();
      c.moveTo(cx0 - gw * 0.44, cy0 + gh * 0.10);
      c.lineTo(cx0, cy0 + gh * 0.33);
      c.stroke();
      c.setLineDash([]);

      /* 等距小方块 */
      function bx(x, y, bw, hgt, left, right, top) {
        var hw2 = bw / 2, hh2 = bw / 4;
        c.fillStyle = left;
        c.beginPath();
        c.moveTo(x - hw2, y); c.lineTo(x, y + hh2);
        c.lineTo(x, y + hh2 - hgt); c.lineTo(x - hw2, y - hgt);
        c.closePath(); c.fill();
        c.fillStyle = right;
        c.beginPath();
        c.moveTo(x, y + hh2); c.lineTo(x + hw2, y);
        c.lineTo(x + hw2, y - hgt); c.lineTo(x, y + hh2 - hgt);
        c.closePath(); c.fill();
        c.fillStyle = top;
        c.beginPath();
        c.moveTo(x - hw2, y - hgt); c.lineTo(x, y - hh2 - hgt);
        c.lineTo(x + hw2, y - hgt); c.lineTo(x, y + hh2 - hgt);
        c.closePath(); c.fill();
      }

      var r = w * 0.075;
      bx(cx0 - r * 1.9, cy0 - gh * 0.10, r * 2.1, h * 0.20, '#1e4433', '#2f6a4d', '#54b681');
      bx(cx0 - r * 0.1, cy0 - gh * 0.24, r * 2.3, h * 0.30, '#1a3c2e', '#286049', '#63c894');
      bx(cx0 + r * 1.9, cy0 - gh * 0.06, r * 2.0, h * 0.16, '#1b3450', '#2b5075', '#5a90cf');
      bx(cx0 - r * 1.4, cy0 + gh * 0.22, r * 2.0, h * 0.22, '#182f47', '#26476b', '#6fa4e6');
      bx(cx0 + r * 0.9, cy0 + gh * 0.30, r * 1.9, h * 0.13, '#2b2551', '#3c3172', '#7a68cc');
      bx(cx0 + r * 2.6, cy0 + gh * 0.36, r * 1.7, h * 0.10, '#3f3315', '#5a4a1f', '#b08b3a');

      c.fillStyle = 'rgba(234,246,255,.75)';
      c.fillRect(0, h * 0.90, w, 1);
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
      var rot = 0;                              /* 视角：0/1/2/3 四个方向 */
      var camX = (MW - VW) / 2, camY = (MH - VH) / 2;
      var hint = '按住地图就能拖；左上“转向”换视角，右上小地图跳着看', hintT = 9;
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
        fresh: { x: 466, y: 932, w: 68, h: 20 },
        rot: { x: VX + 8, y: VY + 8, w: 54, h: 26 }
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

      /* ---------------- 坐标（等距） ---------------- */
      /* 旋转后的格阵：idAt[ry*N+rx] = 逻辑格号，换视角只重算这张表 */
      var idAt = new Int16Array(n), rxT = new Int16Array(n), ryT = new Int16Array(n);

      function buildRot() {
        var x, y, id, rx, ry;
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            if (rot === 0) { rx = x; ry = y; }
            else if (rot === 1) { rx = y; ry = N - 1 - x; }
            else if (rot === 2) { rx = N - 1 - x; ry = N - 1 - y; }
            else { rx = N - 1 - y; ry = x; }
            rxT[id] = rx; ryT[id] = ry;
            idAt[ry * N + rx] = id;
          }
        }
        vDirty = true; mmDirty = true;
      }

      function cellX(id) { return (rxT[id] - ryT[id]) * hw + CXW; }
      function cellY(id) { return (rxT[id] + ryT[id]) * hh + hh; }

      function centerOn(x, y) {
        var id = y * N + x;
        camX = cellX(id) - VW / 2;
        camY = cellY(id) - VH / 2;
        clampCam(); vDirty = true;
      }

      /* 屏幕点 → 旋转格坐标（浮点） */
      function scrToRot(px, py) {
        var ax = px - VX + camX, ay = py - VY + camY;
        var a = (ax - CXW) / hw, b = (ay - hh) / hh;
        return { rx: (a + b) / 2, ry: (b - a) / 2 };
      }

      function tileAt(px, py) {
        if (px < VX || py < VY || px >= VX + VW || py >= VY + VH) return null;
        var p = scrToRot(px, py);
        var rx = Math.floor(p.rx), ry = Math.floor(p.ry);
        if (rx < 0 || ry < 0 || rx >= N || ry >= N) return null;
        var id = idAt[ry * N + rx];
        if (id < 0) return null;
        return { x: id % N, y: (id / N) | 0 };
      }

      function clampCam() {
        camX = Q.clamp(camX, 0, Math.max(0, MW - VW));
        camY = Q.clamp(camY, -HMAX, Math.max(-HMAX, MH - VH));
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
        if (hit(SB.rot, px, py)) {
          rot = (rot + 1) % 4;
          buildRot();
          hint = '转到第 ' + (rot + 1) + ' 个方向'; hintT = 1.4;
          host.audio.blip(560, 0.05, 'triangle', 0.03);
          return;
        }

        if (px >= MM.x && py >= MM.y && px < MM.x + MM.s && py < MM.y + MM.s) {
          var fx = Q.clamp((px - MM.x) / MM.s, 0, 0.999),
            fy = Q.clamp((py - MM.y) / MM.s, 0, 0.999);
          centerOn(Math.floor(fx * N), Math.floor(fy * N));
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
        rot = 0; buildRot(); centerOn(N / 2, N / 2);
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
        /* 相机看到的范围（等距下是斜的四边形） */
        var cps = [[VX, VY], [VX + VW, VY], [VX + VW, VY + VH], [VX, VY + VH]];
        mc.beginPath();
        for (var ci = 0; ci < 4; ci++) {
          var q2 = scrToRot(cps[ci][0], cps[ci][1]);
          var lx2, ly2;
          if (rot === 0) { lx2 = q2.rx; ly2 = q2.ry; }
          else if (rot === 1) { lx2 = N - 1 - q2.ry; ly2 = q2.rx; }
          else if (rot === 2) { lx2 = N - 1 - q2.rx; ly2 = N - 1 - q2.ry; }
          else { lx2 = q2.ry; ly2 = N - 1 - q2.rx; }
          var mx2 = Q.clamp(lx2, -1, N) * s, my2 = Q.clamp(ly2, -1, N) * s;
          if (ci === 0) mc.moveTo(mx2, my2); else mc.lineTo(mx2, my2);
        }
        mc.closePath();
        mc.strokeStyle = 'rgba(255,255,255,.8)';
        mc.lineWidth = 1;
        mc.stroke();
        mmDirty = false;
      }

      var mmDirty = true;

      /* ---------------- 绘制：等距三维 ---------------- */
      function diamond(c, cx, cy, ins) {
        c.beginPath();
        c.moveTo(cx - hw + ins, cy);
        c.lineTo(cx, cy - hh + ins * 0.55);
        c.lineTo(cx + hw - ins, cy);
        c.lineTo(cx, cy + hh - ins * 0.55);
        c.closePath();
      }

      function oval(c, x, y, rx, ry) {
        c.save(); c.translate(x, y); c.scale(1, ry / rx);
        c.beginPath(); c.arc(0, 0, rx, 0, 6.2832); c.restore();
      }

      /* 一个立起来的方块：左面、右面、顶面 */
      function box3(c, cx, cy, h, col, ins, lift) {
        if (ins == null) ins = 3;
        if (lift == null) lift = 0;
        var lx = cx - hw + ins, rxp = cx + hw - ins;
        var ty = cy - hh + ins * 0.55 - lift, by = cy + hh - ins * 0.55 - lift;
        cy = cy - lift;
        c.fillStyle = col[0];
        c.beginPath();
        c.moveTo(lx, cy); c.lineTo(cx, by); c.lineTo(cx, by - h); c.lineTo(lx, cy - h);
        c.closePath(); c.fill();
        c.fillStyle = col[1];
        c.beginPath();
        c.moveTo(cx, by); c.lineTo(rxp, cy); c.lineTo(rxp, cy - h); c.lineTo(cx, by - h);
        c.closePath(); c.fill();
        c.fillStyle = col[2];
        c.beginPath();
        c.moveTo(lx, cy - h); c.lineTo(cx, ty - h); c.lineTo(rxp, cy - h); c.lineTo(cx, by - h);
        c.closePath(); c.fill();
      }

      function drawMap() {
        var c = vx;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, VW, VH);
        c.fillStyle = '#070d12';
        c.fillRect(0, 0, VW, VH);
        /* 缓冲只有 VW×VH，逻辑屏幕坐标整体平移进缓冲 */
        c.setTransform(1, 0, 0, 1, -VX, -VY);
        c.save();
        c.beginPath(); c.rect(VX, VY, VW, VH); c.clip();

        var d, rx, ry, r0, r1, id, k, l, cx, cy, hgt, p, x, y, hi, ins2;

        for (d = 0; d <= 2 * N - 2; d++) {
          r0 = Math.max(0, d - (N - 1)); r1 = Math.min(N - 1, d);
          for (rx = r0; rx <= r1; rx++) {
            ry = d - rx;
            cx = VX + (rx - ry) * hw + CXW - camX;
            cy = VY + (rx + ry) * hh + hh - camY;
            if (cx < VX - TW || cx > VX + VW + TW) continue;
            if (cy < VY - HMAX - 20 || cy > VY + VH + TW) continue;
            id = idAt[ry * N + rx];
            if (id < 0) continue;
            x = id % N; y = (id / N) | 0;
            k = kind[id]; l = lvl[id];

            if (k === EMPTY) {
              c.fillStyle = tileHash(x, y) > 0.5 ? '#121e26' : '#101b22';
              diamond(c, cx, cy, 0); c.fill();
              c.strokeStyle = 'rgba(120,170,200,.07)';
              c.lineWidth = 1;
              diamond(c, cx, cy, 0.5); c.stroke();
              continue;
            }

            /* 路：菱形 + 朝连通方向的引线 */
            if (isRoad(k)) {
              var ave = k === AVE;
              c.fillStyle = ave ? '#4b5568' : '#3c4657';
              diamond(c, cx, cy, 0); c.fill();
              c.strokeStyle = 'rgba(255,255,255,.10)';
              c.lineWidth = 1;
              diamond(c, cx, cy, 2.6); c.stroke();
              c.strokeStyle = ave ? 'rgba(255,214,107,.72)' : 'rgba(196,212,230,.4)';
              c.lineWidth = ave ? 2.2 : 1.3;
              c.beginPath();
              if (x > 0 && isRoad(kind[id - 1])) { c.moveTo(cx, cy); c.lineTo(cx - hw / 2, cy - hh / 2); }
              if (x < N - 1 && isRoad(kind[id + 1])) { c.moveTo(cx, cy); c.lineTo(cx + hw / 2, cy + hh / 2); }
              if (y > 0 && isRoad(kind[id - N])) { c.moveTo(cx, cy); c.lineTo(cx + hw / 2, cy - hh / 2); }
              if (y < N - 1 && isRoad(kind[id + N])) { c.moveTo(cx, cy); c.lineTo(cx - hw / 2, cy + hh / 2); }
              c.stroke();
              if (ave) {
                c.fillStyle = 'rgba(255,214,107,.85)';
                c.beginPath(); c.arc(cx, cy, 2, 0, 6.2832); c.fill();
              }
              continue;
            }

            /* 公园：草地 + 树 */
            if (k === PARK) {
              c.fillStyle = '#13291d'; diamond(c, cx, cy, 0); c.fill();
              c.fillStyle = '#245f3e'; diamond(c, cx, cy, 2); c.fill();
              var tg = tileHash(x + 5, y + 9), ti, ox, oy;
              for (ti = 0; ti < 3; ti++) {
                ox = (ti - 1) * 6.5 + (tg - 0.5) * 4;
                oy = (ti % 2 ? 3 : -2.5) + (tg - 0.5) * 3;
                c.fillStyle = 'rgba(0,0,0,.3)';
                oval(c, cx + ox + 1.5, cy + oy + 3.5, 4, 2); c.fill();
                c.fillStyle = ti === 1 ? '#48ad6e' : '#3c9560';
                c.beginPath(); c.arc(cx + ox, cy + oy, 4, 0, 6.2832); c.fill();
                c.fillStyle = 'rgba(255,255,255,.15)';
                c.beginPath(); c.arc(cx + ox - 1.3, cy + oy - 1.5, 1.5, 0, 6.2832); c.fill();
              }
              continue;
            }

            /* 电站、水塔、学校、医院、警局：矮块 + 屋顶标记 */
            if (k === PWR || k === WAT || k === SCH || k === HOS || k === POL) {
              c.fillStyle = '#0f1a21'; diamond(c, cx, cy, 0); c.fill();
              c.fillStyle = 'rgba(0,0,0,.35)';
              diamond(c, cx, cy + 2, 3); c.fill();
              hgt = k === PWR ? 17 : (k === HOS ? 15 : 12);
              box3(c, cx, cy, hgt, PAINT3[k], 4);
              var ry2 = cy - hgt;
              if (k === PWR) {
                c.fillStyle = '#ffe08a';
                c.beginPath();
                c.moveTo(cx - 1, ry2 - 5.5); c.lineTo(cx - 4, ry2 + 0.5);
                c.lineTo(cx - 0.5, ry2 + 0.5); c.lineTo(cx - 2, ry2 + 5.5);
                c.lineTo(cx + 4, ry2 - 1); c.lineTo(cx + 0.5, ry2 - 1);
                c.closePath(); c.fill();
              } else if (k === WAT) {
                c.strokeStyle = '#9fe6f4'; c.lineWidth = 1.6;
                c.beginPath(); c.arc(cx, ry2, 4, 0, 6.2832); c.stroke();
                c.beginPath(); c.arc(cx, ry2, 1.6, 0, 6.2832); c.stroke();
              } else if (k === HOS) {
                c.fillStyle = '#ffd9e2';
                c.fillRect(cx - 1, ry2 - 4, 2, 8);
                c.fillRect(cx - 4, ry2 - 1, 8, 2);
              } else if (k === SCH) {
                c.fillStyle = 'rgba(220,255,250,.8)';
                c.fillRect(cx - 4, ry2 - 2.5, 8, 5);
                c.fillStyle = 'rgba(30,70,70,.6)';
                c.fillRect(cx - 0.6, ry2 - 2.5, 1.2, 5);
              } else {
                c.strokeStyle = 'rgba(200,222,255,.85)'; c.lineWidth = 1.4;
                c.beginPath(); c.arc(cx, ry2, 3.4, 0, 6.2832); c.stroke();
                c.fillStyle = 'rgba(200,222,255,.85)';
                c.beginPath(); c.arc(cx, ry2, 1.2, 0, 6.2832); c.fill();
              }
              continue;
            }

            /* 住宅 / 商业 / 工业 / 办公 */
            c.fillStyle = '#0f1a21'; diamond(c, cx, cy, 0); c.fill();

            p = PAINT3[k] || ['#2a2a2a', '#393939', '#666666'];
            hi = (k === RESH || k === COMH || k === OFF);
            ins2 = l === 0 ? 5 : 3;

            if (l === 0) {
              c.fillStyle = 'rgba(0,0,0,.35)';
              diamond(c, cx, cy + 1, ins2); c.fill();
              c.strokeStyle = p[2]; c.globalAlpha = 0.5; c.lineWidth = 1;
              c.setLineDash([4, 4]);
              diamond(c, cx, cy, ins2); c.stroke();
              c.setLineDash([]); c.globalAlpha = 1;
              continue;
            }

            hgt = Math.min(hi ? 56 : 34,
              6 + l * (hi ? 12 : 7.5) + tileHash(x * 3 + 1, y * 5 + 2) * 9);

            c.fillStyle = 'rgba(0,0,0,.34)';
            diamond(c, cx, cy + 2.2, 2.5); c.fill();

            var th = tileHash(x * 5 + 3, y * 7 + 1);
            ins2 = hi ? (3 + (th > 0.62 ? 1 : 0)) : (3.6 + th * 1.8);
            box3(c, cx, cy, hgt, p, ins2);

            /* 高楼再叠一层退台，天际线不至于全是方板 */
            if (l >= 3 && hgt > 24) {
              box3(c, cx, cy, hgt * 0.3, p, ins2 + 5.5, hgt);
            }

            /* 右立面开窗 */
            if (hgt > 13) {
              c.fillStyle = 'rgba(255,242,208,.40)';
              var wy2 = cy + hh - 8;
              var stop = cy - hgt + 6;
              while (wy2 > stop) {
                c.fillRect(cx + 3, wy2, 3, 2);
                c.fillRect(cx + 9, wy2, 3, 2);
                wy2 -= 7;
              }
            }

            /* 楼越老越暗 */
            if (age[id] > 90) {
              c.globalAlpha = Math.min(0.38, (age[id] - 90) / 200);
              c.fillStyle = '#0a0f13';
              diamond(c, cx, cy, 3); c.fill();
              c.globalAlpha = 1;
            }
          }
        }

        /* 地图边界 + 四边入口箭头 */
        var bx = VX + CXW - camX, byTop = VY - camY, byMid = VY + MH / 2 - camY,
          byBot = VY + MH - camY;
        c.strokeStyle = 'rgba(150,195,220,.26)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(bx, byTop);
        c.lineTo(VX + MW - camX, byMid);
        c.lineTo(bx, byBot);
        c.lineTo(VX - camX, byMid);
        c.closePath(); c.stroke();

        var mids = [[24, 0], [N - 1, 24], [24, N - 1], [0, 24]], mi;
        for (mi = 0; mi < 4; mi++) {
          var midId = idAt[mids[mi][1] * N + mids[mi][0]];
          if (midId < 0) continue;
          var mcx = (rxT[midId] - ryT[midId]) * hw + CXW - camX;
          var mcy = (rxT[midId] + ryT[midId]) * hh + hh - camY;
          var dvx = mcx - (CXW - camX), dvy = mcy - (MH / 2 - camY);
          var dl = Math.sqrt(dvx * dvx + dvy * dvy) || 1;
          var ux = -dvx / dl, uy = -dvy / dl;   /* 指向城内 */
          var axp = VX + mcx - ux * 15, ayp = VY + mcy - uy * 15;
          var pxp = -uy, pyp = ux;
          c.fillStyle = 'rgba(255,214,107,.8)';
          c.beginPath();
          c.moveTo(axp + ux * 8, ayp + uy * 8);
          c.lineTo(axp - ux * 3 + pxp * 5.5, ayp - uy * 3 + pyp * 5.5);
          c.lineTo(axp - ux * 3 - pxp * 5.5, ayp - uy * 3 - pyp * 5.5);
          c.closePath(); c.fill();
        }

        /* 图层覆盖 */
        if (layer) {
          for (d = 0; d <= 2 * N - 2; d++) {
            r0 = Math.max(0, d - (N - 1)); r1 = Math.min(N - 1, d);
            for (rx = r0; rx <= r1; rx++) {
              ry = d - rx;
              cx = VX + (rx - ry) * hw + CXW - camX;
              cy = VY + (rx + ry) * hh + hh - camY;
              if (cx < VX - TW || cx > VX + VW + TW) continue;
              if (cy < VY - HMAX - 20 || cy > VY + VH + TW) continue;
              id = idAt[ry * N + rx];
              if (id < 0) continue;
              k = kind[id];
              if (layer !== 3 && (k === EMPTY || isRoad(k))) continue;
              if (layer === 1) {
                if (k === EMPTY || isRoad(k) || k === PWR) continue;
                c.fillStyle = (pwrSup < pwrNeed) ? 'rgba(255,92,138,.15)' : 'rgba(255,214,107,.09)';
              } else if (layer === 2) {
                var pv = poll[id];
                if (pv < 0.05) continue;
                c.fillStyle = 'rgba(160,90,220,' + Math.min(0.42, pv * 0.3) + ')';
              } else {
                var lv2 = landv[id];
                c.fillStyle = 'rgba(' + Math.round(60 + lv2 * 60) + ',' +
                  Math.round(90 + lv2 * 120) + ',' + Math.round(140 - lv2 * 60) + ',' +
                  (0.10 + lv2 * 0.28) + ')';
              }
              diamond(c, cx, cy, 1); c.fill();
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

        Q.panel(c, SB.rot.x, SB.rot.y, SB.rot.w, SB.rot.h, 6,
          'rgba(255,255,255,.07)', 'rgba(255,255,255,.14)');
        Q.text(c, '转向 ' + (rot + 1) + '/4', SB.rot.x + SB.rot.w / 2, SB.rot.y + SB.rot.h / 2,
          10.5, '#cfe0f2', 'center', 600);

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
          if (cell && TOOLS[tool] && TOOLS[tool].k !== HAND) {
            var hid = cell.y * N + cell.x;
            var hpx = VX + cellX(hid) - camX, hpy = VY + cellY(hid) - camY;
            c.strokeStyle = 'rgba(234,246,255,.85)';
            c.lineWidth = 1.6;
            diamond(c, hpx, hpy, 1); c.stroke();
          }
        }
      }

      /* ---------------- 启动 ---------------- */
      var loaded = load();
      buildRot();
      if (!loaded) centerOn(N / 2, 13);
      clampCam();
      route();
      recount();
      if (!loaded) {
        hint = '等距大城，四边有入口；按住地图拖，右上小地图跳，左上“转向”换视角';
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
