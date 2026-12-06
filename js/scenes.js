/* 华强买瓜 · 像素剧场 —— 分镜脚本
 * 时间轴基准：audio.mp3（原视频30s起，126.78s）
 * 台词时间戳：Gemini JSON 校准（A = G + 10.5s），静默锚点验证
 * 姿势模式：每幕姿势查表时间线，空档插过渡姿势，对方说话有反应帧
 */
'use strict';
(function(){
const PX = window.PX, ART = window.ART, R = PX.R, F = Math.floor;
const SCENES = { list: [] };
SCENES.push = function(o) { this.list.push(o); };
const mix = PX.mix, clamp = PX.clamp, sat = PX.sat, ease = t => t<.5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2;
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

/* ---------- 姿势查表：poseAt(tl, table) ---------- */
function poseAt(tl, table){
  let pose = table[0][1];
  for(const [t, p] of table){ if(tl >= t) pose = p; else break; }
  return pose;
}
/* 华强呼吸姿势包装：idle段自动两帧呼吸 */
function hqPose(tl, table, seed){
  const p = poseAt(tl, table);
  if(p === 'idle') return ART.idlePose(tl, seed||0);
  return p;
}
/* 郝哥呼吸姿势 */
function haoPose(tl, table, seed){
  const p = poseAt(tl, table);
  if(p === 'idle') return ART.idlePose(tl + 3.7, seed||9);
  return p;
}

/* ---------- 公共场景底 ---------- */
function streetBase(t){
  ART.sky();
  PX.blit(ART.shops(), 0, 46);
  ART.ground();
  ART.crowd(t);
}
function stallFull(x, t){
  ART.awning(x, 30);
  ART.stallTable(x, 62);
  ART.melonPile(x + 4, 58);
  ART.pineapple(x + 66, 66);
  ART.chair(x + 84, 64);
}

/* ==============================================================
 * 幕 01 ARRIVE 骑车入场 0 → 16
 * f30s摩托入画 / 引擎声连续 / f46s≈16s已下车
 * ============================================================== */
{
  const draw = (tl, p) => {
    streetBase(tl);
    stallFull(196, tl);
    const mx = R(lerp(-36, 108, ease(clamp(tl / 13.5, 0, 1))));
    const bob = (tl > 1 && tl < 12.5) ? R(Math.sin(tl * 9) * 1.2) : 0;
    ART.moto(mx, 78 + bob, {flip: false});
    const riding = tl < 13.2;
    if(riding){
      ART.person(hqPose(tl, [[0,'idle'],[0.8,'walk'],[4.2,'idle'],[7.5,'walk'],[11,'idle']]), mx + 2, 62 + bob, 'huaqiang', {s:1});
      if(tl > 0.6 && tl < 12.8){
        const ex = mx - 10 - (tl * 6 % 14);
        PX.alpha(.5 - (tl * 6 % 14) / 28);
        PX.circle(ex, 88, 2, '#6a6a76'); PX.circle(ex - 4, 90, 1, '#6a6a76');
        PX.alpha(1);
      }
    } else {
      ART.person('idle', 118, 66, 'huaqiang', {s:1});
    }
    ART.subBar('2003年 · 石家庄 · 街边瓜摊', tl, {y: 148, k: 0.02, hold: 4.5});
  };
  SCENES.push({id:'ARRIVE', name:'骑车载道', dur:16, draw, out:{type:'crossFade', dur:1.2}});
}

/* ==============================================================
 * 幕 02 WALK 走向瓜摊 16 → 19.5
 * 步行接近，第一句台词 20.0 前到位
 * ============================================================== */
{
  const draw = (tl, p) => {
    streetBase(tl);
    stallFull(196, tl);
    const wx = R(lerp(118, 168, tl / 3.5));
    const pose = poseAt(tl, [[0,'walk'],[2.6,'idle'],[3.1,'walk']]);
    ART.person(pose, wx, 66, 'huaqiang', {s:1});
    ART.person(haoPose(tl, [[0,'idle']]), 226, 62, 'hao', {s:1});
  };
  SCENES.push({id:'WALK', name:'走向瓜摊', dur:3.5, draw, out:{type:'flashCut', dur:.35}});
}

/* ==============================================================
 * 幕 03 ASK 问价 19.5 → 31
 * 台词：20.0华强问价 / 22.5郝哥两块 / 24.7华强金子 / 28.5郝哥大棚
 * 静默锚点：20.4 / 25.4 / 26.5 / 30.1
 * 正反打：说话人切近景，听者有反应帧
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 19.5; const at = T + tl;
    const shot = F(tl / 2.8) % 2;            // 正反打镜头切换
    streetBase(at);
    stallFull(196, at);
    const hqTable = [[0,'idle'],[0.5,'reach'],[2.2,'idle'],[3.0,'stare'],[5.2,'reach'],[7.2,'idle'],[8.0,'stare'],[10.5,'idle']];
    const haoTable = [[0,'idle'],[3.0,'reach'],[5.0,'idle'],[7.5,'reach'],[9.5,'idle']];
    if(shot === 0){                            // 中景双人
      ART.person(hqPose(tl, hqTable, 1), 168, 66, 'huaqiang', {s:1});
      ART.person(haoPose(tl, haoTable), 226, 62, 'hao', {s:1});
    } else if(at < 24){                        // 华强近景（问价）
      ART.person(hqPose(tl, hqTable, 1), 150, 58, 'huaqiang', {s:2});
      PX.alpha(.35); PX.rect(0, 0, PX.W, PX.H, '#1a1c17'); PX.alpha(1);
    } else {                                   // 郝哥近景（答话）
      ART.person(haoPose(tl, haoTable), 160, 54, 'hao', {s:2});
      PX.alpha(.35); PX.rect(0, 0, PX.W, PX.H, '#1a1c17'); PX.alpha(1);
    }
    if(tl < 1.0) ART.subBar('哥们儿，这瓜多少钱一斤啊？', tl - 0.5, {who:'hq'});
    else if(tl < 4.4) ART.subBar('两块钱一斤。', tl - 3.0, {who:'hao'});
    else if(tl < 8.2) ART.subBar('What？这瓜皮子是金子做的，还是瓜粒子是金子做的？', tl - 5.2, {who:'hq'});
    else ART.subBar('你看现在哪有瓜啊？这都是大棚的瓜，你嫌贵我还嫌贵呢。', tl - 9.0, {who:'hao'});
  };
  SCENES.push({id:'ASK', name:'问价', dur:11.5, draw, out:{type:'crossFade', dur:1.0}});
}

/* ==============================================================
 * 幕 04 DOUBT 保熟争议 31 → 52.5
 * 台词：33.5挑一个 / 36怎么样 / 38.7保熟吗★ / 42生瓜蛋子
 *       46.5我问保熟吗★ / 51找茬
 * 静默锚点：32.7 / 35.2 / 43.8-45.9大停顿★ / 48.3
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 31; const at = T + tl;
    streetBase(at);
    stallFull(196, at);
    /* 华强姿势线：问保熟时前倾stare，大停顿时压迫凝视 */
    const hqTable = [
      [0,'idle'],[1.6,'reach'],[3.2,'idle'],[4.8,'lookDown'],[6.4,'idle'],
      [7.7,'stare'],[10.2,'idle'],[12.8,'lookDown'],[14.6,'stare'],[17.2,'idle'],[19.2,'stare']
    ];
    /* 郝哥姿势线：递瓜→拍胸脯→被逼问后退→擦汗 */
    const haoTable = [
      [0,'idle'],[3.4,'reach'],[5.4,'idle'],[9.4,'reach'],[11.2,'idle'],
      [14.2,'nervous'],[16.4,'idle'],[18.6,'nervous'],[20.2,'idle']
    ];
    const z = 1 + sat(tl / 21.5) * .1;         // 缓慢推近
    const cx = R(196 * z), cy = R(70 * z);
    PX.save && 0;
    ART.person(hqPose(tl, hqTable, 2), R((168 - 196) * z + 160), R((66 - 70) * z + 74), 'huaqiang', {s:1});
    ART.person(haoPose(tl, haoTable), R((226 - 196) * z + 160), R((62 - 70) * z + 74), 'hao', {s:1});
    /* 43.8 大停顿：暗角收紧 + 张力线 */
    if(tl > 12.4 && tl < 15.4){
      const k = sat((tl - 12.4) / .8) * sat((15.4 - tl) / .8);
      PX.alpha(k * .55);
      PX.ditherRect(0, 0, PX.W, 26, '#12140f');
      PX.ditherRect(0, PX.H - 30, PX.W, 30, '#12140f');
      PX.alpha(k * .3);
      for(let i = 0; i < 5; i++) PX.hline(150, 158 + i * 3, 90, '#2a2e24');
      PX.alpha(1);
    }
    if(tl < 3.4) ART.subBar('给我挑一个。', tl - 2.5, {who:'hq'});
    else if(tl < 6.6) ART.subBar('行。这个怎么样？', tl - 5.0, {who:'hao'});
    else if(tl < 10.4) ART.subBar('这瓜保熟吗？', tl - 7.7, {who:'hq', big:true});
    else if(tl < 14.4) ART.subBar('我开水果摊的，能卖给你生瓜蛋子啊？', tl - 11.0, {who:'hao'});
    else if(tl < 18.8) ART.subBar('我问你这瓜保熟吗？', tl - 15.5, {who:'hq', big:true});
    else ART.subBar('你是故意找茬是不是？你要不要吧！', tl - 20.0, {who:'hao'});
  };
  SCENES.push({id:'DOUBT', name:'保熟争议', dur:21.5, draw, out:{type:'crossFade', dur:1.0}});
}

