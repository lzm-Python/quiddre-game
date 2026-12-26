/* 城语 2.0 — 48×48 的等距三维城市：地价、通勤、覆盖、高密度 */
(function () {
  'use strict';
  var Q = window.Q;

  var N = 48;                               /* 48×48 格 */
  var TW = 34, TH = 17;                     /* 等距菱形：宽 34、高 17（2:1） */
  var hw = TW / 2, hh = TH / 2;
  var VX = 6, VY = 88, VW = 528, VH = 540;  /* 视口（相机窗口） */
  var MW = N * TW, MH = N * TH;             /* 等距世界：1632 × 816 */
  var CXW = N * TW / 2;
  var HMAX = 78;                            /* 最高楼高，顶部留白用 */

  var EMPTY = 0, ROAD = 1, RES = 2, COM = 3, IND = 4, OFF = 5, PARK = 6,
    PWR = 7, WAT = 8, SCH = 9, HOS = 10, POL = 11, RESH = 12, COMH = 13, AVE = 14,
    WATER = 15, HILL = 16, BRIDGE = 17, BUS = 18, METRO = 19;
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
    { k: BUS, n: '公交站', c: 240, need: 400 },
    { k: METRO, n: '地铁站', c: 1500, need: 3000 },
    { k: BULL, n: '拆除', c: 15 },
    { k: HAND, n: '移动', c: 0 }
  ];

  var SAVE_KEY = 'quiddre.game.city.v2';

  /* 四季的树色：春新绿、夏深绿、秋黄橙、冬灰绿 */
  var TREE = [
    ['#5cbf82', '#6fd394'],
    ['#3c9560', '#48ad6e'],
    ['#b8702c', '#d18a3a'],
    ['#6d7f78', '#8aa09a']
  ];
  var SEASON_NAME = ['春', '夏', '秋', '冬'];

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
  PAINT[BUS] = ['#20364f', '#5f9ad4'];
  PAINT[METRO] = ['#173a38', '#46c2b4'];
  PAINT[WATER] = ['#103347', '#2d7f9c'];
  PAINT[HILL] = ['#3a3327', '#6d5f45'];
  PAINT[BRIDGE] = ['#39404e', '#7c8898'];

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
  function isRoad(k) { return k === ROAD || k === AVE; }     /* 平的陆路，不含桥 */
  function isWay(k) { return k === ROAD || k === AVE || k === BRIDGE; }  /* 车能走的 */
  function isWet(k) { return k === WATER || k === BRIDGE; }
  /* 站点：公交/地铁，靠路生效 */
  function isStop(k) { return k === BUS || k === METRO; }

  Q.add({
    id: 'city',
    name: '城语',
    tag: '已独立',
    accent: '#4fbf7d',
    desc: '已独立成 Quiddre City，点这张卡直接进新家；没装又没网时，才玩这份冻结在 2.2 的副本',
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
      var wtr = new Float32Array(n);
      var busCov = new Uint8Array(n), metCov = new Uint8Array(n);
      var deepCov = new Uint8Array(n), lineCov = new Uint8Array(n);  /* 深层地铁、自画线路的覆盖 */
      var lines = [];          /* 玩家自己画的线路：{s:[站点 id...], t:站点类型} */
      var drawing = [];        /* 正在画的那条线 */
      var lineMode = false;    /* 线路模式：点站点连线，点空地收线 */

      var money = 25000, month = 0, speed = 1, acc = 0, tax = 1;
      var pop = 0, jobs = 0, jobsC = 0, jobsI = 0, jobsO = 0;
      var hap = 70, unemp = 0, avgLV = 0, avgComm = 0;
      var pwrNeed = 0, pwrSup = 0, watNeed = 0, watSup = 0;
      var nBus = 0, nMet = 0, nDeep = 0;
      var tod = 0.42;   /* 一天中的时刻：0 半夜 0.25 日出 0.5 正午 0.75 日落 */
      var season = 0;   /* 0 春 1 夏 2 秋 3 冬 */
      var rain = 0;     /* 0 晴 1 雨 2 雪 */
      var rainPh = 0;   /* 雨滴动画相位 */
      var cars = [];    /* 路上的车 */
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
        var col = i % 6, row = Math.floor(i / 6);
        BTN.push({ x: 4 + col * 89, y: 716 + row * 52, w: 86, h: 48, t: TOOLS[i] });
      }
      var SB = {
        pause: { x: 336, y: 634, w: 32, h: 24 },
        x1: { x: 372, y: 634, w: 32, h: 24 },
        x2: { x: 408, y: 634, w: 32, h: 24 },
        layer: { x: 448, y: 634, w: 86, h: 24 },
        tax: { x: 448, y: 666, w: 86, h: 26 },
        fresh: { x: 466, y: 898, w: 68, h: 24 },
        rot: { x: VX + 8, y: VY + 8, w: 54, h: 26 },
        line: { x: VX + 8, y: VY + 40, w: 54, h: 26 }
      };
      var MM = { x: VX + VW - 92, y: VY + 8, s: 84 };

      var mm = document.createElement('canvas');
      mm.width = MM.s; mm.height = MM.s;
      var mc = mm.getContext('2d');

      /* 两层缓冲：地表层（地面/水/路/投影）随时辰重画，楼体层只在改动时重画 */
      var gcv = document.createElement('canvas');
      gcv.width = VW; gcv.height = VH;
      var gc = gcv.getContext('2d');
      var fcv = document.createElement('canvas');
      fcv.width = VW; fcv.height = VH;
      var fc = fcv.getContext('2d');
      /* 车自己一层：夹在地表与楼体之间，被楼挡住就自然被挡，不会浮到屋顶上 */
      var ccv = document.createElement('canvas');
      ccv.width = VW; ccv.height = VH;
      var cctx = ccv.getContext('2d');
      /* 影子先在它自己的遮罩层上画成实心轮廓，最后一次性压到地表，重叠处不会越叠越黑 */
      var scv = document.createElement('canvas');
      scv.width = VW; scv.height = VH;
      var sctx = scv.getContext('2d');
      var vDirty = true, gDirty = true, lastTB = -1;
      var lit = [], lamps = [];   /* 夜景：楼窗与大道灯，随楼体层一起重建 */

      /* ---------------- 存档 ---------------- */
      function save() {
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify({
            v: 2, k: Array.prototype.slice.call(kind), l: Array.prototype.slice.call(lvl),
            a: Array.prototype.slice.call(age), r: Array.prototype.slice.call(ruin),
            m: money, t: month, x: Math.round(camX), y: Math.round(camY), tx: tax,
            td: Math.round(tod * 1000) / 1000, ls: lines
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
          if (isFinite(o.td)) tod = o.td;
          if (isFinite(o.x)) camX = o.x;
          if (isFinite(o.y)) camY = o.y;
          if (o.ls && o.ls.length) {
            lines = [];
            for (var li = 0; li < o.ls.length; li++) {
              var ln = o.ls[li];
              if (!ln || !ln.s || ln.s.length < 2) continue;
              lines.push({ s: ln.s.slice(), t: ln.t | 0 });
            }
          }
          return true;
        } catch (e) { return false; }
      }

      /* ---------------- 地形：河、山 ---------------- */
      function genTerrain() {
        var x, y, i, wc, dd, ddx, ddy;
        /* 一条从北边进来、往南流走的河，宽两三格，两岸弯着走 */
        var base = 9 + Math.floor(Math.random() * 4), prev = base, cur = base;
        for (y = 0; y < N; y++) {
          var step = Math.random() < 0.55 ? 0 : (Math.random() < 0.5 ? -1 : 1);
          cur = Q.clamp(cur + step, base - 4, base + 6);
          wc = 2 + (tileHash(y, 7) > 0.5 ? 1 : 0);
          var lo = Math.min(prev, cur), hi = Math.max(prev, cur);
          for (x = lo; x <= hi + wc - 1; x++) {
            if (x < 1 || x >= N - 1) continue;
            if (kind[y * N + x] === EMPTY) kind[y * N + x] = WATER;
          }
          prev = cur;
        }
        /* 东南角一片山，边缘用噪声打散 */
        var hcx = 41, hcy = 39;
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            if (kind[y * N + x] !== EMPTY) continue;
            ddx = x - hcx; ddy = y - hcy;
            dd = Math.sqrt(ddx * ddx + ddy * ddy) + tileHash(x * 7 + 3, y * 5 + 9) * 2.2;
            if (dd < 5.6) kind[y * N + x] = HILL;
          }
        }
        /* 西北再点一小块孤山，地图不至于一边空 */
        for (var k2 = 0; k2 < 9; k2++) {
          x = 4 + Math.floor(Math.random() * 5);
          y = 5 + Math.floor(Math.random() * 5);
          if (kind[y * N + x] === EMPTY) kind[y * N + x] = HILL;
        }
      }

      function hasTerrain() {
        for (var u = 0; u < n; u++) if (kind[u] === WATER || kind[u] === HILL) return true;
        return false;
      }

      /* ---------------- 路网连通 ---------------- */
      function route() {
        conn.fill(0);
        var q = [], head = 0, x, y, id, t2;
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            if (x !== 0 && y !== 0 && x !== N - 1 && y !== N - 1) continue;
            id = y * N + x;
            if (isWay(kind[id])) { conn[id] = 1; q.push(id); }
          }
        }
        while (head < q.length) {
          id = q[head++];
          x = id % N; y = (id / N) | 0;
          if (x > 0) { t2 = id - 1; if (!conn[t2] && isWay(kind[t2])) { conn[t2] = 1; q.push(t2); } }
          if (x < N - 1) { t2 = id + 1; if (!conn[t2] && isWay(kind[t2])) { conn[t2] = 1; q.push(t2); } }
          if (y > 0) { t2 = id - N; if (!conn[t2] && isWay(kind[t2])) { conn[t2] = 1; q.push(t2); } }
          if (y < N - 1) { t2 = id + N; if (!conn[t2] && isWay(kind[t2])) { conn[t2] = 1; q.push(t2); } }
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
            if (x > 0 && isWay(kind[id - 1])) push(id - 1, 0);
            if (x < N - 1 && isWay(kind[id + 1])) push(id + 1, 0);
            if (y > 0 && isWay(kind[id - N])) push(id - N, 0);
            if (y < N - 1 && isWay(kind[id + N])) push(id + N, 0);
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
              if (!conn[t2] || !isWay(kind[t2])) continue;
              nd = b + (kind[t2] === AVE ? 3 : (kind[t2] === BRIDGE ? 7 : W));
              if (nd < rdist[t2] && nd <= maxUnits) push(t2, nd);
            }
          }
        }
      }

      /* ---------------- 统计 + 地价 ---------------- */
      function recount() {
        var p = 0, jC = 0, jI = 0, jO = 0, pr = 0, wr = 0, ps = 0, ws = 0;
        var parkT = 0, scN = 0, hsN = 0, poN = 0, rd = 0, av = 0, pw = 0, wt = 0;
        var bg = 0, x, y, id, k, l;

        poll.fill(0);
        covP.fill(0); covS.fill(0); covH.fill(0); covO.fill(0);
        wtr.fill(0); busCov.fill(0); metCov.fill(0); deepCov.fill(0); lineCov.fill(0);
        nBus = 0; nMet = 0; nDeep = 0;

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
            else if (k === BUS) { nBus++; pr += 0.3; wr += 0.2; }
            else if (k === METRO) { nMet++; if (l === 2) nDeep++; pr += 0.8; wr += 0.5; }
            else if (k === ROAD) rd++;
            else if (k === AVE) av++;
            else if (k === BRIDGE) bg++;
          }
        }

        /* 河景：水面周围三格，地价加一点 */
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            if (!isWet(kind[id])) continue;
            for (var dyr = -3; dyr <= 3; dyr++) {
              for (var dxr = -3; dxr <= 3; dxr++) {
                var ad = Math.abs(dxr) + Math.abs(dyr);
                if (ad > 3) continue;
                var nxr = x + dxr, nyr = y + dyr;
                if (nxr < 0 || nyr < 0 || nxr >= N || nyr >= N) continue;
                var nr = nyr * N + nxr;
                var s = 1 - ad / 4.2;
                if (wtr[nr] < s) wtr[nr] = s;
              }
            }
          }
        }

        /* 公交 8 格、浅层地铁 16 格、深层地铁 24 格的通勤覆盖 */
        function stamp(arr, sx, sy, rr) {
          for (var dyb = -rr; dyb <= rr; dyb++) {
            for (var dxb = -rr; dxb <= rr; dxb++) {
              if (Math.abs(dxb) + Math.abs(dyb) > rr) continue;
              var nxb = sx + dxb, nyb = sy + dyb;
              if (nxb < 0 || nyb < 0 || nxb >= N || nyb >= N) continue;
              arr[nyb * N + nxb] = 1;
            }
          }
        }
        for (y = 0; y < N; y++) {
          for (x = 0; x < N; x++) {
            id = y * N + x;
            k = kind[id];
            if (!isStop(k)) continue;
            if (k === BUS) stamp(busCov, x, y, 8);
            else {
              stamp(metCov, x, y, 16);
              if (lvl[id] === 2) stamp(deepCov, x, y, 24);
            }
          }
        }

        /* 玩家自己画的线路：一条线至少两站，沿线站点周围才算这条线服务到了。
           地铁线压过公交线，所以 lineCov 里 2 比 1 强 */
        for (var li = 0; li < lines.length; li++) {
          var ln = lines[li];
          if (!ln || !ln.s || ln.s.length < 2) continue;
          var lr = ln.t === METRO ? 20 : 10;
          var lv2 = ln.t === METRO ? 2 : 1;
          for (var si = 0; si < ln.s.length; si++) {
            var sid = ln.s[si];
            if (sid < 0 || sid >= n || !isStop(kind[sid])) continue;
            stamp(lineCov, sid % N, (sid / N) | 0, lr);
            if (lv2 === 2) {
              var px2 = sid % N, py2 = (sid / N) | 0;
              for (var dyl = -lr; dyl <= lr; dyl++) {
                for (var dxl = -lr; dxl <= lr; dxl++) {
                  if (Math.abs(dxl) + Math.abs(dyl) > lr) continue;
                  var nxl = px2 + dxl, nyl = py2 + dyl;
                  if (nxl < 0 || nyl < 0 || nxl >= N || nyl >= N) continue;
                  lineCov[nyl * N + nxl] = 2;
                }
              }
            }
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
            - 0.34 * Math.min(1.2, poll[id])
            + 0.08 * wtr[id];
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
              if (isWay(kind[j2]) && conn[j2] && rdist[j2] < 9999) {
                var d4 = rdist[j2] / 5 + Math.abs(dx3) + Math.abs(dy3);
                if (d4 < best) best = d4;
              }
            }
          }
          /* 有站点的住宅，这段路按车票算，通勤时间打折；自己画的线比单站更划算 */
          if (best > 900) commute[id] = 0;
          else {
            var cf3 = 1;
            if (metCov[id]) cf3 = 0.45;
            if (busCov[id]) cf3 = Math.min(cf3, 0.66);
            if (deepCov[id]) cf3 = Math.min(cf3, 0.36);
            if (lineCov[id] === 1) cf3 = Math.min(cf3, 0.58);
            else if (lineCov[id] === 2) cf3 = Math.min(cf3, 0.40);
            commute[id] = best * cf3;
          }
          if (commute[id] > 0) { cmSum += commute[id]; cmN++; }
        }
        avgComm = cmN ? cmSum / cmN : 0;

        hap = 50 + avgLV * 40 - unemp * 32
          + (tax === 0 ? 8 : (tax === 2 ? -14 : 0))
          - (ps < pr ? 12 : 0) - (ws < wr ? 8 : 0)
          - (rain === 1 ? 2 : (rain === 2 ? 1 : 0));
        hap = Q.clamp(hap, 5, 100);

        dR = Q.clamp(0.30 + (jobs - workers * 0.8) / Math.max(30, workers * 1.2), -1, 1);
        dC = Q.clamp((p * 0.25 + 6 - jC) / Math.max(20, p * 0.10), -1, 0.95);
        dI = Q.clamp((p * 0.30 + 10 - jI) / Math.max(20, p * 0.12), -1, 0.9);
        dO = p < 600 ? -1 : Q.clamp((p * 0.10 + 6 - jO) / Math.max(12, p * 0.06), -1, 0.8);

        income = (p * 1.1 + jobs * 0.7) * (tax === 0 ? 0.8 : (tax === 2 ? 1.3 : 1));
        expense = rd * 0.7 + av * 1.2 + bg * 2.4 + pw * 34 + wt * 16
          + nBus * 16 + nMet * 55 + nDeep * 40
          + lines.length * 45
          + scN * 70 + hsN * 120 + poN * 48 + parkT * 6;
      }

      /* ---------------- 月度 ---------------- */
      function tick() {
        month++;
        var prevSeason = season;
        season = Math.floor((month % 12) / 3);
        /* 换季：树色、屋顶雪、草地全变，两层缓存都要重画 */
        if (season !== prevSeason) { vDirty = true; gDirty = true; }
        /* 天气每个月掷一次骰子，冬天落雪，别的季节下雨 */
        if (Math.random() < [0.30, 0.26, 0.20, 0.16][season]) rain = season === 3 ? 2 : 1;
        else rain = 0;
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
            if (isWay(kind[id]) && conn[id]) return true;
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
          if (kind[id] === WATER || kind[id] === HILL) {
            hint = '河和山不用拆，填不了'; hintT = 2;
            host.audio.blip(180, 0.08, 'square', 0.03);
            return;
          }
          var dc = kind[id] === BRIDGE ? 40 : 15;
          if (money < dc) { noMoney(); return; }
          money -= dc;
          kind[id] = EMPTY; lvl[id] = 0; age[id] = 0; ruin[id] = 0;
          host.audio.blip(160, 0.06, 'square', 0.035);
          after();
          return;
        }

        if (isRoad(t.k)) {
          if (kind[id] === t.k || kind[id] === BRIDGE) return;
          if (kind[id] === HILL) {
            hint = '山上是岩石，铺不了路'; hintT = 2;
            host.audio.blip(180, 0.08, 'square', 0.03);
            return;
          }
          var wc = 0;
          if (kind[id] === WATER) {
            if (t.k === AVE) {
              hint = '水面上只能架普通桥，铺不了大道'; hintT = 2;
              host.audio.blip(180, 0.08, 'square', 0.03);
              return;
            }
            wc = t.c * 3;   /* 架桥按路的价钱三倍算 */
          } else if (kind[id] !== EMPTY) {
            return;
          }
          var cost = kind[id] === WATER ? t.c * 3 : t.c;
          if (money < cost) { noMoney(); return; }
          money -= cost;
          kind[id] = wc ? BRIDGE : t.k; lvl[id] = 0; age[id] = 0; ruin[id] = 0;
          host.audio.blip(wc ? 300 : 360, 0.05, 'square', 0.03);
          after();
          return;
        }

        if (kind[id] === WATER) { hint = '水里不能直接建房，先架桥'; hintT = 2; return; }
        if (kind[id] === HILL) { hint = '山体上不能建'; hintT = 2; return; }

        if (isStop(t.k)) {
          var hasWay = false, nb;
          if (tx > 0 && isWay(kind[id - 1])) hasWay = true;
          if (tx < N - 1 && isWay(kind[id + 1])) hasWay = true;
          if (ty > 0 && isWay(kind[id - N])) hasWay = true;
          if (ty < N - 1 && isWay(kind[id + N])) hasWay = true;
          if (!hasWay) {
            hint = '站点要贴着路（或桥）建'; hintT = 2;
            host.audio.blip(180, 0.08, 'square', 0.035);
            return;
          }
        }

        /* 地铁站再点一次：往下挖一层，站还是那个站，覆盖与折扣都更好 */
        if (t.k === METRO && kind[id] === METRO) {
          if (lvl[id] === 2) { hint = '这段已经挖到深层了'; hintT = 2; return; }
          if (pop < 6000) { hint = '人口到 6000 才能下挖深层站'; hintT = 2.4; return; }
          if (money < 1700) { noMoney(); return; }
          money -= 1700; lvl[id] = 2;
          hint = '下挖到深层：覆盖二十四格，通勤再打一折'; hintT = 3;
          host.audio.blip(300, 0.12, 'triangle', 0.05);
          after();
          return;
        }

        var clear = 0;
        if (kind[id] !== EMPTY) {
          if (isWay(kind[id])) { hint = '先拆掉这段路'; hintT = 2; return; }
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

      function after() { pruneLines(); route(); recount(); dirty = true; save(); }

      /* ---------------- 线路：玩家自己画的公交/地铁路线 ---------------- */
      function pruneLines() {
        var i, j, s, out;
        for (i = lines.length - 1; i >= 0; i--) {
          s = lines[i].s; out = [];
          for (j = 0; j < s.length; j++) if (s[j] >= 0 && s[j] < n && isStop(kind[s[j]])) out.push(s[j]);
          if (out.length >= 2) lines[i].s = out; else lines.splice(i, 1);
        }
        for (i = drawing.length - 1; i >= 0; i--) {
          if (!(drawing[i] >= 0 && drawing[i] < n) || !isStop(kind[drawing[i]])) drawing.splice(i, 1);
        }
      }

      function tapLine(tx, ty) {
        var id = ty * N + tx, last = drawing.length - 1;
        if (isStop(kind[id])) {
          if (last >= 0 && drawing[last] === id) {
            drawing.pop();
            hint = '撤掉上一站，现在 ' + drawing.length + ' 站'; hintT = 1.8;
          } else if (drawing.indexOf(id) >= 0) {
            hint = '这一站已经在线上了'; hintT = 1.8;
          } else {
            drawing.push(id);
            hint = '第 ' + drawing.length + ' 站' +
              (drawing.length >= 2 ? '，点空地收线' : '，再点一站'); hintT = 2.6;
          }
          dirty = true;
          host.audio.blip(700 + drawing.length * 20, 0.04, 'sine', 0.025);
          return;
        }
        if (drawing.length >= 2) {
          var metroOnly = true, j;
          for (j = 0; j < drawing.length; j++) if (kind[drawing[j]] !== METRO) metroOnly = false;
          lines.push({ s: drawing.slice(), t: metroOnly ? METRO : BUS });
          hint = '线路 ' + lines.length + ' 收好：' + drawing.length + ' 站，每月 45 元';
          hintT = 3.6;
          drawing.length = 0;
          host.audio.blip(520, 0.14, 'triangle', 0.05);
          recount(); dirty = true; save();
        } else {
          hint = '一条线至少要两站'; hintT = 2;
          host.audio.blip(180, 0.08, 'square', 0.03);
        }
      }

      /* ---------------- 路上的车 ---------------- */
      var CARCOL = ['#d8dee8', '#c9554f', '#4f7fc9', '#d8b04a', '#8f9bab', '#c9c9d4'];

      function carNext(a, prev) {
        var x = a % N, y = (a / N) | 0, cand = [], t2, no = -1, i;
        if (x > 0) { t2 = a - 1; if (isWay(kind[t2]) && conn[t2]) cand.push(t2); }
        if (x < N - 1) { t2 = a + 1; if (isWay(kind[t2]) && conn[t2]) cand.push(t2); }
        if (y > 0) { t2 = a - N; if (isWay(kind[t2]) && conn[t2]) cand.push(t2); }
        if (y < N - 1) { t2 = a + N; if (isWay(kind[t2]) && conn[t2]) cand.push(t2); }
        if (!cand.length) return -1;
        for (i = 0; i < cand.length; i++) if (cand[i] === prev) no = i;
        if (no >= 0 && cand.length > 1) cand.splice(no, 1);
        return cand[(Math.random() * cand.length) | 0];
      }

      function ensureCars() {
        var want = Math.min(110, Math.round(pop / 140) + (pop > 200 ? 6 : 0));
        while (cars.length > want) cars.pop();
        var guard = 0, a, b;
        while (cars.length < want && guard++ < 500) {
          a = (Math.random() * n) | 0;
          if (!isWay(kind[a]) || !conn[a]) continue;
          b = carNext(a, -1);
          if (b < 0) continue;
          cars.push({
            a: a, b: b, p: Math.random(), prev: a,
            spd: 1.5 + Math.random() * 0.8,
            col: CARCOL[(Math.random() * CARCOL.length) | 0]
          });
        }
      }

      function updateCars(dt) {
        ensureCars();
        var i, c2, nb;
        for (i = 0; i < cars.length; i++) {
          c2 = cars[i];
          if (!isWay(kind[c2.a])) { cars.splice(i--, 1); continue; }
          if (c2.b < 0) {
            nb = carNext(c2.a, c2.prev);
            if (nb < 0) continue;
            c2.b = nb; c2.p = 0;
          }
          c2.p += dt * c2.spd;
          while (c2.p >= 1) {
            c2.p -= 1;
            c2.prev = c2.a; c2.a = c2.b;
            nb = carNext(c2.a, c2.prev);
            if (nb < 0) { c2.b = -1; c2.p = 0; break; }
            c2.b = nb;
          }
        }
      }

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
        if (hit(SB.line, px, py)) {
          lineMode = !lineMode;
          if (!lineMode) drawing.length = 0;
          hint = lineMode ? '线路模式：点站点一站一站连，点空地收线' : '收起线路笔';
          hintT = 3;
          host.audio.blip(660, 0.05, 'sine', 0.025);
          dirty = true;
          return;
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

        if (lineMode) {
          var cl = tileAt(px, py);
          if (cl) tapLine(cl.x, cl.y);
          return;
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
        tod = 0.4;
        season = 0; rain = 0; cars.length = 0; lines.length = 0; drawing.length = 0;
        lineMode = false;
        genTerrain();
        rot = 0; buildRot(); centerOn(N / 2, N / 2);
        dirty = true; save();
        hint = '新城开张：西边有河、东南有山，先架一条桥接进来'; hintT = 4;
        host.audio.blip(480, 0.09, 'triangle', 0.04);
      }

      /* ---------------- 更新 ---------------- */
      function update(dt) {
        if (hintT > 0) hintT -= dt;

        if (!dead && speed > 0) {
          acc += dt * speed;
          while (acc >= 1.5) { acc -= 1.5; tick(); }
          /* 昼夜：一天走完约十八秒，暂停时天色也停 */
          tod = (tod + dt * speed * 0.055) % 1;
          updateCars(dt * speed);
          rainPh += dt * speed * 0.55;
        } else if (dead) {
          updateCars(dt);   /* 破产之后车还开一会儿，画面不至于死掉 */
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
            } else if (k === WATER) mc.fillStyle = '#1d5878';
            else if (k === HILL) mc.fillStyle = '#4a3f2c';
            else if (k === BRIDGE) mc.fillStyle = '#9aa6b4';
            else if (isWay(k)) mc.fillStyle = k === AVE ? '#8c7a3a' : '#5a6472';
            else if (k === BUS) mc.fillStyle = '#5f9ad4';
            else if (k === METRO) mc.fillStyle = '#46c2b4';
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

      /* 一块地皮的影子：脚下那块菱形沿太阳方向扫过去形成的轮廓（凸包，六到八个点），
         一笔填实，所以不会有拼接缝，也不会在两层之间透光 */
      function shadowPoly(c, x0, y0, ox, oy) {
        var pts = [
          [x0 - hw, y0], [x0, y0 - hh], [x0 + hw, y0], [x0, y0 + hh],
          [x0 - hw + ox, y0 + oy], [x0 + ox, y0 - hh + oy],
          [x0 + hw + ox, y0 + oy], [x0 + ox, y0 + hh + oy]
        ];
        pts.sort(function (a, b) { return a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]; });
        function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
        var lo = [], up = [], i;
        for (i = 0; i < 8; i++) {
          while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop();
          lo.push(pts[i]);
        }
        for (i = 7; i >= 0; i--) {
          while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop();
          up.push(pts[i]);
        }
        lo.pop(); up.pop();
        var h2 = lo.concat(up);
        c.beginPath();
        c.moveTo(h2[0][0], h2[0][1]);
        for (i = 1; i < h2.length; i++) c.lineTo(h2[i][0], h2[i][1]);
        c.closePath();
        c.fill();
      }

      /* 一条线路：站点连线 + 站点圆点。先描一层暗边，压在楼上也不会糊 */
      function paintPoly(c, arr, color, dash) {
        if (!arr || !arr.length) return;
        var i, px, py;
        c.lineJoin = 'round';
        c.lineCap = 'round';
        if (dash) c.setLineDash([5, 4]);
        c.strokeStyle = 'rgba(4,10,14,.75)';
        c.lineWidth = 4.6;
        c.beginPath();
        for (i = 0; i < arr.length; i++) {
          px = VX + cellX(arr[i]) - camX; py = VY + cellY(arr[i]) - camY;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
        c.strokeStyle = color;
        c.lineWidth = 2.4;
        c.stroke();
        c.setLineDash([]);
        for (i = 0; i < arr.length; i++) {
          px = VX + cellX(arr[i]) - camX; py = VY + cellY(arr[i]) - camY;
          c.fillStyle = 'rgba(4,10,14,.8)';
          c.beginPath(); c.arc(px, py, 4.4, 0, 6.2832); c.fill();
          c.fillStyle = color;
          c.beginPath(); c.arc(px, py, 3, 0, 6.2832); c.fill();
        }
      }

      /* 线路层：画在楼体之上，玩家的公交/地铁网一眼就能连起来看 */
      function drawLines(c) {
        if (!lines.length && !drawing.length) return;
        c.save();
        c.beginPath(); c.rect(VX, VY, VW, VH); c.clip();
        for (var lj = 0; lj < lines.length; lj++) {
          paintPoly(c, lines[lj].s, lines[lj].t === METRO ? '#46c2b4' : '#6aa6e0', false);
        }
        if (drawing.length) paintPoly(c, drawing, '#eaf6ff', true);
        c.restore();
      }

      /* 路上的车：每辆车在两格之间插值走，到站就换下一格。画在车层（相对 VX/VY） */
      function drawCars() {
        var c = cctx;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, VW, VH);
        if (!cars.length) return;
        c.save();
        c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
        for (var i = 0; i < cars.length; i++) {
          var cr = cars[i];
          if (cr.b < 0) continue;
          var ax = cellX(cr.a) - camX, ay = cellY(cr.a) - camY;
          var bx = cellX(cr.b) - camX, by = cellY(cr.b) - camY;
          if (Math.abs(ax - bx) > 60 || Math.abs(ay - by) > 60) continue;
          var px = ax + (bx - ax) * cr.p, py = ay + (by - ay) * cr.p;
          if (px < -10 || px > VW + 10 || py < -10 || py > VH + 10) continue;
          var hor = Math.abs(bx - ax) >= Math.abs(by - ay);
          c.fillStyle = 'rgba(0,0,0,.38)';
          c.fillRect(px - 3.6, py + 1.6, 7.2, 2);
          c.fillStyle = cr.col;
          if (hor) c.fillRect(px - 3.4, py - 3, 6.8, 4.2);
          else c.fillRect(px - 2.6, py - 4, 5.2, 6.4);
          c.fillStyle = 'rgba(255,255,255,.46)';
          if (hor) c.fillRect(px - 2.4, py - 3.9, 4.8, 1.3);
          else c.fillRect(px - 1.6, py - 4.8, 3.2, 1.4);
          if (night > 0.25) {
            c.fillStyle = 'rgba(255,236,170,' + (0.5 * night).toFixed(2) + ')';
            c.fillRect(px - 0.7, py - 1.1, 1.4, 1.4);
          }
        }
        /* 夜里车跟着压暗，只压车像素 */
        if (night > 0.02) {
          c.globalCompositeOperation = 'source-atop';
          c.fillStyle = 'rgba(10,22,40,' + (night * 0.52).toFixed(2) + ')';
          c.fillRect(0, 0, VW, VH);
          c.globalCompositeOperation = 'source-over';
        }
        c.restore();
      }

      function oval(c, x, y, rx, ry) {        c.save(); c.translate(x, y); c.scale(1, ry / rx);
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
        /* 冬天屋顶压一层雪 */
        if (season === 3 && h > 2) {
          c.fillStyle = 'rgba(224,240,255,.26)';
          c.fill();
        }
      }

      /* ---------------- 太阳与阴影 ---------------- */
      var sunUp = 1, sunDX = 0.4, sunDY = 0.3, shA = 0, night = 0;
      function sunCalc() {
        sunUp = Math.sin((tod - 0.25) * 6.2832);
        var a = tod * 6.2832;
        var len = 0.86 / Math.max(0.3, sunUp);
        sunDX = Math.cos(a) * len;
        sunDY = Math.sin(a) * len * 0.58;
        shA = Q.clamp(sunUp * 1.1, 0, 0.52);
        night = Q.clamp(-sunUp * 1.35, 0, 1);
      }

      /* 一块地的立体高度：地面阴影与楼体层共用同一份，影子才不会比楼短 */
      function tileH(k, id, x, y) {
        var hi;
        if (k === HILL) return 10 + tileHash(x * 11 + 5, y * 13 + 7) * 8;
        if (k === PWR) return 17;
        if (k === HOS) return 15;
        if (k === SCH || k === WAT || k === POL) return 12;
        if (k === BUS) return 8;
        if (k === METRO) return 7;
        if (isZone(k)) {
          if (lvl[id] === 0) return 0;
          hi = (k === RESH || k === COMH || k === OFF) ? 1 : 0;
          return Math.min(hi ? 56 : 34, 6 + lvl[id] * (hi ? 12 : 7.5) +
            tileHash(x * 3 + 1, y * 5 + 2) * 9);
        }
        return 0;
      }

      /* ---------------- 地表层：地面、河、路、桥下水、投影 ---------------- */
      function drawGround() {
        var c = gc;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, VW, VH);
        c.fillStyle = '#070d12';
        c.fillRect(0, 0, VW, VH);
        c.setTransform(1, 0, 0, 1, -VX, -VY);
        c.save();
        c.beginPath(); c.rect(VX, VY, VW, VH); c.clip();

        sunCalc();
        var d, rx, ry, r0, r1, id, k, x, y, cx, cy;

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
            k = kind[id];

            /* 河：整块铺满水色，相邻水格拼成一整条，不画内圈免得出缝 */
            if (k === WATER || k === BRIDGE) {
              c.fillStyle = tileHash(x, y) > 0.5 ? '#16586f' : '#14506a';
              diamond(c, cx, cy, 0); c.fill();
              c.fillStyle = 'rgba(150,225,250,.10)';
              c.beginPath();
              c.moveTo(cx - hw, cy); c.lineTo(cx, cy - hh); c.lineTo(cx + hw, cy);
              c.closePath(); c.fill();
              c.strokeStyle = 'rgba(190,245,255,.32)';
              c.lineWidth = 1.1;
              c.beginPath();
              c.moveTo(cx - 9, cy - 1.5); c.lineTo(cx - 2, cy - 4);
              c.moveTo(cx + 2, cy + 3.5); c.lineTo(cx + 9, cy + 1);
              c.stroke();
              /* 岸线：四个方向上只要有陆地，就画一道沙色边 */
              c.strokeStyle = 'rgba(196,178,130,.55)';
              c.lineWidth = 1.6;
              c.beginPath();
              if (x > 0 && !isWet(kind[id - 1])) { c.moveTo(cx - hw, cy); c.lineTo(cx, cy - hh); }
              if (x < N - 1 && !isWet(kind[id + 1])) { c.moveTo(cx + hw, cy); c.lineTo(cx, cy + hh); }
              if (y > 0 && !isWet(kind[id - N])) { c.moveTo(cx, cy - hh); c.lineTo(cx + hw, cy); }
              if (y < N - 1 && !isWet(kind[id + N])) { c.moveTo(cx - hw, cy); c.lineTo(cx, cy + hh); }
              c.stroke();
              continue;
            }

            /* 路：菱形 + 朝连通方向的引线 */
            if (isWay(k)) {
              var ave = k === AVE;
              c.fillStyle = ave ? '#4b5568' : '#3c4657';
              diamond(c, cx, cy, 0); c.fill();
              c.strokeStyle = 'rgba(255,255,255,.10)';
              c.lineWidth = 1;
              diamond(c, cx, cy, 2.6); c.stroke();
              c.strokeStyle = ave ? 'rgba(255,214,107,.72)' : 'rgba(196,212,230,.4)';
              c.lineWidth = ave ? 2.2 : 1.3;
              c.beginPath();
              if (x > 0 && isWay(kind[id - 1])) { c.moveTo(cx, cy); c.lineTo(cx - hw / 2, cy - hh / 2); }
              if (x < N - 1 && isWay(kind[id + 1])) { c.moveTo(cx, cy); c.lineTo(cx + hw / 2, cy + hh / 2); }
              if (y > 0 && isWay(kind[id - N])) { c.moveTo(cx, cy); c.lineTo(cx + hw / 2, cy - hh / 2); }
              if (y < N - 1 && isWay(kind[id + N])) { c.moveTo(cx, cy); c.lineTo(cx - hw / 2, cy + hh / 2); }
              c.stroke();
              if (ave) {
                c.fillStyle = 'rgba(255,214,107,.85)';
                c.beginPath(); c.arc(cx, cy, 2, 0, 6.2832); c.fill();
              }
              continue;
            }

            /* 公园草坪（树在楼体层）。冬天换成雪地 */
            if (k === PARK) {
              if (season === 3) {
                c.fillStyle = '#1b2a31'; diamond(c, cx, cy, 0); c.fill();
                c.fillStyle = '#37505a'; diamond(c, cx, cy, 2.5); c.fill();
                c.fillStyle = 'rgba(226,242,255,.16)';
                diamond(c, cx, cy, 6); c.fill();
                continue;
              }
              c.fillStyle = '#13291d'; diamond(c, cx, cy, 0); c.fill();
              c.fillStyle = '#204f36'; diamond(c, cx, cy, 2.5); c.fill();
              c.fillStyle = 'rgba(79,191,125,.10)';
              diamond(c, cx, cy, 6); c.fill();
              continue;
            }

            if (k === EMPTY) {
              c.fillStyle = season === 3
                ? (tileHash(x, y) > 0.5 ? '#1b262c' : '#18232a')
                : (tileHash(x, y) > 0.5 ? '#121e26' : '#101b22');
              diamond(c, cx, cy, 0); c.fill();
              c.strokeStyle = 'rgba(120,170,200,.07)';
              c.lineWidth = 1;
              diamond(c, cx, cy, 0.5); c.stroke();
              continue;
            }

            /* 其余（楼、站、山）脚下都压一块地皮 */
            c.fillStyle = '#0f1a21';
            diamond(c, cx, cy, 0); c.fill();
          }
        }

        /* 投影：把楼的影子顺着太阳方向整块拉在地面上 */
        if (shA > 0.02) {
          sctx.setTransform(1, 0, 0, 1, 0, 0);
          sctx.clearRect(0, 0, VW, VH);
          sctx.setTransform(1, 0, 0, 1, -VX, -VY);
          sctx.fillStyle = '#04070b';
          for (d = 0; d <= 2 * N - 2; d++) {
            r0 = Math.max(0, d - (N - 1)); r1 = Math.min(N - 1, d);
            for (rx = r0; rx <= r1; rx++) {
              ry = d - rx;
              cx = VX + (rx - ry) * hw + CXW - camX;
              cy = VY + (rx + ry) * hh + hh - camY;
              if (cx < VX - TW - 40 || cx > VX + VW + TW + 40) continue;
              if (cy < VY - HMAX - 60 || cy > VY + VH + TW + 40) continue;
              id = idAt[ry * N + rx];
              if (id < 0) continue;
              x = id % N; y = (id / N) | 0;
              k = kind[id];
              var hh2 = tileH(k, id, x, y);
              if (hh2 <= 0) continue;
              shadowPoly(sctx, cx, cy, sunDX * hh2, sunDY * hh2);
            }
          }
          /* 一次合成，影子重叠的地方不会越叠越黑 */
          c.setTransform(1, 0, 0, 1, 0, 0);
          c.globalAlpha = Math.min(0.46, shA * 0.9);
          c.drawImage(scv, 0, 0);
          c.globalAlpha = 1;
          c.setTransform(1, 0, 0, 1, -VX, -VY);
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

        c.restore();
        gDirty = false;
      }

      /* ---------------- 楼体层：方块、树、山、桥面、站点、图层 ---------------- */
      function drawTowers() {
        var c = fc;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, VW, VH);
        c.setTransform(1, 0, 0, 1, -VX, -VY);
        c.save();
        c.beginPath(); c.rect(VX, VY, VW, VH); c.clip();

        lit.length = 0; lamps.length = 0;
        var d, rx, ry, r0, r1, id, k, l, x, y, cx, cy, p, hgt, ins2, hi;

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

            /* 桥面：架在水上的一条窄板，两侧有栏杆 */
            if (k === BRIDGE) {
              box3(c, cx, cy, 5, PAINT3[BRIDGE], 4.5);
              c.fillStyle = 'rgba(210,226,240,.5)';
              c.beginPath();
              c.moveTo(cx - hw + 4, cy - 5); c.lineTo(cx, cy + hh - 2.5 - 5);
              c.moveTo(cx + hw - 4, cy - 5); c.lineTo(cx, cy + hh - 2.5 - 5);
              c.strokeStyle = 'rgba(210,226,240,.45)'; c.lineWidth = 1; c.stroke();
              continue;
            }

            if (k === EMPTY || k === WATER) continue;
            if (isWay(k)) {
              if (k === AVE) lamps.push({ x: cx, y: cy - 1 });
              continue;
            }

            /* 公园：三棵带影的树 */
            if (k === PARK) {
              var tg = tileHash(x + 5, y + 9), ti, ox, oy;
              for (ti = 0; ti < 3; ti++) {
                ox = (ti - 1) * 6.5 + (tg - 0.5) * 4;
                oy = (ti % 2 ? 3 : -2.5) + (tg - 0.5) * 3;
                c.fillStyle = 'rgba(0,0,0,.3)';
                oval(c, cx + ox + 1.5, cy + oy + 3.5, 4, 2); c.fill();
                c.fillStyle = ti === 1 ? TREE[season][1] : TREE[season][0];
                c.beginPath(); c.arc(cx + ox, cy + oy, 4, 0, 6.2832); c.fill();
                c.fillStyle = 'rgba(255,255,255,.15)';
                c.beginPath(); c.arc(cx + ox - 1.3, cy + oy - 1.5, 1.5, 0, 6.2832); c.fill();
              }
              continue;
            }

            /* 山：一整块岩体，顶上几道折面 */
            if (k === HILL) {
              hgt = tileH(k, id, x, y);
              c.fillStyle = 'rgba(0,0,0,.34)';
              diamond(c, cx, cy + 1.5, 2.5); c.fill();
              box3(c, cx, cy, hgt, ['#4a4232', '#6a5c44', '#8b7a5c'], 2.5);
              c.fillStyle = 'rgba(255,240,210,.10)';
              c.beginPath();
              c.moveTo(cx - 8, cy - hgt + 1); c.lineTo(cx - 2, cy - hgt - 3.5);
              c.lineTo(cx + 5, cy - hgt + 0.5); c.closePath(); c.fill();
              c.strokeStyle = 'rgba(20,16,10,.45)'; c.lineWidth = 1;
              c.beginPath();
              c.moveTo(cx - 11, cy - hgt * 0.4); c.lineTo(cx - 4, cy - hgt * 0.55);
              c.moveTo(cx + 2, cy - 1); c.lineTo(cx + 10, cy - hgt * 0.32);
              c.stroke();
              continue;
            }

            /* 电站、水塔、学校、医院、警局：矮块 + 屋顶标记 */
            if (k === PWR || k === WAT || k === SCH || k === HOS || k === POL) {
              hgt = k === PWR ? 17 : (k === HOS ? 15 : 12);
              c.fillStyle = 'rgba(0,0,0,.35)';
              diamond(c, cx, cy + 1.5, 2.5); c.fill();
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

            /* 公交站：小亭子加一块蓝牌；地铁站：矮块加一个 M 牌 */
            if (isStop(k)) {
              var sh = k === BUS ? 8 : 7;
              box3(c, cx, cy, sh, PAINT3[k], 5);
              var sy2 = cy - sh;
              if (k === BUS) {
                c.strokeStyle = 'rgba(180,214,246,.9)'; c.lineWidth = 1.2;
                c.beginPath(); c.moveTo(cx + 1, sy2); c.lineTo(cx + 1, sy2 - 9); c.stroke();
                c.fillStyle = 'rgba(95,154,212,.95)';
                Q.rr(c, cx + 1, sy2 - 15, 9, 7, 1.5); c.fill();
                c.fillStyle = 'rgba(230,244,255,.9)';
                c.fillRect(cx + 4.5, sy2 - 12.5, 1, 3.5);
              } else {
                c.fillStyle = 'rgba(70,194,180,.95)';
                Q.rr(c, cx - 4.5, sy2 - 10, 9, 7, 1.5); c.fill();
                c.fillStyle = 'rgba(10,40,38,.9)';
                c.fillRect(cx - 2.6, sy2 - 9, 5.2, 1.4);
                c.fillRect(cx - 1, sy2 - 7.2, 2, 1.6);
              }
              continue;
            }

            if (!isZone(k)) continue;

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

            hgt = tileH(k, id, x, y);

            var th = tileHash(x * 5 + 3, y * 7 + 1);
            ins2 = hi ? (3 + (th > 0.62 ? 1 : 0)) : (3.6 + th * 1.8);
            box3(c, cx, cy, hgt, p, ins2);

            /* 高楼再叠一层退台，天际线不至于全是方板 */
            if (l >= 3 && hgt > 24) {
              box3(c, cx, cy, hgt * 0.3, p, ins2 + 5.5, hgt);
            }

            /* 右立面开窗（白天的窗偏冷白） */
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

            /* 记下这栋楼夜里亮窗的位置 */
            if (hgt > 10) lit.push({ x: cx + 4.5, y: cy - hgt * 0.62 });

            /* 楼越老越暗 */
            if (age[id] > 90) {
              c.globalAlpha = Math.min(0.38, (age[id] - 90) / 200);
              c.fillStyle = '#0a0f13';
              diamond(c, cx, cy, 3); c.fill();
              c.globalAlpha = 1;
            }
          }
        }

        /* 图层覆盖（画在楼体层最上面，跟着楼一起缓存） */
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
              if (layer !== 3 && (k === EMPTY || isWay(k) || k === WATER)) continue;
              if (layer === 1) {
                if (k === EMPTY || isWay(k) || k === PWR || k === WATER || k === HILL) continue;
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
        dirty = false;
      }

      function fmtK(v) {
        v = Math.round(v);
        if (v >= 10000) return Math.round(v / 1000) + 'k';
        if (v >= 1000) return (v / 1000).toFixed(1) + 'k';
        return String(v);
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
        Q.text(c, '电', 6, 646, 10, '#8b9bb0', 'left', 600);
        bar(18, 638, 70, 12, pwrSup ? pwrNeed / pwrSup : (pwrNeed ? 2 : 0),
          pwrSup >= pwrNeed ? '#ffd66b' : '#ff5c8a');
        Q.text(c, fmtK(pr2) + '/' + fmtK(ps2), 92, 646, 8.5,
          ps2 >= pr2 ? '#8b9bb0' : '#ff8fa8', 'left', 500);
        Q.text(c, '水', 152, 646, 10, '#8b9bb0', 'left', 600);
        bar(164, 638, 70, 12, watSup ? watNeed / watSup : (watNeed ? 2 : 0),
          watSup >= watNeed ? '#58c8e0' : '#ff5c8a');
        Q.text(c, fmtK(wr2) + '/' + fmtK(ws2), 238, 646, 8.5,
          ws2 >= wr2 ? '#8b9bb0' : '#ff8fa8', 'left', 500);
        Q.text(c, '通勤 ' + Math.round(avgComm) + ' 格', 300, 646, 9.5, '#7f8ea3', 'left', 500);

        /* 天色 + 季节天气 */
        var hh3 = Math.floor(tod * 24), mm3 = Math.floor((tod * 24 - hh3) * 60);
        var clock = (hh3 < 10 ? '0' : '') + hh3 + ':' + (mm3 < 10 ? '0' : '') + mm3;
        var wname = rain === 1 ? '雨' : (rain === 2 ? '雪' : '');
        Q.text(c, SEASON_NAME[season] + (wname ? '·' + wname : '') + ' ' + clock, 518, 646, 9.5,
          night > 0.35 ? '#9fb6ff' : (rain ? '#8fb8d8' : '#ffd6a0'), 'right', 500);

        /* RCI */
        var bars = [['住', dR, '#4fbf7d'], ['商', dC, '#5a90cf'], ['工', dI, '#b08b3a']];
        for (i = 0; i < 3; i++) {
          Q.text(c, bars[i][0], 6 + i * 32, 680, 10, '#7f8ea3', 'left', 500);
          bar(22 + i * 32, 674, 12, 12, (bars[i][1] + 1) / 2, bars[i][2]);
        }
        Q.text(c, '满意 ' + Math.round(hap), 108, 680, 10.5,
          hap > 60 ? '#8b9bb0' : '#ff8fa8', 'left', 500);
        Q.text(c, '地价 ' + Math.round(avgLV * 100), 176, 680, 10.5, '#8b9bb0', 'left', 500);
        Q.text(c, '公交 ' + nBus + ' · 地铁 ' + nMet + (nDeep ? '(深' + nDeep + ')' : '') +
          ' · 线 ' + lines.length, 244, 680, 9.5, '#7f8ea3', 'left', 500);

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

        /* 线路笔 */
        Q.panel(c, SB.line.x, SB.line.y, SB.line.w, SB.line.h, 6,
          lineMode ? 'rgba(106,166,224,.26)' : 'rgba(255,255,255,.07)',
          lineMode ? 'rgba(140,196,255,.7)' : 'rgba(255,255,255,.14)');
        Q.text(c, lineMode ? '画线中' : '线路', SB.line.x + SB.line.w / 2,
          SB.line.y + SB.line.h / 2, 10, lineMode ? '#dcecff' : '#cfe0f2', 'center', 600);

        Q.panel(c, SB.tax.x, SB.tax.y, SB.tax.w, SB.tax.h, 6,
          tax === 2 ? 'rgba(255,92,138,.14)' : 'rgba(255,255,255,.05)', 'rgba(255,255,255,.08)');
        Q.text(c, '税 ' + ['低', '中', '高'][tax],
          SB.tax.x + SB.tax.w / 2, SB.tax.y + SB.tax.h / 2, 10.5,
          tax === 2 ? '#ff8fa8' : '#9fb0c6', 'center', 600);

        /* 提示 */
        if (hintT > 0) {
          c.globalAlpha = Math.min(1, hintT * 1.6);
          Q.text(c, hint, 22, 704, 10, '#9fb0c6', 'left', 400);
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
          drawToolIcon(c, tl.k, bt.x + 16, bt.y + 25, on ? 1 : 0.72);
          Q.text(c, tl.n, bt.x + 30, bt.y + 20, 10.5,
            locked ? '#4d5a70' : (on ? '#eaf6ff' : '#b9c7d8'), 'left', 600);
          Q.text(c, locked ? ('需 ' + tl.need) : (tl.c ? (tl.c + ' 元') : '拖动'),
            bt.x + 30, bt.y + 36, 8.5, locked ? '#7a5cff' : '#5d6c82', 'left', 400);
        }

        /* 小地图 */
        c.globalAlpha = 0.9;
        c.drawImage(mm, MM.x, MM.y);
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(255,255,255,.18)';
        c.strokeRect(MM.x - .5, MM.y - .5, MM.s + 1, MM.s + 1);

        /* 底部 */
        Q.text(c, '拖动连片划地 · 湖蓝=河 灰=桥 · 公交站 8 格、地铁站 16 格内通勤打折',
          22, 884, 9.5, '#3f4b5f', 'left', 400);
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
        } else if (k === BUS) {
          c.fillStyle = '#5f9ad4';
          Q.rr(c, cx - 8, cy - 4, 16, 9, 2); c.fill();
          c.fillStyle = 'rgba(16,30,48,.7)';
          c.fillRect(cx - 5.5, cy - 2, 4.5, 3.6);
          c.fillRect(cx + 1, cy - 2, 4.5, 3.6);
          c.fillStyle = '#20364f';
          c.beginPath(); c.arc(cx - 5, cy + 6, 2, 0, 6.2832); c.fill();
          c.beginPath(); c.arc(cx + 5, cy + 6, 2, 0, 6.2832); c.fill();
        } else if (k === METRO) {
          c.strokeStyle = '#46c2b4';
          c.lineWidth = 1.6;
          c.beginPath(); c.arc(cx, cy, 8, 0, 6.2832); c.stroke();
          c.fillStyle = '#46c2b4';
          c.fillRect(cx - 3.5, cy - 4.5, 1.8, 9);
          c.fillRect(cx + 1.7, cy - 4.5, 1.8, 9);
          c.beginPath();
          c.moveTo(cx - 3.5, cy - 4.5); c.lineTo(cx, cy + 0.6); c.lineTo(cx + 3.5, cy - 4.5);
          c.stroke();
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

        /* 天色一变（约每小时的 1/18），地表层重算影子方向 */
        var tb = Math.floor(tod * 18);
        if (tb !== lastTB) { lastTB = tb; gDirty = true; }

        if (dirty || vDirty || gDirty) {
          if (dirty || vDirty) drawTowers();
          drawGround();
          vDirty = false;
        }

        drawCars();
        c.drawImage(gcv, VX, VY);
        c.drawImage(ccv, VX, VY);
        c.drawImage(fcv, VX, VY);

        /* 线路：压在楼体之上，公交线蓝、地铁线青 */
        drawLines(c);

        /* 雨雪：屏幕空间的一层，压在城上、压在界面下 */
        if (rain === 1) {
          c.save();
          c.beginPath(); c.rect(VX, VY, VW, VH); c.clip();
          c.fillStyle = 'rgba(58,98,140,.16)';
          c.fillRect(VX, VY, VW, VH);
          c.strokeStyle = 'rgba(188,216,244,.55)';
          c.lineWidth = 1.1;
          c.beginPath();
          for (var ri = 0; ri < 220; ri++) {
            var rx2 = VX + ((ri * 83 + Math.floor(rainPh * 30) * 37) % VW);
            var ry2 = VY + ((ri * 47 + Math.floor(rainPh * 90) * 23) % VH);
            c.moveTo(rx2, ry2); c.lineTo(rx2 - 2.6, ry2 + 11);
          }
          c.stroke();
          c.restore();
        } else if (rain === 2) {
          c.save();
          c.beginPath(); c.rect(VX, VY, VW, VH); c.clip();
          c.fillStyle = 'rgba(206,224,244,.08)';
          c.fillRect(VX, VY, VW, VH);
          c.fillStyle = 'rgba(232,244,255,.85)';
          for (var si2 = 0; si2 < 130; si2++) {
            var sx2 = VX + ((si2 * 97 + Math.floor(rainPh * 18) * 31 + (si2 % 3) * 9) % VW);
            var sy2 = VY + ((si2 * 61 + Math.floor(rainPh * 26) * 17) % VH);
            var ssz = si2 % 5 === 0 ? 3 : 2;
            c.fillRect(sx2, sy2, ssz, ssz);
          }
          c.restore();
        }

        /* 夜：压一层冷蓝，再把楼窗和大道的灯点亮 */
        sunCalc();
        if (night > 0.02) {
          c.fillStyle = 'rgba(10,18,46,' + (night * 0.55) + ')';
          c.fillRect(VX, VY, VW, VH);
        }
        if (night > 0.18) {
          var la = Math.min(1, (night - 0.18) / 0.45), li;
          c.save();
          c.beginPath(); c.rect(VX, VY, VW, VH); c.clip();
          c.fillStyle = 'rgba(255,226,150,' + (0.9 * la) + ')';
          for (li = 0; li < lit.length; li++) c.fillRect(lit[li].x, lit[li].y, 2.2, 2.2);
          c.fillStyle = 'rgba(255,196,110,' + (0.8 * la) + ')';
          for (li = 0; li < lamps.length; li++) {
            c.beginPath(); c.arc(lamps[li].x, lamps[li].y, 2.2, 0, 6.2832); c.fill();
          }
          /* 灯下面一小圈光晕 */
          c.fillStyle = 'rgba(255,206,120,' + (0.16 * la) + ')';
          for (li = 0; li < lamps.length; li++) {
            c.beginPath(); c.arc(lamps[li].x, lamps[li].y, 6, 0, 6.2832); c.fill();
          }
          c.restore();
        }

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
      if (loaded && !hasTerrain()) {
        var built0 = 0;
        for (var u0 = 0; u0 < n; u0++) if (kind[u0] !== EMPTY) built0++;
        if (built0 === 0) genTerrain();   /* 老的空城也补上河和山 */
      } else if (!loaded) {
        genTerrain();                     /* 第一座城也照旧有河有山 */
      }
      buildRot();
      if (!loaded) centerOn(N / 2, 13);
      clampCam();
      route();
      recount();
      if (!loaded) {
        hint = '等距大城，河可以架桥；按住地图拖，右上小地图跳，左上“转向”换视角';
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
