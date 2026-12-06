/* ============================================================
   main.js — 导演 / 主循环 / CRT 后处理 / 交互（华强买瓜版）
   时间源：<audio id="track"> 原声驱动画面，天然音画同步
   ============================================================ */
(function () {
  const W = PX.W, H = PX.H, SCALE = 4;
  const DW = W * SCALE, DH = H * SCALE;
  const R = Math.round, F = Math.floor;

  /* ---------- 画布 ---------- */
  const stage = document.getElementById('stage');
  stage.width = DW; stage.height = DH;
  const dctx = stage.getContext('2d');
  dctx.imageSmoothingEnabled = false;

  const bufA = PX.mkbuf(W, H), ctxA = bufA.getContext('2d', { willReadFrequently: true });
  const bufB = PX.mkbuf(W, H), ctxB = bufB.getContext('2d', { willReadFrequently: true });
  const bufO = PX.mkbuf(W, H), ctxO = bufO.getContext('2d', { willReadFrequently: true });
  [ctxA, ctxB, ctxO].forEach(c => c.imageSmoothingEnabled = false);
  const outImg = ctxO.createImageData(W, H);

  /* ---------- 音轨 ---------- */
  const track = document.getElementById('track');
  // 音轨事件驱动播放状态（避免 promise 静默失败导致音画脱钩）
  track.addEventListener('play', () => { st.playing = true; });
  track.addEventListener('pause', () => { st.playing = false; });
  track.addEventListener('ended', () => { st.playing = false; });

  /* ---------- 时间轴 ---------- */
  const list = SCENES.list;
  const starts = [];
  let total = 0;
  list.forEach((s, i) => {
    starts[i] = total;
    total += s.dur;
  });
  const TOTAL = Math.min(total, (isFinite(track.duration) && track.duration > 1) ? track.duration : total);

  /* ---------- 状态 ---------- */
  const st = {
    time: 0, playing: false, started: false,
    idx: -1, glitch: 0, bloom: .35,
    fps: 0, frames: 0, fpsT: 0, err: null
  };

  function sceneAt(time) {
    for (let i = list.length - 1; i >= 0; i--) if (time >= starts[i]) return i;
    return 0;
  }
  /* 重叠模型：场景 i 的出场转场占据下一幕开头，双幕同时渲染 */
  function resolve(time) {
    let i = sceneAt(time);
    if (i > 0) {
      const prev = list[i - 1];
      if (prev.out && time < starts[i] + prev.out.dur) {
        return {
          i: i - 1,
          tl: time - starts[i - 1],
          trans: { name: prev.out.type, p: (time - starts[i]) / prev.out.dur, next: i }
        };
      }
    }
    return { i, tl: time - starts[i], trans: null };
  }

  /* ---------- 场景进入 ---------- */
  let entered = -1;
  function enterScene(i, force) {
    const s = list[i];
    if (!s) return;
    if (entered === i && !force) return;
    entered = i;
    if (s.enter) { try { s.enter(); } catch (e) { } }
    updateLabels(i);
  }

  /* ---------- 绘制单场景 ---------- */
  function renderScene(i, tl, ctx) {
    const s = list[i];
    PX.use(ctx);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    try { s.draw(tl, PX.clamp(tl / s.dur, 0, 1)); }
    catch (e) {
      if (!st.err) { st.err = e; console.error('scene ' + s.id, e); }
      PX.use(ctx); PX.clear('#100008');
      PX.text('SCENE ERROR: ' + s.id, 160, 84, '#ff3d81', { size: 10, mono: true, align: 'c' });
    }
    PX.use(ctx);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- 字幕（统一暖黄市井风） ---------- */
  function drawSubs(ctx, i, tl) {
    const s = list[i];
    if (!s.subs || !s.subs.length) return;
    PX.use(ctx);
    for (const sub of s.subs) {
      const t0 = sub[0], d = sub[1], txt = sub[2];
      if (tl < t0 || tl > t0 + d) continue;
      const k = tl - t0;
      const fin = PX.sat(k / .35), fout = PX.sat((t0 + d - tl) / .45);
      const a = Math.min(fin, fout);
      const nChar = Math.min(txt.length, F(k * 24) + 1);
      const wpx = PX.tw(txt, 12);
      const by = s.subY == null ? 159 : s.subY;
      const bx = 160 - wpx / 2 - 8, bw = wpx + 16, bh = 18;
      PX.alpha(a * .78); PX.rect(bx, by, bw, bh, '#0a0804'); PX.alpha(1);
      PX.alpha(a * .5);
      PX.hline(bx, by, bw, '#c9a44a');
      PX.hline(bx, by + bh - 1, bw, '#c9a44a');
      PX.alpha(1);
      PX.alpha(a * .9);
      PX.rect(bx + 2, by + 3, 2, bh - 6, '#e8c064');
      PX.alpha(1);
      PX.typeText(txt, 160 + 3, by + 4, '#f2e8ce',
        { size: 12, align: 'c', alpha: a, shadow: 1, shadowC: '#060400' }, nChar);
    }
  }

  /* ---------- 转场合成 ---------- */
  function composite(time) {
    const r = resolve(time);
    enterScene(r.trans && r.trans.p > .2 ? r.trans.next : r.i);

    if (!r.trans) {
      renderScene(r.i, r.tl, ctxO);
      drawSubs(ctxO, r.i, r.tl);
      st.glitch = Math.max(0, st.glitch - .06);
      return r;
    }
    renderScene(r.i, r.tl, ctxA);
    const nb = r.trans.next;
    const tlB = time - starts[nb];
    renderScene(nb, tlB, ctxB);
    const A = ctxA.getImageData(0, 0, W, H).data;
    const Bd = ctxB.getImageData(0, 0, W, H).data;
    TRANS.apply(r.trans.name, r.trans.p, A, Bd, outImg.data);
    ctxO.putImageData(outImg, 0, 0);
    drawSubs(ctxO, r.i, r.tl);
    drawSubs(ctxO, nb, tlB);
    const gk = { glitchTear: 1, mosaicShatter: .8, dataFall: .5, scanWipe: .6, flashCut: .4, sink: .45 }[r.trans.name] || 0;
    st.glitch = gk * Math.sin(r.trans.p * Math.PI);
    return r;
  }

  /* ---------- 后处理素材 ---------- */
  const scanCv = (function () {
    const c = document.createElement('canvas');
    c.width = 4; c.height = SCALE;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, 0, 4, 1);
    x.fillStyle = 'rgba(0,0,0,0.10)'; x.fillRect(0, 1, 4, 1);
    x.fillStyle = 'rgba(255,255,255,0.026)'; x.fillRect(0, 2, 4, 1);
    return c;
  })();
  let scanPat = null;
  const maskCv = (function () {
    const c = document.createElement('canvas');
    c.width = 3; c.height = 1;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(255,60,60,0.034)'; x.fillRect(0, 0, 1, 1);
    x.fillStyle = 'rgba(60,255,120,0.034)'; x.fillRect(1, 0, 1, 1);
    x.fillStyle = 'rgba(80,120,255,0.034)'; x.fillRect(2, 0, 1, 1);
    return c;
  })();
  let maskPat = null;
  const grainCv = (function () {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 90;
    const x = c.getContext('2d');
    const img = x.createImageData(160, 90);
    for (let i = 0; i < 160 * 90; i++) {
      const v = Math.random() * 255;
      img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 26;
    }
    x.putImageData(img, 0, 0);
    return c;
  })();
  const hasFilter = (function () { try { const c = document.createElement('canvas').getContext('2d'); c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; } catch (e) { return false; } })();

  /* ---------- 呈现（放大 + CRT） ---------- */
  let grainFrame = 0;
  function present() {
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.globalCompositeOperation = 'source-over';
    dctx.globalAlpha = 1;
    dctx.imageSmoothingEnabled = false;
    dctx.filter = 'none';
    dctx.fillStyle = '#000'; dctx.fillRect(0, 0, DW, DH);

    const g = st.glitch;
    const jx = g > .05 ? R((Math.random() - .5) * g * 14) : 0;
    const jy = g > .05 ? R((Math.random() - .5) * g * 6) : 0;
    dctx.drawImage(bufO, jx, jy, DW, DH);

    if (g > .04) {
      const off = R(g * 10) + 2;
      dctx.globalCompositeOperation = 'lighter';
      dctx.globalAlpha = .30 * g;
      dctx.drawImage(bufO, jx - off, jy, DW, DH);
      dctx.drawImage(bufO, jx + off, jy, DW, DH);
      dctx.globalAlpha = 1;
      dctx.globalCompositeOperation = 'source-over';
    }

    if (hasFilter && st.bloom > .01) {
      dctx.globalCompositeOperation = 'lighter';
      dctx.globalAlpha = st.bloom;
      dctx.filter = 'blur(' + (6 + g * 6).toFixed(1) + 'px)';
      dctx.drawImage(bufO, jx, jy, DW, DH);
      dctx.filter = 'none';
      dctx.globalAlpha = 1;
      dctx.globalCompositeOperation = 'source-over';
    }

    if (!scanPat) scanPat = dctx.createPattern(scanCv, 'repeat');
    dctx.fillStyle = scanPat; dctx.fillRect(0, 0, DW, DH);
    if (!maskPat) maskPat = dctx.createPattern(maskCv, 'repeat');
    dctx.globalCompositeOperation = 'lighter';
    dctx.fillStyle = maskPat; dctx.fillRect(0, 0, DW, DH);
    dctx.globalCompositeOperation = 'source-over';

    grainFrame++;
    dctx.globalAlpha = .30 + g * .35;
    const gx = -R(Math.random() * 40), gy = -R(Math.random() * 40);
    dctx.drawImage(grainCv, gx, gy, DW + 80, DH + 80);
    dctx.globalAlpha = 1;

    if (g > .25) {
      for (let i = 0; i < 3; i++) {
        const yy = R(Math.random() * DH), hh = R(2 + Math.random() * 10);
        dctx.globalAlpha = .05 + Math.random() * .12 * g;
        dctx.fillStyle = Math.random() > .5 ? '#d8b25a' : '#ff5a4a';
        dctx.fillRect(0, yy, DW, hh);
      }
      dctx.globalAlpha = 1;
    }
    const eg = dctx.createRadialGradient(DW / 2, DH / 2, DH * .38, DW / 2, DH / 2, DW * .68);
    eg.addColorStop(0, 'rgba(0,0,0,0)');
    eg.addColorStop(1, 'rgba(0,0,0,0.55)');
    dctx.fillStyle = eg; dctx.fillRect(0, 0, DW, DH);
  }

  /* ---------- UI ---------- */
  const el = {
    overlay: document.getElementById('overlay'),
    startBtn: document.getElementById('startBtn'),
    bar: document.getElementById('bar'),
    prog: document.getElementById('prog'),
    fill: document.getElementById('fill'),
    ticks: document.getElementById('ticks'),
    scene: document.getElementById('sceneName'),
    tc: document.getElementById('tc'),
    play: document.getElementById('btnPlay'),
    mute: document.getElementById('btnMute'),
    prev: document.getElementById('btnPrev'),
    next: document.getElementById('btnNext'),
    replay: document.getElementById('btnReplay'),
    full: document.getElementById('btnFull'),
    idxLabel: document.getElementById('idxLabel')
  };
  list.forEach((s, i) => {
    const d = document.createElement('i');
    d.style.left = (starts[i] / TOTAL * 100) + '%';
    d.title = s.id;
    el.ticks.appendChild(d);
  });
  function updateLabels(i) {
    const s = list[i];
    if (!s) return;
    el.scene.textContent = s.label || s.id;
    el.idxLabel.textContent = String(i).padStart(2, '0') + ' / ' + String(list.length - 1).padStart(2, '0');
  }
  function fmt(t) {
    const m = F(t / 60), s = F(t % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function updateBar() {
    el.fill.style.width = (st.time / TOTAL * 100) + '%';
    el.tc.textContent = fmt(st.time) + ' / ' + fmt(TOTAL);
    el.play.textContent = st.playing ? '❚❚' : '▶';
  }

  /* ---------- 控制（音轨为时钟源） ---------- */
  function begin() {
    if (st.started) return;
    st.started = true;
    el.overlay.classList.add('gone');
    el.bar.classList.add('show');
    seek(0);
    const pr = track.play();
    if (pr) pr.catch(() => {
      // 自动播放被拒：等待任意一次真实交互后重试
      const retry = () => { track.play().catch(() => { }); window.removeEventListener('pointerdown', retry); window.removeEventListener('keydown', retry); };
      window.addEventListener('pointerdown', retry);
      window.addEventListener('keydown', retry);
    });
    updateBar();
  }
  function togglePlay() {
    if (!st.started) { begin(); return; }
    if (st.playing) track.pause();
    else {
      if (track.ended || st.time >= TOTAL - .05) try { track.currentTime = 0; } catch (e) { }
      const pr = track.play();
      if (pr) pr.catch(() => { });
    }
    updateBar();
  }
  function seek(t) {
    st.time = PX.clamp(t, 0, TOTAL - .001);
    try { track.currentTime = st.time; } catch (e) { }
    const r = resolve(st.time);
    const i = r.trans && r.trans.p > .2 ? r.trans.next : r.i;
    st.idx = i;
    enterScene(i, true);
    updateBar();
  }
  function jumpScene(d) {
    let i = sceneAt(st.time) + d;
    i = PX.clamp(i, 0, list.length - 1);
    seek(starts[i] + .001);
  }
  function replay() { seek(0); track.play().catch(() => { }); }

  el.startBtn.addEventListener('click', begin);
  el.play.addEventListener('click', togglePlay);
  el.prev.addEventListener('click', () => jumpScene(-1));
  el.next.addEventListener('click', () => jumpScene(1));
  el.replay.addEventListener('click', replay);
  el.mute.addEventListener('click', () => {
    track.muted = !track.muted;
    el.mute.textContent = track.muted ? '🔇' : '🔊';
    el.mute.classList.toggle('off', track.muted);
  });
  el.full.addEventListener('click', () => {
    const w = document.getElementById('wrap');
    if (!document.fullscreenElement) w.requestFullscreen && w.requestFullscreen();
    else document.exitFullscreen();
  });
  el.prog.addEventListener('click', e => {
    const r = el.prog.getBoundingClientRect();
    seek((e.clientX - r.left) / r.width * TOTAL);
  });
  window.addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'r' || e.key === 'R') replay();
    else if (e.key === 'm' || e.key === 'M') el.mute.click();
    else if (e.key === 'ArrowRight') jumpScene(1);
    else if (e.key === 'ArrowLeft') jumpScene(-1);
    else if (e.key === 'f' || e.key === 'F') el.full.click();
    else if (e.key === 'Enter' && !st.started) begin();
  });

  /* ---------- 主循环：声音驱动画面 ---------- */
  function loop() {
    if (st.started && st.playing) {
      st.time = Math.min(track.currentTime, TOTAL - .001);
      if (track.ended) {
        st.playing = false;
        st.time = TOTAL - .001;
        updateBar();
      }
    }
    if (st.started) {
      composite(st.time);
      present();
      updateBar();
    } else {
      // 待机：第一幕静态预览
      renderScene(0, .5, ctxO);
      present();
    }
    st.frames++;
    const now = performance.now();
    if (now - st.fpsT > 1000) { st.fps = st.frames; st.frames = 0; st.fpsT = now; }
    requestAnimationFrame(loop);
  }
  updateLabels(0);
  updateBar();
  requestAnimationFrame(loop);

  window.__DIR = { st, list, starts, TOTAL, seek, sceneAt, resolve, track };
})();