/* ==============================================================
 * 幕 05 PICK 挑瓜上秤 52.5 → 64.5
 * 台词：55.5 熟肯定要；之后挑瓜→上秤动作填充
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 52.5; const at = T + tl;
    streetBase(at);
    stallFull(196, at);
    const hqTable = [[0,'stare'],[2.2,'idle'],[5.0,'lookDown'],[8.4,'idle']];
    const haoTable = [[0,'idle'],[1.2,'reach'],[3.6,'lookDown'],[6.0,'reach'],[8.6,'idle']];
    ART.person(hqPose(tl, hqTable, 3), 168, 66, 'huaqiang', {s:1});
    ART.person(haoPose(tl, haoTable), 226, 62, 'hao', {s:1});
    /* 郝哥抱瓜→放秤动作：瓜从摊台移动到秤盘 */
    if(tl > 4.2 && tl < 8.0){
      const k = ease(sat((tl - 4.2) / 3.4));
      const mx2 = R(lerp(206, 248, k)), my2 = R(lerp(56, 50, k) + Math.sin(k * Math.PI) * -6);
      ART.melon(mx2, my2, {s:1});
    } else if(tl >= 8.0){
      ART.melon(248, 50, {s:1});
    }
    ART.scale(244, 58, {s:1});
    if(tl < 3.6) ART.subBar('你这瓜要是熟，我肯定要啊。', tl - 3.0, {who:'hq'});
    else if(tl > 9.2 && tl < 11.4) ART.subBar('十五斤。', tl - 9.2, {who:'hao'});
  };
  SCENES.push({id:'PICK', name:'挑瓜上秤', dur:12, draw, out:{type:'pixelDissolve', dur:1.1}});
}

