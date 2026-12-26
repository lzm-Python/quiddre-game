/* Quiddre Game 1.0 — 外壳：首页 / 启动 / 结算 */
(function () {
  'use strict';
  var Q = window.Q;

  var canvas = document.getElementById('stage');
  Q.view.init(canvas);

  var home = document.getElementById('home');
  var play = document.getElementById('play');
  var grid = document.getElementById('grid');
  var titleEl = document.getElementById('title');
  var soundBtn = document.getElementById('sound');

  var inst = null, cur = null, state = 'idle';
  var overInfo = null, overAt = 0;
  var sessionId = 0;
  var raf = 0, lastT = 0;
  var bgGrad = null;

  /* 城语已独立成 Quiddre City：这里的卡片只负责把人送过去 */
  var CITY_URL = 'https://lzm-python.github.io/quiddre-city/';

  Q.save.load();

  /* 背景：渐变只建一次，避免每帧新建对象 */
  function stageBg(ctx) {
    if (!bgGrad) {
      bgGrad = ctx.createLinearGradient(0, 0, 0, Q.H);
      bgGrad.addColorStop(0, '#080b12');
      bgGrad.addColorStop(0.55, '#0b1220');
      bgGrad.addColorStop(1, '#0e1826');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, Q.W, Q.H);
  }

  /* ---------------- host：给每款游戏的接口 ---------------- */
  function makeHost(game) {
    return {
      W: Q.W, H: Q.H, ctx: Q.view.ctx, session: sessionId,
      audio: Q.audio, save: Q.save, pointer: Q.input,
      key: function (c) { return Q.input.key(c); },
      take: function (c) { return Q.input.take(c); },
      takeClick: function () { return Q.input.takeClick(); },
      takeTap: function () { return Q.input.takeTap(); },
      swipe: function () { return Q.input.takeSwipe(); },
      gameOver: function (score, note) {
        if (state !== 'playing') return;
        var v = Math.max(0, Math.round(score || 0));
        var record = Q.save.report(game.id, v);
        overInfo = { score: v, record: record, note: note || '' };
        overAt = performance.now();
        state = 'over';
        Q.audio.blip(150, 0.28, 'sawtooth', 0.06);
      }
    };
  }

  /* ---------------- 主循环 ---------------- */
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (!cur) return;
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000;
    lastT = t;
    if (dt > 0.05) dt = 0.05;

    var ctx = Q.view.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    stageBg(ctx);

    if (state === 'playing') {
      inst.update(dt);
      inst.render(ctx);
    } else {
      inst.render(ctx);
      drawOver(ctx);
      if (t - overAt > 450 &&
        (Q.input.takeClick() || Q.input.take('Space') || Q.input.take('Enter'))) {
        restart();
      }
    }
  }

  function drawOver(ctx) {
    ctx.fillStyle = 'rgba(4,6,10,.76)';
    ctx.fillRect(0, 0, Q.W, Q.H);

    var pw = 400, ph = 300;
    var px = (Q.W - pw) / 2, py = (Q.H - ph) / 2;
    Q.panel(ctx, px, py, pw, ph, 22, 'rgba(16,24,38,.96)', 'rgba(255,255,255,.08)');

    Q.text(ctx, cur.name, Q.W / 2, py + 46, 15, '#6f7f95', 'center', 500);

    Q.text(ctx, String(overInfo.score), Q.W / 2, py + 116, 58, '#eaf6ff', 'center', 800);
    Q.text(ctx, '本局得分', Q.W / 2, py + 158, 12, '#5d6c82', 'center', 400);

    if (overInfo.record) {
      Q.text(ctx, '新纪录', Q.W / 2, py + 194, 13, cur.accent || '#3ef2c8', 'center', 700);
    } else if (overInfo.note) {
      Q.text(ctx, overInfo.note, Q.W / 2, py + 194, 12, '#7f8ea3', 'center', 400);
    }

    Q.text(ctx, '最高 ' + Q.save.best(cur.id), Q.W / 2, py + 224, 12, '#5d6c82', 'center', 400);

    var a = 0.55 + Math.sin(performance.now() / 380) * 0.35;
    ctx.globalAlpha = a;
    Q.text(ctx, '点击任意处 再来一局', Q.W / 2, py + ph - 36, 13, '#cfdcec', 'center', 500);
    ctx.globalAlpha = 1;
  }

  /* ---------------- 城语 → Quiddre City ----------------
     1. 安卓壳里：装了 Quiddre City 就直接拉起来；没装就用系统浏览器开网页版
     2. 网页版：新开一页进 Quiddre City
     3. 两条路都走不通（离线又没装）：退回内置这份冻结在 2.2 的副本，至少能玩 */
  function openCity() {
    var b = window.QCity;
    if (b && typeof b.installed === 'function') {
      var has = false;
      try { has = String(b.installed()) === 'true'; } catch (e) { has = false; }
      if (has) {
        try { b.open(); return; } catch (e) {}
      }
      try { b.showSite(); return; } catch (e) {}
    }
    var w = null;
    try { w = window.open(CITY_URL, '_blank'); } catch (e) { w = null; }
    if (w) return;
    launch('city');
  }

  /* ---------------- 启动 / 退出 ---------------- */
  function launch(id) {
    var g = Q.byId[id];
    if (!g) return;
    cur = g;
    sessionId++;
    Q.input.reset();
    inst = g.create(makeHost(g));
    state = 'playing';
    overInfo = null;
    home.classList.add('hidden');
    play.classList.remove('hidden');
    titleEl.textContent = g.name;
    Q.view.fit();
    /* 面板刚显示出来时量一次可能还是旧尺寸，下一帧再量一次，窄屏手机上尤其明显 */
    requestAnimationFrame(function () { Q.view.fit(); });
    lastT = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function restart() {
    if (!cur) return;
    if (inst && inst.destroy) inst.destroy();
    Q.input.reset();
    inst = cur.create(makeHost(cur));
    state = 'playing';
    overInfo = null;
    lastT = 0;
  }

  function goHome() {
    if (inst && inst.destroy) inst.destroy();
    inst = null; cur = null; state = 'idle'; overInfo = null;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    play.classList.add('hidden');
    home.classList.remove('hidden');
    buildHome();
    Q.input.reset();
  }

  /* ---------------- 首页 ---------------- */
  function thumbBg(c, w, h, accent) {
    var g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0c121c');
    g.addColorStop(1, '#131d2b');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.05)';
    c.lineWidth = 1;
    var i;
    for (i = 0; i < w; i += 26) {
      c.beginPath(); c.moveTo(i + .5, 0); c.lineTo(i + .5, h); c.stroke();
    }
    for (i = 0; i < h; i += 26) {
      c.beginPath(); c.moveTo(0, i + .5); c.lineTo(w, i + .5); c.stroke();
    }
    var rg = c.createRadialGradient(w * .5, h * .55, 0, w * .5, h * .55, w * .62);
    rg.addColorStop(0, hexA(accent, .17));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg;
    c.fillRect(0, 0, w, h);
  }

  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substring(0, 2), 16);
    var g = parseInt(h.substring(2, 4), 16);
    var b = parseInt(h.substring(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function buildHome() {
    grid.innerHTML = '';
    Q.games.forEach(function (g) {
      var card = document.createElement('div');
      card.className = 'card';

      var cv = document.createElement('canvas');
      cv.width = 320; cv.height = 150;
      var c = cv.getContext('2d');
      thumbBg(c, 320, 150, g.accent);
      try { g.icon(c, 320, 150); } catch (e) {}
      card.appendChild(cv);

      var meta = document.createElement('div');
      meta.className = 'meta';

      var h3 = document.createElement('h3');
      h3.appendChild(document.createTextNode(g.name));
      var tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = g.tag;
      h3.appendChild(tag);
      meta.appendChild(h3);

      var p = document.createElement('p');
      p.textContent = g.desc;
      meta.appendChild(p);

      var best = document.createElement('div');
      best.className = 'best' + (Q.save.best(g.id) ? '' : ' none');
      best.textContent = Q.save.best(g.id) ? '最高 ' + Q.save.best(g.id) : '还没玩过';
      meta.appendChild(best);

      card.appendChild(meta);
      card.addEventListener('click', function () {
        if (g.id === 'city') { openCity(); return; }
        launch(g.id);
      });
      grid.appendChild(card);
    });
  }

  /* ---------------- 事件 ---------------- */
  document.getElementById('back').addEventListener('click', goHome);

  soundBtn.addEventListener('click', function () {
    Q.save.muted = !Q.save.muted;
    soundBtn.textContent = Q.save.muted ? '静音' : '声音';
    if (!Q.save.muted) Q.audio.blip(660, 0.08, 'triangle');
  });

  window.addEventListener('keydown', function (e) {
    if (e.code === 'Escape' && cur) goHome();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) Q.input.reset();
  });

  soundBtn.textContent = Q.save.muted ? '静音' : '声音';
  buildHome();

  /* 直接进某一款：index.html#ghost（调试和截图用） */
  if (location.hash) {
    var h = location.hash.replace('#', '');
    if (Q.byId[h]) launch(h);
  }

  /* 供调试 / 后续扩展 */
  window.QG = { launch: launch, home: goHome, state: function () { return state; } };
})();