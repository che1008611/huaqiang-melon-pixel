/* ============================================================
   art.js — 华强买瓜·精灵与可复用像素部件
   人物一致性策略：全角色共用 BODY 姿势矩阵，
   差异（服装/肤色/配饰）全部通过 SKINS 调色板解决。
   ============================================================ */
window.ART = (function () {
  const R = PX.R, F = PX.F;

  /* ================= 人物姿势库 =================
     字符含义: H头发 F脸 E眼 M嘴
               S外衣 A手臂 V领口 T胸饰(钥匙链/内衬)
               P裤 B鞋 '-'高光 */
  const BODY = {
    idle: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.FEFFFFEF.',
      '.FFFFFFFF.',
      '..FMMMF...',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      'AASSTTSSAA',
      '.ASSSSSSA.',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    idle2: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.FEFFFFEF.',
      '.FFFFFFFF.',
      '..FMMMF...',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      'AASSTTSSAA',
      '.ASSSSSSA.',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    /* 行走（迈步） */
    walk: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.FEFFFFEF.',
      '.FFFFFFFF.',
      '..FMMMF...',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      '.ASSSSSSA.',
      '.A.SSSS.A.',
      '..SSSSSS..',
      '..PPPPPP..',
      '.PP....PP.',
      '.PP.....PP',
      '.BB.....B.'
    ],
    /* 低头看瓜 */
    lookDown: [
      '..........',
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HHFFFFHH.',
      '.HFF--FFH.',
      '.HFEEEFFH.',
      '..FFFFF...',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      'AASSSSSSAA',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    /* 瞪眼逼问（眉压眼眯） */
    stare: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.EEFFFEEE.',
      '.FFFFFFFF.',
      '..FMMM....',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      'AASSSTTSAA',
      '.ASSSSSSA.',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    /* 伸手（指瓜/掏兜） */
    reach: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.FEFFFFEF.',
      '.FFFFFFFF.',
      '..FMMMF...',
      '..SVVVVS..',
      '.ASSSSSSAA',
      '.ASTTTSSAAA',
      '.ASSSSSS..A',
      '..SSSSSS..',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    /* 高举劈砍 */
    slashUp: [
      '........A.',
      '..HHHHH.AA',
      '.HHHHHH.AA',
      '.HFFFFFFA.',
      '.FEFFFFEF.',
      '.FFFFFFFF.',
      '..FMMMF...',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      '.ASSSSSSA.',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    /* 劈落 */
    slashDown: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.FEFFFFEF.',
      '.FFFFFFFF.',
      '..FMMMF...',
      '..SVVVSAA.',
      '.ASSSSSA.A',
      '.ASTTTSA..',
      'AASSSSSA..',
      '.ASSSSS...',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    back: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HHHHHHHH.',
      '.HHHHHHHH.',
      '..HHHHHH..',
      '..SVVVVS..',
      '..SSSSSS..',
      '.ASSSSSSA.',
      '.ASSSSSSA.',
      'AASSSSSSAA',
      '.ASSSSSSA.',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    lie: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '..HHFFFF.SSSSPPP',
      '.HHFEFF.SSTTSPPPB',
      '..HHFFF.SSSSSPPPP',
      '................',
      '................',
      '................',
      '................',
       '................'
    ],
    /* 紧张/心虚（郝哥被质问时） */
    nervous: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.FEFFFFEF.',
      '.FFFFFFFF.',
      '..FMMMF...',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      'AASSTTSSAA',
      '..ASSSSAA.',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ],
    /* 震惊/被捅（郝哥倒地前） */
    shock: [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HFFFFFFH.',
      '.EEFFFFEE.',
      '.FFFFFFFF.',
      '..FMMMM...',
      '..SVVVVS..',
      '.ASSSSSSA.',
      '.ASTTTSSA.',
      'AASSSTTSAA',
      '.ASSSSSSA.',
      '..SSSSSS..',
      '..PPPPPP..',
      '..PP..PP..',
      '..PP..PP..',
      '..BB..BB..'
    ]
  };

  /* ================= 角色调色板 =================
     同一 BODY，不同人生。 */
  const SKINS = {
    /* 刘华强：黑衬衫黑T恤·寸头窄脸·胸前钥匙链 */
    huaqiang: {
      H: '#17141a', F: '#c99e78', E: '#141014', M: '#8f5348', '-': '#b98a6c',
      S: '#23252b', A: '#2c2e36', V: '#383b44', T: '#c8ccd4',
      P: '#2e3038', B: '#191a1f'
    },
    /* 郝哥：墨绿夹克·军绿圆领T·圆胖脸黄皮 */
    hao: {
      H: '#241f18', F: '#c49a70', E: '#181114', M: '#7a463c', '-': '#d8b284',
      S: '#3d4a35', A: '#333f2c', V: '#5a6647', T: '#5a6647',
      P: '#3a3d33', B: '#22201a'
    },
    /* 瓜摊伙计：浅灰短袖青年 */
    kid: {
      H: '#201a16', F: '#d0a67c', E: '#161014', M: '#94584c', '-': '#e0ba90',
      S: '#8a8578', A: '#767164', V: '#9a9588', T: '#9a9588',
      P: '#4a4a42', B: '#26241e'
    }
  };

  function person(pose, x, y, skin, o) {
    o = o || {};
    const art = BODY[pose] || BODY.idle;
    const map = typeof skin === 'string' ? SKINS[skin] : skin;
    PX.spr(art, x, y, map, { s: o.s || 1, flip: o.flip });
  }
  /* 呼吸微动：确定性两帧切换，永不破坏一致性 */
  function idlePose(t, seed) {
    return Math.sin(t * 1.6 + (seed || 0)) > .82 ? 'idle2' : 'idle';
  }

  /* ================= 道具精灵 ================= */

  /* 西瓜（贴地椭圆，深绿纹） */
  function melon(x, y, s, flip) {
    const a = [
      '..DGGD..',
      '.DGDDGD.',
      'DGGDDGGD',
      'DGDGGDGD',
      '.DGGGGD.',
      '..DDDD..'
    ];
    PX.spr(a, x, y, { D: '#2e4a2c', G: '#7ba05b' }, { s: s || 1, flip });
  }
  /* 瓜堆（错落三只） */
  function melonPile(x, y, s) {
    melon(x, y, s);
    melon(x + 7 * (s || 1), y, s);
    melon(x + F(3.5 * (s || 1)), y - 5 * (s || 1), s);
  }
  /* 裂开的瓜：红瓤外翻 */
  const MELON_OPEN = [
    '..DGGWWDG...',
    '.DGWRWWRRGD.',
    'DGWWWWWWGGD.',
    'DRWWWWWWRRGD',
    'DRRWWWWRRRGD',
    '.DRRRRRRRRD.',
    '..DDDDDDD...'
  ];
  function melonOpen(x, y, s) {
    PX.spr(MELON_OPEN, x, y, {
      D: '#2e4a2c', G: '#7ba05b', W: '#e86a6a', R: '#c23b3b'
    }, { s: s || 1 });
  }
  /* 台秤（铁灰底盘+立杆+托盘；磁铁暗格=盘下暗块） */
  function scale(x, y, s, magnet) {
    s = s || 1;
    PX.rect(x, y + 10 * s, 12 * s, 2 * s, '#4a4d52');
    PX.rect(x + 1 * s, y + 9 * s, 10 * s, 1 * s, '#5c6066');
    if (magnet) PX.rect(x + 5 * s, y + 8 * s, 2 * s, 1 * s, '#20222a');
    PX.rect(x + 5 * s, y + 3 * s, 2 * s, 6 * s, '#4a4d52');
    PX.rect(x + 3 * s, y + 1 * s, 6 * s, 2 * s, '#5c6066');
    PX.hline(x + 3 * s, y + 1 * s, 6 * s, '#71767e');
    PX.px(x + 6 * s, y + 5 * s, '#8a8f98');
  }
  /* 水果刀 */
  function knife(x, y, s, flip) {
    const a = [
      'KKKKKK.',
      'KKKKKK.',
      'WWWWWW.',
      '..WW...',
      '..HH...'
    ];
    PX.spr(a, x, y, { K: '#b8bcc0', W: '#8f949c', H: '#6b4a32' }, { s: s || 1, flip });
  }
  /* 菠萝 */
  const PINE = [
    '..X.X..',
    '.XXXXX.',
    '..YYY..',
    '.YYYYY.',
    '.YYYYY.',
    '.YYYYY.',
    '..YYY..'
  ];
  function pineapple(x, y, s) {
    PX.spr(PINE, x, y, { X: '#5a7a3c', Y: '#c89a3c' }, { s: s || 1 });
  }
  /* 木椅 */
  function chair(x, y, s) {
    s = s || 1;
    PX.rect(x, y - 8 * s, 2 * s, 10 * s, '#6b4a32');
    PX.rect(x, y - 2 * s, 10 * s, 2 * s, '#7a5638');
    PX.rect(x + 8 * s, y, 2 * s, 2 * s, '#6b4a32');
    PX.hline(x + 1 * s, y - 7 * s, 1 * s, '#8a6644');
  }
  /* 踏板摩托车（侧视，骑手由外部叠加） */
  function moto(x, y, s, flip) {
    s = s || 1;
    const b = '#7a1f24';       // 红色车壳
    const dk = '#4a1216';
    PX.alpha(1);
    // 车轮
    PX.circle(x + 4 * s, y + 9 * s, 3 * s, '#1a1a1e');
    PX.circle(x + 17 * s, y + 9 * s, 3 * s, '#1a1a1e');
    PX.circle(x + 4 * s, y + 9 * s, 1 * s, '#55575e');
    PX.circle(x + 17 * s, y + 9 * s, 1 * s, '#55575e');
    // 车身
    PX.rect(x + 6 * s, y + 6 * s, 10 * s, 3 * s, b);
    PX.rect(x + 8 * s, y + 4 * s, 5 * s, 3 * s, b);
    PX.rect(x + 6 * s, y + 6 * s, 10 * s, 1 * s, dk);
    // 前把+后座
    PX.line(x + 15 * s, y + 4 * s, x + 18 * s, y + 1 * s, '#3a3c44', s);
    PX.rect(x + 5 * s, y + 3 * s, 3 * s, 1 * s, '#2a2c33');
    PX.px(x + 18 * s, y + 1 * s, '#c8ccd4');
  }

  /* ================= 环境部件 ================= */

  /* 天空（阴天灰绿渐变，缓存） */
  function sky() {
    return PX.cached('sky', 320, 180, function (cx) {
      PX.use(cx);
      for (let y = 0; y < 96; y++) {
        const k = y / 96;
        PX.hline(0, y, 320, PX.mix('#9aa093', '#7d8478', k));
      }
      // 云带（固定种子）
      const r = PX.mulberry(42);
      for (let i = 0; i < 8; i++) {
        const cxp = r() * 340, cy = 8 + r() * 40, w = 30 + r() * 60, h = 4 + r() * 6;
        PX.ditherRect(cxp, cy, w, h, '#a8ada0', .6);
        PX.ditherRect(cxp + 5, cy + h - 2, w - 12, 2, '#b4b9ac', .5);
      }
    });
  }
  /* 卷帘门商铺排（背景，缓存） */
  function shops() {
    return PX.cached('shops', 400, 70, function (cx) {
      PX.use(cx);
      const r = PX.mulberry(77);
      let x = 0;
      while (x < 400) {
        const w = 34 + F(r() * 22);
        // 店体
        PX.rect(x, 8, w, 62, '#6e6b5e');
        PX.rect(x, 8, w, 3, '#5a574c');
        // 卷帘门
        const dw = w - 10;
        PX.rect(x + 5, 26, dw, 40, '#7d7a6b');
        for (let yy = 28; yy < 64; yy += 3) PX.hline(x + 5, yy, dw, '#6b6859');
        PX.rectO(x + 5, 26, dw, 40, '#55534a');
        // 招牌
        if (r() > .35) {
          const sw = Math.min(dw - 4, 20 + r() * 14);
          PX.rect(x + (w - sw) / 2, 13, sw, 8, r() > .5 ? '#8a3c34' : '#3c5a6e');
          for (let sx = 0; sx < 3; sx++) PX.rect(x + (w - sw) / 2 + 3 + sx * ((sw - 6) / 3), 15, 3, 4, '#d8d2c0');
        }
        x += w + 2;
      }
      PX.use(cx);
    });
  }
  /* 地面 */
  function ground() {
    return PX.cached('ground', 320, 84, function (cx) {
      PX.use(cx);
      const r = PX.mulberry(99);
      for (let y = 0; y < 84; y++) {
        const k = y / 84;
        PX.hline(0, y, 320, PX.mix('#7a776a', '#5a594f', k));
      }
      for (let i = 0; i < 260; i++) {
        PX.px(r() * 320, r() * 84, r() > .5 ? '#6e6d62' : '#52514a');
      }
      // 路缘石
      PX.hline(0, 2, 320, '#8a877a');
      PX.hline(0, 3, 320, '#66635a');
    });
  }
  /* 瓜棚（摊位顶棚+支架，缓存单件） */
  function awning(x, y, w) {
    PX.rect(x, y, w, 3, '#8a2f2a');
    PX.rect(x, y + 3, w, 2, '#6e2420');
    for (let i = 0; i < w; i += 6) PX.vline(x + i + 2, y, 2, '#a04440');
    PX.vline(x + 2, y + 5, 34, '#5a4a38');
    PX.vline(x + w - 3, y + 5, 34, '#5a4a38');
  }
  /* 摊台（木板台面） */
  function stallTable(x, y, w) {
    PX.rect(x, y, w, 5, '#7a5638');
    PX.hline(x, y, w, '#8a6644');
    PX.rect(x + 2, y + 5, 3, 8, '#63452c');
    PX.rect(x + w - 5, y + 5, 3, 8, '#63452c');
  }
  /* 远处路人剪影（缓慢移动，确定性） */
  const CROWD = (function () {
    const r = PX.mulberry(555), a = [];
    for (let i = 0; i < 5; i++) a.push({ y0: 74 + r() * 8, sp: 3 + r() * 5, off: r() * 400, c: r() > .5 ? '#4a4840' : '#3c3a34' });
    return a;
  })();
  function crowd(t) {
    for (const c of CROWD) {
      const x = ((c.off - t * c.sp) % 420) - 40;
      PX.rect(x, c.y0 - 9, 3, 9, c.c);
      PX.rect(x + 1, c.y0 - 12, 3, 3, c.c);
    }
  }
  /* 自行车经过（远景装饰） */
  function bikePass(t, y) {
    const x = 360 - ((t * 26) % 460);
    PX.circle(x, y + 4, 2, '#2c2c30');
    PX.circle(x + 8, y + 4, 2, '#2c2c30');
    PX.line(x, y + 4, x + 4, y, '#3c3c42');
    PX.line(x + 4, y, x + 8, y + 4, '#3c3c42');
    PX.rect(x + 3, y - 3, 2, 3, '#3c3c42');
  }

  /* 白闪（劈瓜冲击帧） */
  function flash(a) {
    PX.alpha(a); PX.rect(0, 0, 320, 180, '#fff8ea'); PX.alpha(1);
  }
  /* 瓜汁飞溅粒子（确定性） */
  const SPLASH = (function () {
    const r = PX.mulberry(1314), a = [];
    for (let i = 0; i < 26; i++) {
      const ang = -Math.PI / 2 + (r() - .5) * 2.4;
      const sp = 20 + r() * 46;
      a.push([Math.cos(ang) * sp, Math.sin(ang) * sp, r()]);
    }
    return a;
  })();
  function splash(x, y, t0, t, dur) {
    const p = t - t0;
    if (p < 0 || p > dur) return;
    const k = p / dur;
    for (const d of SPLASH) {
      const px = x + d[0] * p;
      const py = y + d[1] * p + 90 * p * p;
      if (py > 172) continue;
      PX.alpha((1 - k) * .95);
      if (d[2] > .72) PX.rect(px, py, 2, 2, '#c23b3b');
      else PX.px(px, py, d[2] > .4 ? '#e86a6a' : '#8f2a2a');
      PX.alpha(1);
    }
  }
  /* 打字机字幕框（底部横条式） */
  function subBar(txt, k, opts) {
    opts = opts || {};
    const sz = opts.big ? 14 : 12;
    const bh = opts.big ? 20 : 17;
    const rate = opts.big ? 18 : 22;
    const nChar = Math.min(txt.length, F(k * rate) + 1);
    const wpx = PX.tw(txt, sz);
    const by = opts.y == null ? 157 : opts.y;
    const bx = 160 - wpx / 2 - 8, bw = wpx + 16;
    PX.alpha(.8); PX.rect(bx, by, bw, bh, 'rgba(8,10,8,.88)'); PX.alpha(1);
    PX.alpha(.55);
    PX.hline(bx, by, bw, '#8a7a4a');
    PX.hline(bx, by + bh - 1, bw, '#8a7a4a');
    PX.alpha(1);
    PX.rect(bx + 2, by + 3, 2, bh - 6, '#c9a44a');
    PX.typeText(txt, 160 + 2, by + 3, '#f2e8ce', { size: sz, align: 'c', shadow: 1, shadowC: '#050604' }, nChar);
    /* 说话人标签（左上小字） */
    if (opts.who === 'hq') {
      PX.typeText('华', 4, 4, '#c8ccd4', { size: 10, shadow: 1, shadowC: '#000' });
    } else if (opts.who === 'hao') {
      PX.typeText('郝', 4, 4, '#5a6647', { size: 10, shadow: 1, shadowC: '#000' });
    }
  }

  return {
    SKINS, BODY, person, idlePose,
    melon, melonPile, melonOpen, scale, knife, pineapple, chair, moto,
    sky, shops, ground, awning, stallTable, crowd, bikePass,
    flash, splash, subBar
  };
})();