/* ==============================================================
 * 幕 06 WEIGH 称重拆穿 64.5 → 78
 * 台词：64.5十五斤三十块 / 68秤有问题 / 70磁铁掉落★ / 72.5你他妈找茬
 * 特写：snap_zoom 到秤盘 → 磁铁掉落 → 双人
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 64.5; const at = T + tl;
    streetBase(at);
    stallFull(196, at);
    if(tl < 8.2){
      /* 秤盘特写 s=4 */
      
      PX.rect(0, 0, PX.W, PX.H, '#3a3d35');
      ART.scale(96, 40, {s:4});
      ART.melon(120, 22, {s:4});
      if(tl > 5.5 && tl < 6.4){                /* 磁铁掉落 70s */
        const k = sat((tl - 5.5) / .5);
        PX.rect(R(150), R(60 + k * 60), 6, 5, '#5a5e66');
      } else if(tl >= 6.4){
        PX.rect(150, 122, 6, 5, '#5a5e66');
      }
    } else {
      /* 双人中景：华强掀秤质问 */
      const hqTable = [[8.2,'reach'],[10.4,'stare']];
      const haoTable = [[8.2,'nervous'],[10.6,'stare']];
      ART.person(hqPose(tl, hqTable, 4), 168, 66, 'huaqiang', {s:1});
      ART.person(haoPose(tl, haoTable), 226, 62, 'hao', {s:1});
      ART.scale(244, 58, {s:1});
    }
    if(tl < 2.6) ART.subBar('十五斤，三十块。', tl - 0.2, {who:'hao'});
    else if(tl < 6.6) ART.subBar('你这哪够十五斤啊？你这秤有问题啊。', tl - 3.5, {who:'hq', big:true});
    else if(tl >= 8.2) ART.subBar('你他妈故意找茬是不是？你要不要吧！', tl - 8.0, {who:'hao'});
  };
  SCENES.push({id:'WEIGH', name:'称重拆穿', dur:13.5, draw, out:{type:'flashCut', dur:.4}});
}

