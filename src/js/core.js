/* Quiddre Game 1.0 — 内核：存档 / 音效 / 输入 / 视口 / 绘制工具 */
(function () {
  'use strict';

  var W = 540, H = 960;
  var Q = window.Q = { W: W, H: H, games: [], byId: {}, VERSION: '1.0.0' };

  Q.add = function (g) { Q.games.push(g); Q.byId[g.id] = g; };
  Q.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  Q.rand = function (a, b) { return a + Math.random() * (b - a); };
  Q.randi = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  Q.dist = function (x1, y1, x2, y2) {
    var dx = x1 - x2, dy = y1 - y2;
    return Math.sqrt(dx * dx + dy * dy);
  };

  Q.rr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  Q.text = function (ctx, s, x, y, size, color, align, weight) {
    ctx.font = (weight || 600) + ' ' + size + 'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
    ctx.fillStyle = color || '#e8f2ff';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  };

  Q.panel = function (ctx, x, y, w, h, r, fill, stroke) {
    Q.rr(ctx, x, y, w, h, r);
    ctx.fillStyle = fill || 'rgba(15,22,34,.92)';
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  };

  /* ---------------- 存档 ---------------- */
  var KEY = 'quiddre.game.save.v1';
  Q.save = {
    data: { best: {}, muted: false, plays: 0 },
    load: function () {
      try {
        var raw = localStorage.getItem(KEY);
        if (raw) {
          var o = JSON.parse(raw);
          if (o && typeof o === 'object') {
            this.data.best = o.best || {};
            this.data.muted = !!o.muted;
            this.data.plays = o.plays || 0;
          }
        }
      } catch (e) {}
    },
    flush: function () {
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {}
    },
    best: function (id) { return this.data.best[id] || 0; },
    report: function (id, score) {
      var old = this.data.best[id] || 0;
      this.data.plays++;
      if (score > old) { this.data.best[id] = score; this.flush(); return true; }
      this.flush();
      return false;
    },
    get muted() { return !!this.data.muted; },
    set muted(v) { this.data.muted = !!v; this.flush(); }
  };

  /* ---------------- 音效：纯合成，零音频文件 ---------------- */
  Q.audio = {
    ctx: null,
    ensure: function () {
      if (!this.ctx) {
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        } catch (e) { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch (e) {}
      }
      return this.ctx;
    },
    blip: function (freq, dur, type, vol) {
      if (Q.save.muted) return;
      var c = this.ensure();
      if (!c) return;
      dur = dur || 0.08;
      try {
        var o = c.createOscillator(), g = c.createGain();
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, c.currentTime);
        g.gain.setValueAtTime(vol || 0.045, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
        o.connect(g); g.connect(c.destination);
        o.start(c.currentTime);
        o.stop(c.currentTime + dur + 0.02);
      } catch (e) {}
    }
  };

  /* ---------------- 输入 ---------------- */
  Q.input = {
    x: W / 2, y: H / 2,
    down: false, dx: 0, dy: 0, startX: 0, startY: 0, moved: false,
    keys: {}, press: {}, clicked: false, swipeDir: null,
    tapped: false, tapX: 0, tapY: 0,
    bind: function (canvas) {
      var self = this;
      function local(cx, cy) {
        var r = canvas.getBoundingClientRect();
        return {
          x: (cx - r.left) * W / (r.width || 1),
          y: (cy - r.top) * H / (r.height || 1)
        };
      }

      canvas.addEventListener('pointerdown', function (e) {
        var p = local(e.clientX, e.clientY);
        self.x = p.x; self.y = p.y;
        self.down = true; self.moved = false; self.clicked = true;
        self.startX = p.x; self.startY = p.y;
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        }
        Q.audio.ensure();
        e.preventDefault();
      }, { passive: false });

      canvas.addEventListener('pointermove', function (e) {
        var p = local(e.clientX, e.clientY);
        if (self.down) {
          self.dx = p.x - self.x; self.dy = p.y - self.y;
          if (Math.abs(p.x - self.startX) + Math.abs(p.y - self.startY) > 14) self.moved = true;
        }
        self.x = p.x; self.y = p.y;
        e.preventDefault();
      }, { passive: false });

      function up() {
        if (!self.down) return;
        self.down = false;
        var sx = self.x - self.startX, sy = self.y - self.startY;
        if (Math.abs(sx) > 36 || Math.abs(sy) > 36) {
          self.swipeDir = Math.abs(sx) > Math.abs(sy)
            ? (sx > 0 ? 'right' : 'left')
            : (sy > 0 ? 'down' : 'up');
        } else if (!self.moved) {
          self.tapped = true;
          self.tapX = self.x;
          self.tapY = self.y;
        }
        self.dx = 0; self.dy = 0;
      }
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

      var BLOCK = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1 };
      window.addEventListener('keydown', function (e) {
        if (BLOCK[e.code]) e.preventDefault();
        if (!self.keys[e.code]) self.press[e.code] = true;
        self.keys[e.code] = true;
        Q.audio.ensure();
      });
      window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
    },
    key: function (code) { return !!this.keys[code]; },
    take: function (code) {
      if (this.press[code]) { this.press[code] = false; return true; }
      return false;
    },
    takeClick: function () {
      if (this.clicked) { this.clicked = false; return true; }
      return false;
    },
    takeSwipe: function () {
      var d = this.swipeDir; this.swipeDir = null; return d;
    },
    takeTap: function () {
      if (this.tapped) { this.tapped = false; return { x: this.tapX, y: this.tapY }; }
      return null;
    },
    reset: function () {
      this.press = {}; this.clicked = false; this.swipeDir = null;
      this.tapped = false;
      this.down = false; this.moved = false; this.dx = 0; this.dy = 0;
    }
  };

  /* ---------------- 视口 ---------------- */
  Q.view = {
    canvas: null, ctx: null,
    init: function (canvas) {
      var self = this;
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      Q.input.bind(canvas);
      window.addEventListener('resize', function () { self.fit(); });
      window.addEventListener('orientationchange', function () {
        setTimeout(function () { self.fit(); }, 150);
      });
      /* 壳子尺寸一变就重新缩放：手机上 play 面板从隐藏变可见、软键盘收起、横竖屏切换都靠它 */
      if (window.ResizeObserver) {
        var ro = new ResizeObserver(function () { self.fit(); });
        var wrap0 = document.getElementById('stage-wrap');
        if (wrap0) ro.observe(wrap0);
      }
      this.fit();
    },
    fit: function () {
      var wrap = document.getElementById('stage-wrap');
      if (!wrap || !this.canvas) return;
      var aw = wrap.clientWidth, ah = wrap.clientHeight;
      var s = Math.min(aw / W, ah / H);
      if (!(s > 0)) s = 1;
      this.canvas.style.width = Math.round(W * s) + 'px';
      this.canvas.style.height = Math.round(H * s) + 'px';
    }
  };
})();