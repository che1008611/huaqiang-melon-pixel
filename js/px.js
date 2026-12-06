/* ============================================================
   px.js — 像素渲染引擎
   320x180 逻辑分辨率，所有绘制都对齐整数像素
   ============================================================ */
window.PX = (function () {
  const W = 320, H = 180;
  const R = Math.round, F = Math.floor;
  let g = null;

  /* ---------- 调色板 ---------- */
  const P = {
    // 外世界：冷蓝青
    o0: '#03050b', o1: '#070d1a', o2: '#0e1730', o3: '#182545',
    o4: '#263d63', o5: '#3d6290', o6: '#6a9dc8', o7: '#b4daf0',
    cy: '#3ff0dd', cyd: '#17a396', cyl: '#c2fff8',
    mg: '#ff3d81', am: '#ffb03a', rd: '#e8412f', rdd: '#7a1f18',
    vi: '#8a6fd6', st: '#2a3a55',
    // 里世界：暖琥珀
    i0: '#241419', i1: '#43231f', i2: '#743d2d', i3: '#b06438',
    i4: '#e29055', i5: '#f6c47c', i6: '#ffe7b2', i7: '#fffbf2',
    g1: '#33502f', g2: '#547d3e', g3: '#84ad52', g4: '#bad06d',
    sk1: '#3e6f97', sk2: '#7ab4d2', sk3: '#bce3ea', sk4: '#f4d9a8',
    pk: '#f7a8c4', wh: '#ffffff', bk: '#000000',
    gy1: '#1a1a1e', gy2: '#3a3a42', gy3: '#6a6a76', gy4: '#a8a8b4'
  };

  /* ---------- 工具 ---------- */
  function mkbuf(w, h) {
    const c = document.createElement('canvas');
    c.width = w || W; c.height = h || H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = false;
    return c;
  }
  function hex2rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g_, b) {
    return '#' + ((1 << 24) + (R(r) << 16) + (R(g_) << 8) + R(b)).toString(16).slice(1);
  }
  function mix(c1, c2, t) {
    const a = hex2rgb(c1), b = hex2rgb(c2);
    return rgb2hex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  }
  function shade(c, t) { return t >= 0 ? mix(c, '#ffffff', t) : mix(c, '#000000', -t); }
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const BAYER = [
    [0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]
  ];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const easeIn = t => t * t;
  const easeOut = t => 1 - (1 - t) * (1 - t);
  const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const sat = t => clamp(t, 0, 1);
  // 0..1 区间内的一次"上升-保持-下降"包络
  function envl(t, inT, outT, total) {
    if (t < inT) return sat(t / inT);
    if (t > total - outT) return sat((total - t) / outT);
    return 1;
  }

  /* ---------- 缓存画布 ---------- */
  const _cache = {};
  function cached(key, w, h, fn) {
    if (!_cache[key]) {
      const c = mkbuf(w, h);
      const prev = g;
      const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false;
      g = cx;
      fn(cx, w, h);
      g = prev;
      _cache[key] = c;
    }
    return _cache[key];
  }

  /* ---------- 基础绘制 ---------- */
  function use(ctx) { g = ctx; g.imageSmoothingEnabled = false; return api; }
  function clear(c) { if (c) { g.fillStyle = c; g.fillRect(0, 0, W, H); } else g.clearRect(0, 0, W, H); }
  function alpha(v) { g.globalAlpha = clamp(v, 0, 1); }
  function rect(x, y, w, h, c) { if (w <= 0 || h <= 0) return; g.fillStyle = c; g.fillRect(R(x), R(y), R(w), R(h)); }
  function rectO(x, y, w, h, c) {
    rect(x, y, w, 1, c); rect(x, y + h - 1, w, 1, c);
    rect(x, y, 1, h, c); rect(x + w - 1, y, 1, h, c);
  }
  function px(x, y, c) { g.fillStyle = c; g.fillRect(R(x), R(y), 1, 1); }
  function line(x0, y0, x1, y1, c, w) {
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1); w = w || 1;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, guard = 0;
    g.fillStyle = c;
    for (; guard < 4000; guard++) {
      g.fillRect(x0, y0, w, w);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  function hline(x, y, w, c) { rect(x, y, w, 1, c); }
  function vline(x, y, h, c) { rect(x, y, 1, h, c); }
  function circle(cx, cy, r, c, filled) {
    cx = R(cx); cy = R(cy); r = R(r);
    if (r <= 0) { px(cx, cy, c); return; }
    g.fillStyle = c;
    for (let y = -r; y <= r; y++) {
      const dx = F(Math.sqrt(r * r - y * y) + .5);
      if (filled === false) {
        g.fillRect(cx - dx, cy + y, 1, 1); g.fillRect(cx + dx, cy + y, 1, 1);
      } else {
        g.fillRect(cx - dx, cy + y, dx * 2 + 1, 1);
      }
    }
  }
  function ellipse(cx, cy, rx, ry, c, filled) {
    cx = R(cx); cy = R(cy); rx = Math.max(1, R(rx)); ry = Math.max(1, R(ry));
    g.fillStyle = c;
    for (let y = -ry; y <= ry; y++) {
      const k = 1 - (y * y) / (ry * ry);
      if (k < 0) continue;
      const dx = F(rx * Math.sqrt(k) + .5);
      if (filled === false) { g.fillRect(cx - dx, cy + y, 1, 1); g.fillRect(cx + dx, cy + y, 1, 1); }
      else g.fillRect(cx - dx, cy + y, dx * 2 + 1, 1);
    }
  }
  function poly(pts, c) {
    let miny = 1e9, maxy = -1e9;
    for (const p of pts) { if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; }
    miny = R(miny); maxy = R(maxy);
    g.fillStyle = c;
    for (let y = miny; y <= maxy; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
      }
      xs.sort((m, n) => m - n);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = R(xs[i]), x1 = R(xs[i + 1]);
        if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
      }
    }
  }
  /* 抖动填充（4x4 Bayer） */
  function ditherRect(x, y, w, h, c, amt) {
    if (amt <= 0) return;
    if (amt >= 1) { rect(x, y, w, h, c); return; }
    x = R(x); y = R(y); w = R(w); h = R(h);
    const th = amt * 16;
    g.fillStyle = c;
    for (let j = 0; j < h; j++) {
      const yy = y + j; if (yy < 0 || yy >= H) continue;
      let run = -1;
      for (let i = 0; i <= w; i++) {
        const on = i < w && BAYER[(yy) & 3][(x + i) & 3] < th;
        if (on && run < 0) run = i;
        else if (!on && run >= 0) { g.fillRect(x + run, yy, i - run, 1); run = -1; }
      }
    }
  }
  /* 竖向渐变（带抖动），返回缓存画布用 */
  function gradCanvas(key, w, h, stops) {
    return cached(key, w, h, function (cx) {
      const img = cx.createImageData(w, h);
      const d = img.data;
      const cols = stops.map(s => [s[0], hex2rgb(s[1])]);
      for (let y = 0; y < h; y++) {
        const t = h > 1 ? y / (h - 1) : 0;
        let i0 = 0;
        while (i0 < cols.length - 2 && cols[i0 + 1][0] < t) i0++;
        const a = cols[i0], b = cols[Math.min(i0 + 1, cols.length - 1)];
        const span = Math.max(1e-6, b[0] - a[0]);
        const k = clamp((t - a[0]) / span, 0, 1);
        for (let x = 0; x < w; x++) {
          const bay = (BAYER[y & 3][x & 3] / 16 - 0.5) * (1 / 12);
          const kk = clamp(k + bay, 0, 1);
          const o = (y * w + x) * 4;
          d[o] = a[1][0] + (b[1][0] - a[1][0]) * kk;
          d[o + 1] = a[1][1] + (b[1][1] - a[1][1]) * kk;
          d[o + 2] = a[1][2] + (b[1][2] - a[1][2]) * kk;
          d[o + 3] = 255;
        }
      }
      cx.putImageData(img, 0, 0);
    });
  }
  function blit(cv, x, y, o) {
    o = o || {};
    if (o.alpha != null) { const pa = g.globalAlpha; g.globalAlpha = clamp(o.alpha, 0, 1); g.drawImage(cv, R(x || 0), R(y || 0)); g.globalAlpha = pa; }
    else g.drawImage(cv, R(x || 0), R(y || 0));
  }
  function blitFlipY(cv, x, y, h) {
    g.save(); g.translate(0, R(y) + (h || cv.height)); g.scale(1, -1);
    g.drawImage(cv, R(x), 0); g.restore();
  }

  /* ---------- 精灵（字符画） ---------- */
  function spr(art, x, y, map, o) {
    o = o || {};
    const s = o.s || 1, flip = o.flip;
    x = R(x); y = R(y);
    const wCh = art[0].length;
    for (let j = 0; j < art.length; j++) {
      const row = art[j];
      let run = -1, runC = null;
      for (let i = 0; i <= row.length; i++) {
        const ch = i < row.length ? row[i] : null;
        const c = ch && ch !== '.' && ch !== ' ' ? (map[ch] || null) : null;
        if (c && c === runC) continue;
        if (run >= 0 && runC) {
          const ix = flip ? (wCh - i) : run;
          g.fillStyle = runC;
          g.fillRect(x + ix * s, y + j * s, (i - run) * s, s);
        }
        run = c ? i : -1; runC = c;
      }
    }
  }
  function sprBBox(art) { return [art[0].length, art.length]; }

  /* ---------- 像素文字（阈值化系统字体） ---------- */
  const tcv = document.createElement('canvas');
  const tcache = new Map();
  const FONT_CJK = '"Zpix","Fusion Pixel","Microsoft YaHei","PingFang SC","SimHei",sans-serif';
  const FONT_MONO = '"DejaVu Sans Mono","Consolas","Courier New",monospace';
  function fontStr(size, bold, mono) {
    return (bold ? 'bold ' : '') + size + 'px ' + (mono ? FONT_MONO : FONT_CJK);
  }
  function mask(text, size, bold, mono) {
    const key = size + '|' + (bold ? 1 : 0) + '|' + (mono ? 1 : 0) + '|' + text;
    let m = tcache.get(key);
    if (m) return m;
    let cx = tcv.getContext('2d', { willReadFrequently: true });
    cx.font = fontStr(size, bold, mono);
    const w = Math.max(1, Math.ceil(cx.measureText(text).width) + 4);
    const h = Math.max(1, Math.ceil(size * 1.6) + 4);
    tcv.width = w; tcv.height = h;
    cx = tcv.getContext('2d', { willReadFrequently: true });
    cx.clearRect(0, 0, w, h);
    cx.font = fontStr(size, bold, mono);
    cx.textBaseline = 'top';
    cx.fillStyle = '#fff';
    cx.fillText(text, 2, 2);
    const d = cx.getImageData(0, 0, w, h).data;
    const rows = [];
    let minx = w, maxx = -1, miny = h, maxy = -1;
    for (let y = 0; y < h; y++) {
      const runs = [];
      let run = -1;
      for (let x = 0; x <= w; x++) {
        const on = x < w && d[(y * w + x) * 4 + 3] >= 96;
        if (on) {
          if (run < 0) run = x;
          if (x < minx) minx = x; if (x > maxx) maxx = x;
          if (y < miny) miny = y; if (y > maxy) maxy = y;
        } else if (run >= 0) { runs.push([run, x - run]); run = -1; }
      }
      rows.push(runs);
    }
    if (maxx < 0) { minx = 0; maxx = 0; miny = 0; maxy = 0; }
    m = { rows, minx, miny, w: maxx - minx + 1, h: maxy - miny + 1, cw: w, ch: h };
    tcache.set(key, m);
    return m;
  }
  function tw(text, size, bold, mono) { return mask(text, size || 12, bold, mono).w; }
  /* text(str,x,y,color,opt) — opt: size,bold,mono,align(l|c|r),shadow,shadowC,alpha,glow */
  function text(str, x, y, c, o) {
    o = o || {};
    if (!str) return 0;
    const size = o.size || 12;
    const m = mask(str, size, o.bold, o.mono);
    let ox = R(x) - m.minx, oy = R(y) - m.miny;
    if (o.align === 'c') ox -= F(m.w / 2);
    else if (o.align === 'r') ox -= m.w;
    const pa = g.globalAlpha;
    if (o.alpha != null) g.globalAlpha = clamp(o.alpha, 0, 1);
    const draw = (dx, dy, col) => {
      g.fillStyle = col;
      for (let yy = 0; yy < m.rows.length; yy++) {
        const runs = m.rows[yy];
        for (let k = 0; k < runs.length; k++) g.fillRect(ox + dx + runs[k][0], oy + dy + yy, runs[k][1], 1);
      }
    };
    if (o.glow) {
      const paa = g.globalAlpha; g.globalAlpha = paa * .35;
      draw(-1, 0, o.glowC || c); draw(1, 0, o.glowC || c);
      draw(0, -1, o.glowC || c); draw(0, 1, o.glowC || c);
      g.globalAlpha = paa;
    }
    if (o.shadow) draw(o.shadow, o.shadow, o.shadowC || '#000000');
    draw(0, 0, c);
    g.globalAlpha = pa;
    return m.w;
  }
  /* 打字机：按字符数揭示 */
  function typeText(str, x, y, c, o, n) {
    const s = str.slice(0, Math.max(0, F(n)));
    return text(s, x, y, c, o);
  }

  /* 圆角矩形（像素） */
  function rrect(x, y, w, h, r, c, outline) {
    x = R(x); y = R(y); w = R(w); h = R(h); r = Math.max(0, Math.min(R(r), F(Math.min(w, h) / 2)));
    const ins = [];
    for (let j = 0; j < h; j++) {
      let inset = 0;
      if (j < r) { const k = r - 1 - j; inset = r - F(Math.sqrt(Math.max(0, r * r - k * k)) + .5); }
      else if (j >= h - r) { const k = j - (h - r); inset = r - F(Math.sqrt(Math.max(0, r * r - k * k)) + .5); }
      ins.push(inset);
    }
    if (outline) {
      for (let j = 0; j < h; j++) {
        const i0 = ins[j];
        const prev = j > 0 ? ins[j - 1] : 1e9, next = j < h - 1 ? ins[j + 1] : 1e9;
        if (j === 0 || j === h - 1 || prev > i0 || next > i0) rect(x + i0, y + j, w - i0 * 2, 1, c);
        else { rect(x + i0, y + j, 1, 1, c); rect(x + w - i0 - 1, y + j, 1, 1, c); }
      }
    } else {
      for (let j = 0; j < h; j++) rect(x + ins[j], y + j, w - ins[j] * 2, 1, c);
    }
  }

  /* ---------- 全屏色彩后处理（用于世界情绪变化） ---------- */
  function comp(mode, color, amt, x, y, w, h) {
    if (amt <= 0) return;
    const pa = g.globalAlpha, pc = g.globalCompositeOperation;
    g.globalCompositeOperation = mode;
    g.globalAlpha = clamp(amt, 0, 1);
    g.fillStyle = color;
    g.fillRect(R(x || 0), R(y || 0), R(w || W), R(h || H));
    g.globalAlpha = pa; g.globalCompositeOperation = pc;
  }
  function desat(amt) { comp('saturation', '#808080', amt); }
  function tintScreen(color, amt) { comp('overlay', color, amt); }
  function colorize(color, amt) { comp('color', color, amt); }
  function mulScreen(color, amt) { comp('multiply', color, amt); }
  function addScreen(color, amt) { comp('lighter', color, amt); }
  function fadeScreen(color, amt) { comp('source-over', color, amt); }
  /* 暗角 */
  function vignette(amt, color) {
    if (amt <= 0) return;
    const cv = cached('vig', W, H, function (cx) {
      const gr = cx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .62);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(0,0,0,1)');
      cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
    });
    const pa = g.globalAlpha;
    g.globalAlpha = clamp(amt, 0, 1);
    if (color && color !== '#000000') {
      // 彩色暗角：先画遮罩再上色
      g.drawImage(cv, 0, 0);
    } else g.drawImage(cv, 0, 0);
    g.globalAlpha = pa;
  }

  const api = {
    W, H, P, R, F, mkbuf, cached, gradCanvas,
    comp, desat, tintScreen, colorize, mulScreen, addScreen, fadeScreen, vignette,
    hex2rgb, rgb2hex, mix, shade, mulberry, BAYER,
    clamp, lerp, ease, easeIn, easeOut, easeInOut, sat, envl,
    use, ctx: () => g, clear, alpha, rect, rectO, px, line, hline, vline,
    circle, ellipse, poly, ditherRect, blit, blitFlipY, spr, sprBBox, rrect,
    text, typeText, tw, mask
  };
  return api;
})();