/* ==============================================================
 * 幕 07 LOOK 抱瓜端详 78 → 90.5
 * 无台词静默段（87.7-89.4静默★）—— 端详动作序列填充
 * 抱瓜→托举→敲瓜听声→皱眉凝视→抬眼
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 78; const at = T + tl;
    streetBase(at);
    stallFull(196, at);
    /* 姿势序列：idle→lookDown(接瓜)→抱瓜端详→敲瓜→凝视→stare抬眼 */
    const hqTable = [
      [0,'idle'],[1.2,'reach'],[2.4,'lookDown'],[5.0,'idle'],
      [6.2,'lookDown'],[8.6,'idle'],[9.8,'lookDown'],[11.2,'stare']
    ];
    const pose = hqPose(tl, hqTable, 5);
    /* 华强中近景抱瓜 */
    const hx = 158, hy = 60;
    ART.person(pose, hx, hy, 'huaqiang', {s:2});
    if(tl > 2.4 && tl < 11.2){
      const sway = Math.sin(tl * 1.3) * 1.2;
      ART.melon(R(hx + 14 + sway), R(hy + 8), {s:1});
    }
    /* 敲瓜瞬间：小十字闪光 */
    if(tl > 6.2 && tl < 6.5){
      PX.alpha(sat(1 - (tl - 6.2) / .3));
      PX.px(R(hx + 20), R(hy + 10), '#f2e8ce');
      PX.px(R(hx + 21), R(hy + 10), '#f2e8ce'); PX.px(R(hx + 19), R(hy + 10), '#f2e8ce');
      PX.px(R(hx + 20), R(hy + 9), '#f2e8ce'); PX.px(R(hx + 20), R(hy + 11), '#f2e8ce');
      PX.alpha(1);
    }
    /* 郝哥远处等待，递瓜后抱臂 */
    ART.person(haoPose(tl, [[0,'idle'],[1.0,'reach'],[2.6,'idle']]), 232, 64, 'hao', {s:1});
    /* 末段静默压迫：轻微暗角呼吸 */
    if(tl > 9.7){
      const k = sat((tl - 9.7) / 1.5) * .4;
      PX.alpha(k); PX.ditherRect(0, 0, PX.W, 18, '#12140f'); PX.ditherRect(0, PX.H - 20, PX.W, 20, '#12140f'); PX.alpha(1);
    }
  };
  SCENES.push({id:'LOOK', name:'抱瓜端详', dur:12.5, draw, out:{type:'glitchTear', dur:.5}});
}

/* ==============================================================
 * 幕 08 SLASH 劈瓜 90.5 → 99
 * 台词：90.5"这瓜要是生的你自己吞进去" → 93劈瓜★ → 96.5捅刀★
 * 蓄力→白闪→裂瓜飞溅→捅刀白闪
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 90.5; const at = T + tl;
    streetBase(at);
    stallFull(196, at);
    const hqTable = [[0,'stare'],[1.6,'reach'],[2.2,'slashUp'],[2.9,'slashDown'],[4.2,'idle'],[5.6,'slashUp'],[6.1,'slashDown'],[7.4,'idle']];
    const pose = hqPose(tl, hqTable, 6);
    ART.person(pose, 168, 66, 'huaqiang', {s:1});
    /* 郝哥：惊恐后退→被捅→捂腹 */
    const haoTable = [[0,'nervous'],[2.6,'shock'],[5.9,'shock'],[6.6,'lie']];
    ART.person(haoPose(tl, haoTable), 226, 62, 'hao', {s:1});
    /* 劈瓜 93s（tl=2.5）：白闪 + 裂瓜 + 飞溅 */
    if(tl >= 2.5 && tl < 2.55) ART.flash(.85);
    if(tl >= 2.5){
      ART.melonOpen(214, 58, {s:1});
      ART.splash(216, 60, tl - 2.5, 1.4);
    } else if(tl >= 1.6){
      ART.melon(214, 58, {s:1});
    }
    /* 捅刀 96.5s（tl=6.0）：白闪 + 震屏 */
    if(tl >= 6.0 && tl < 6.06) ART.flash(.7);
    if(tl >= 6.0 && tl < 6.9){
      
      const sh = R((6.9 - tl) * 5);
      PX.blit(PX.cached('shake' + F(tl * 20), 1, 1, c => { PX.use(c); PX.rect(0, 0, 1, 1, '#000'); }), sh, 0);
      PX.alpha(.25 + (6.9 - tl) * .3); PX.rect(0, 0, PX.W, PX.H, '#7a1f1f'); PX.alpha(1);
    }
    if(tl < 2.3) ART.subBar('另外你说的，这瓜要是生的，你自己吞进去啊。', tl - 0.1, {who:'hq', big:true});
  };
  SCENES.push({id:'SLASH', name:'劈瓜', dur:8.5, draw, out:{type:'flashCut', dur:.45}});
}

