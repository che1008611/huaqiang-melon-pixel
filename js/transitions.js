/* ============================================================
   transitions.js — 转场：逐像素在 ImageData 上合成两个场景缓冲
   每个转场 fn(p, A, B, out)  p:0..1  A/B/out 为 ImageData 数据视图
   ============================================================ */
window.TRANS = (function () {
  const W = PX.W, H = PX.H, R = Math.round, F = Math.floor;
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // 8x8 Bayer，溶解更细腻
  const B8 = (function () {
    const m = new Array(64);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      let v = 0, mask = 4, xc = x, yc = y;
      for (let bit = 0; bit < 3; bit++) {
        const xb = (xc >> (2 - bit)) & 1, yb = (yc >> (2 - bit)) & 1;
        v = v * 4 + (yb ? (xb ? 3 : 2) : (xb ? 1 : 0));
      }
      m[y * 8 + x] = v;
    }
    return m;
  })();
  const rnd = PX.mulberry(20470101);
  const NOISE = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) NOISE[i] = rnd();
  const COLNOISE = new Float32Array(W);
  for (let i = 0; i < W; i++) COLNOISE[i] = rnd();
  const ROWNOISE = new Float32Array(H);
  for (let i = 0; i < H; i++) ROWNOISE[i] = rnd();

  function cp(out, o, src, s) {
    out[o] = src[s]; out[o + 1] = src[s + 1]; out[o + 2] = src[s + 2]; out[o + 3] = 255;
  }
  function setC(out, o, r, g, b) { out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255; }
  function sample(src, x, y) {
    x = x < 0 ? 0 : x >= W ? W - 1 : x; y = y < 0 ? 0 : y >= H ? H - 1 : y;
    return (y * W + x) * 4;
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---- 1. 像素溶解（Bayer 抖动阈值） ---- */
  function pixelDissolve(p, A, B, out) {
    const th = p * 68 - 2;
    for (let y = 0; y < H; y++) {
      const by = (y & 7) * 8;
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        const v = B8[by + (x & 7)] + NOISE[y * W + x] * 4;
        if (v < th) cp(out, o, B, o); else cp(out, o, A, o);
      }
    }
  }

  /* ---- 2. 故障撕裂：水平切片位移 + RGB 分离 ---- */
  function glitchTear(p, A, B, out) {
    const k = Math.sin(p * Math.PI);            // 中间最强
    const mixTo = p;                             // A→B 的整体切换
    for (let y = 0; y < H; y++) {
      const band = F(y / 5);
      const n = ROWNOISE[(band * 7) % H];
      const strong = n > 0.55 ? 1 : 0.25;
      const shift = R((n - .5) * 90 * k * strong);
      const useB = (NOISE[(band * 31) % (W * H)] < mixTo * 1.25) ? 1 : 0;
      const src = useB ? B : A;
      const rs = R(shift * 1.25), bs = R(shift * .6);
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        out[o] = src[sample(src, x + shift + rs, y)];
        out[o + 1] = src[sample(src, x + shift, y) + 1];
        out[o + 2] = src[sample(src, x + shift - bs, y) + 2];
        out[o + 3] = 255;
      }
      // 随机纯色扫描条
      if (n > 0.93 && k > .3) {
        for (let x = 0; x < W; x++) {
          const o = (y * W + x) * 4;
          const g = 40 + NOISE[(y * W + x)] * 215;
          setC(out, o, g * .3, g, g * .95);
        }
      }
    }
  }

  /* ---- 3. 扫描线收拢：画面被压成一条亮线再展开 ---- */
  function scanWipe(p, A, B, out) {
    const half = p < .5 ? p / .5 : (1 - p) / .5;   // 1→0→1
    const src = p < .5 ? A : B;
    const squash = Math.max(0.012, Math.pow(half, 1.7));
    const cy = H / 2;
    const flare = 1 - half;
    for (let y = 0; y < H; y++) {
      const sy = R(cy + (y - cy) / squash);
      const inRange = sy >= 0 && sy < H;
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        if (inRange) {
          const s = (sy * W + x) * 4;
          const bright = 1 + flare * 1.5;
          out[o] = clamp(src[s] * bright, 0, 255);
          out[o + 1] = clamp(src[s + 1] * bright, 0, 255);
          out[o + 2] = clamp(src[s + 2] * bright, 0, 255);
          out[o + 3] = 255;
        } else setC(out, o, 2, 4, 8);
      }
    }
    // 中央亮线
    if (flare > .25) {
      const lw = R(flare * 3) + 1;
      for (let y = R(cy) - lw; y <= R(cy) + lw; y++) {
        if (y < 0 || y >= H) continue;
        for (let x = 0; x < W; x++) {
          const o = (y * W + x) * 4;
          const e = clamp((flare - .25) / .75, 0, 1) * 255;
          setC(out, o, clamp(out[o] + e * .8, 0, 255), clamp(out[o + 1] + e, 0, 255), clamp(out[o + 2] + e, 0, 255));
        }
      }
    }
  }

  /* ---- 4. 下潜：竖条向下坠落 + 涟漪（进入模拟世界） ---- */
  function sink(p, A, B, out) {
    const e = p * p;
    for (let x = 0; x < W; x++) {
      const col = F(x / 4);
      const n = COLNOISE[(col * 13) % W];
      const drop = e * (H + 60) * (0.55 + n * .9);
      const ripple = Math.sin(p * 9 - x * .06) * 6 * Math.sin(p * Math.PI);
      for (let y = 0; y < H; y++) {
        const o = (y * W + x) * 4;
        const sy = y - drop + ripple;
        if (sy >= 0 && sy < H) {
          cp(out, o, A, (R(sy) * W + x) * 4);
        } else {
          // 露出 B，带下潜模糊
          const by = R(y + (1 - p) * 26 * (n - .5));
          cp(out, o, B, sample(B, x, by));
          const dim = clamp((1 - p) * 1.4, 0, 1);
          out[o] *= (1 - dim * .75); out[o + 1] *= (1 - dim * .6); out[o + 2] *= (1 - dim * .35);
        }
      }
    }
    // 水平扫描光带
    const bandY = R((1 - e) * -20 + p * H * 1.3);
    for (let y = bandY - 2; y < bandY + 3; y++) {
      if (y < 0 || y >= H) continue;
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        setC(out, o, clamp(out[o] + 120, 0, 255), clamp(out[o + 1] + 220, 0, 255), clamp(out[o + 2] + 210, 0, 255));
      }
    }
  }

  /* ---- 5. 数据流：字符雨式列覆盖 ---- */
  function dataFall(p, A, B, out) {
    for (let x = 0; x < W; x++) {
      const col = F(x / 3);
      const n = COLNOISE[(col * 17) % W];
      const head = (p * 1.45 - n * .4) * H * 1.25;
      for (let y = 0; y < H; y++) {
        const o = (y * W + x) * 4;
        if (y < head - 16) cp(out, o, B, o);
        else if (y < head) {
          // 头部亮带
          const k = 1 - (head - y) / 16;
          const s = (y * W + x) * 4;
          out[o] = clamp(B[s] * .3 + 40 * k, 0, 255);
          out[o + 1] = clamp(B[s + 1] * .3 + 240 * k, 0, 255);
          out[o + 2] = clamp(B[s + 2] * .3 + 210 * k, 0, 255);
          out[o + 3] = 255;
        } else {
          cp(out, o, A, o);
          if (NOISE[(y * W + x)] < .012 && p > .1) setC(out, o, 30, 240, 210);
        }
      }
    }
  }

  /* ---- 6. 像素光圈（圆形收束/展开） ---- */
  function irisPixel(p, A, B, out) {
    const maxR = Math.hypot(W / 2, H / 2) + 8;
    const rr = p * maxR;
    const cx = W / 2, cy = H / 2;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        const d = Math.hypot(x - cx, y - cy);
        const edge = 14;
        if (d < rr - edge) cp(out, o, B, o);
        else if (d < rr) {
          const k = (rr - d) / edge;
          const th = B8[(y & 7) * 8 + (x & 7)] / 64;
          if (th < k) {
            cp(out, o, B, o);
            const gl = (1 - k) * 200;
            out[o] = clamp(out[o] + gl * .8, 0, 255);
            out[o + 1] = clamp(out[o + 1] + gl, 0, 255);
            out[o + 2] = clamp(out[o + 2] + gl * .6, 0, 255);
          } else cp(out, o, A, o);
        } else cp(out, o, A, o);
      }
    }
  }

  /* ---- 7. 白闪硬切 ---- */
  function flashCut(p, A, B, out) {
    const k = p < .45 ? p / .45 : 1 - (p - .45) / .55;
    const src = p < .5 ? A : B;
    const w = Math.pow(clamp(k, 0, 1), .7);
    for (let i = 0; i < W * H; i++) {
      const o = i * 4;
      out[o] = clamp(src[o] + (255 - src[o]) * w, 0, 255);
      out[o + 1] = clamp(src[o + 1] + (255 - src[o + 1]) * w, 0, 255);
      out[o + 2] = clamp(src[o + 2] + (255 - src[o + 2]) * w, 0, 255);
      out[o + 3] = 255;
    }
  }

  /* ---- 8. 碎裂（马赛克块随机翻面） ---- */
  function mosaicShatter(p, A, B, out) {
    const cell = 8;
    const cw = Math.ceil(W / cell), chh = Math.ceil(H / cell);
    for (let cyi = 0; cyi < chh; cyi++) {
      for (let cxi = 0; cxi < cw; cxi++) {
        const n = NOISE[(cyi * cw + cxi) * 37 % (W * H)];
        const flipped = p > n * .8 + .05;
        const shk = Math.sin(p * Math.PI) * 6;
        const dx = flipped ? 0 : R((n - .5) * shk * 2);
        const dy = flipped ? 0 : R((NOISE[(cyi * 91 + cxi * 7) % (W * H)] - .5) * shk * 2);
        const src = flipped ? B : A;
        for (let y = cyi * cell; y < Math.min(H, cyi * cell + cell); y++) {
          for (let x = cxi * cell; x < Math.min(W, cxi * cell + cell); x++) {
            const o = (y * W + x) * 4;
            cp(out, o, src, sample(src, x + dx, y + dy));
            if (!flipped && p > .15) { out[o] *= .8; out[o + 1] *= .8; out[o + 2] *= .85; }
          }
        }
      }
    }
  }

  /* ---- 9. 慢淡入淡出（黑场过渡） ---- */
  function fadeBlack(p, A, B, out) {
    const half = p < .5 ? 1 - p / .5 : (p - .5) / .5;
    const src = p < .5 ? A : B;
    for (let i = 0; i < W * H; i++) {
      const o = i * 4;
      out[o] = src[o] * half; out[o + 1] = src[o + 1] * half; out[o + 2] = src[o + 2] * half; out[o + 3] = 255;
    }
  }

  /* ---- 10. 交叉淡化（柔和） ---- */
  function crossFade(p, A, B, out) {
    for (let i = 0; i < W * H; i++) {
      const o = i * 4;
      out[o] = A[o] + (B[o] - A[o]) * p;
      out[o + 1] = A[o + 1] + (B[o + 1] - A[o + 1]) * p;
      out[o + 2] = A[o + 2] + (B[o + 2] - A[o + 2]) * p;
      out[o + 3] = 255;
    }
  }

  const MAP = {
    pixelDissolve, glitchTear, scanWipe, sink, dataFall,
    irisPixel, flashCut, mosaicShatter, fadeBlack, crossFade
  };
  // 每个转场推荐音效
  const SFX = {
    pixelDissolve: 'whoosh', glitchTear: 'glitch', scanWipe: 'rise', sink: 'dive',
    dataFall: 'whoosh', irisPixel: 'chime', flashCut: 'flash', mosaicShatter: 'shatter',
    fadeBlack: null, crossFade: null
  };

  return {
    names: Object.keys(MAP), SFX,
    apply(name, p, dataA, dataB, dataOut) {
      const fn = MAP[name] || crossFade;
      fn(clamp(p, 0, 1), dataA, dataB, dataOut);
    }
  };
})();