/* ==============================================================
 * 幕 09 RED 红瓤定局 99 → 107
 * 台词：102.5 "缺斤少两是吧？生瓜是吧？"
 * 红瓤大特写 → 华强侧脸入画 → 俯视郝哥
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 99; const at = T + tl;
    if(tl < 4.6){
      /* 红瓤大特写 s=9 */
      
      PX.rect(0, 0, PX.W, PX.H, '#2a2018');
      ART.melonOpen(70, 40, {s:9});
      /* 刀斜插瓜上 */
      PX.line(R(120 + tl), R(60), R(150 + tl), R(30), '#b8bcc0');
      PX.line(R(121 + tl), R(61), R(151 + tl), R(31), '#8a8e94');
      /* 血色暗角渐入 */
      PX.alpha(sat(tl / 3) * .3); PX.ditherRect(0, 0, PX.W, 24, '#1a0d0d'); PX.ditherRect(0, PX.H - 26, PX.W, 26, '#1a0d0d'); PX.alpha(1);
      if(tl > 2.2) ART.subBar('缺斤少两是吧？生瓜是吧？', tl - 3.5, {who:'hq', big:true});
    } else {
      /* 俯视：华强立，郝哥倒地 */
      streetBase(at);
      stallFull(196, at);
      ART.person('lie', 224, 74, 'hao', {s:1});
      ART.person(hqPose(tl, [[4.6,'stare'],[7.0,'idle']], 7), 176, 66, 'huaqiang', {s:1});
      if(tl < 7.4) ART.subBar('缺斤少两是吧？生瓜是吧？', tl - 7.1, {who:'hq', big:true});
    }
  };
  SCENES.push({id:'RED', name:'红瓤定局', dur:8, draw, out:{type:'crossFade', dur:1.2}});
}

/* ==============================================================
 * 幕 10 LEAVE 从容撤离 107 → 126.78
 * 123 冷眼对视★ → 上车 → 摩托离场 → 淡黑
 * ============================================================== */
{
  const draw = (tl, p) => {
    const T = 107; const at = T + tl;
    streetBase(at);
    stallFull(196, at);
    ART.person('lie', 224, 74, 'hao', {s:1});
    ART.person(haoPose(tl, [[0,'lie']]), 232, 66, 'hao', {s:1});
    /* 阶段：站立威慑(0-9) → 缓步回头冷眼(9-16) → 上车(16-19) → 离场(19-) */
    if(tl < 16){
      const hqTable = [[0,'stare'],[3.0,'idle'],[5.5,'lookDown'],[7.5,'stare'],[11.0,'idle'],[13.0,'walk'],[15.4,'idle']];
      ART.person(hqPose(tl, hqTable, 8), 176, 66, 'huaqiang', {s:1});
    } else if(tl < 19){
      const mx = R(lerp(108, 128, (tl - 16) / 3));
      ART.moto(mx, 78, {flip:false});
      ART.person(hqPose(tl, [[16,'idle']], 8), mx + 2, 62, 'huaqiang', {s:1});
    } else {
      const mx = R(lerp(128, 378, ease(sat((tl - 19) / 7.5))));
      ART.moto(mx, 78, {flip:false});
      ART.person('idle', mx + 2, 62, 'huaqiang', {s:1});
      /* 扬尘 */
      if(tl < 27){
        for(let i = 0; i < 5; i++){
          const d = (tl * 22 + i * 9) % 30;
          PX.alpha(.4 - d / 75);
          PX.circle(R(mx - 8 - d), R(92 + (i % 3)), R(1 + d / 14), '#6a6a76');
          PX.alpha(1);
        }
      }
    }
    /* 末秒淡黑 */
    if(p > .88){ PX.alpha((p - .88) / .12); PX.rect(0, 0, PX.W, PX.H, '#000'); PX.alpha(1); }
  };
  SCENES.push({id:'LEAVE', name:'从容撤离', dur:19.78, draw, out:null});
}

/* 总长校验：16+3.5+11.5+21.5+12+13.5+12.5+8.5+8+19.78 = 126.78 ✓ */
window.SCENES = SCENES;
})();
