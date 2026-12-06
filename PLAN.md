# 华强买瓜 NDS 游戏化改造 — 详细实施计划

## 项目目标
将现有的音频驱动像素动画改为 NDS 风格互动游戏，保留原声 + 添加 chiptune 音效，
几乎每幕都有玩家互动（选择/QTE/点击），单屏叠加式 UI。

## 架构改造总览

### 现有架构
```
audio.mp3 → track.currentTime → main.js loop → scenes.js draw → PX 渲染 → CRT 后处理
```

### 改造后架构
```
audio.mp3 → game.js 状态机 → main.js loop → scenes.js draw → PX 渲染 → NDS 后处理
                ↑                                      ↑
          player input                          interaction hooks
          sfx.js 音效                           (pause/resume/branch)
```

---

## Phase 1: NDS 视觉外壳 (CSS + HTML)

### 1.1 改造 index.html

**当前布局：** CRT 电视机（单屏）
**改后布局：** NDS 掌机风格（单屏 + 互动 UI 覆盖层）

```html
<body>
  <div id="nds">
    <!-- 上盖品牌 -->
    <div class="nds-brand">华强买瓜 · PIXEL THEATER</div>
    <div class="nds-led"></div>

    <!-- 主屏幕 -->
    <div class="screen-frame">
      <canvas id="stage" width="1280" height="720"></canvas>
      <div class="glass"></div>
      <div class="lcd-grid"></div>
      <div class="lcd-sub"></div>
      <div class="lcd-glow"></div>

      <!-- 互动 UI 覆盖层（JS 动态显示/隐藏） -->
      <div id="hud" class="hud hidden">
        <!-- 对话框 -->
        <div id="dialogBox" class="dialog-box hidden">
          <div id="dialogText" class="dialog-text"></div>
          <div id="dialogHint" class="dialog-hint">点击继续 ▶</div>
        </div>
        <!-- 选项按钮组 -->
        <div id="choiceBox" class="choice-box hidden">
          <div id="choiceTitle" class="choice-title"></div>
          <div id="choiceBtns" class="choice-btns"></div>
        </div>
        <!-- QTE 提示 -->
        <div id="qteBox" class="qte-box hidden">
          <div id="qteText" class="qte-text"></div>
          <div id="qteBar" class="qte-bar"><div id="qteFill" class="qte-fill"></div></div>
        </div>
        <!-- 点击提示 -->
        <div id="tapHint" class="tap-hint hidden">
          <span id="tapText"></span>
        </div>
        <!-- 底部状态栏 -->
        <div id="statusBar" class="status-bar">
          <span id="sceneLabel"></span>
          <span id="scoreLabel"></span>
        </div>
      </div>
    </div>

    <!-- 铰链 -->
    <div class="hinge"></div>

    <!-- 下区（控制 + 信息） -->
    <div class="deck">
      <div class="deck-left">
        <button id="btnMute" class="ctrl-btn" title="静音">🔊</button>
      </div>
      <div class="deck-mid">
        <span id="sceneName">—</span>
        <div id="prog"><div id="fill"></div></div>
        <span id="tc">00:00 / 00:00</span>
      </div>
      <div class="deck-right">
        <button id="btnFull" class="ctrl-btn" title="全屏">⛶</button>
        <button id="btnReplay" class="ctrl-btn" title="重来">⟲</button>
      </div>
    </div>
  </div>

  <audio id="track" src="audio.mp3" preload="auto"></audio>

  <script src="js/px.js"></script>
  <script src="js/art.js"></script>
  <script src="js/transitions.js"></script>
  <script src="js/sfx.js"></script>       <!-- 新增 -->
  <script src="js/game.js"></script>      <!-- 新增 -->
  <script src="js/scenes.js"></script>
  <script src="js/main.js"></script>
</body>
```

### 1.2 改造 css/style.css

**保留：** 基础变量、字体
**替换：** CRT 机箱 → NDS 掌机外壳
**新增：** 铰链、LCD 滤镜、互动 UI 组件样式

关键 CSS 组件：
- `.nds` — NDS 机身（圆角、渐变背景、阴影）
- `.screen-frame` — 屏幕边框（5px 深色边框 + 内阴影）
- `.glass` — 玻璃反光（左上角渐变高光）
- `.lcd-grid` — LCD 网格（横竖细线 repeating-linear-gradient）
- `.lcd-sub` — RGB 子像素（红绿蓝竖条纹）
- `.lcd-glow` — LCD 蓝光（内阴影）
- `.hinge` — 铰链（宽条 + 两侧装饰）
- `.hud` — 互动 UI 覆盖层（absolute 定位，pointer-events 控制）
- `.dialog-box` — 对话框（底部半透明黑底 + 像素风边框）
- `.choice-box` — 选项容器（居中弹窗）
- `.choice-btns` — 选项按钮网格（2-3 列）
- `.qte-box` — QTE 提示（居中大字 + 进度条）
- `.tap-hint` — 点击提示（闪烁文字）
- `.status-bar` — 底部状态栏（幕名 + 得分）

---

## Phase 2: 游戏状态机 (game.js)

### 2.1 状态定义

```javascript
var Game = (function(){
  var state = 'title';
  // state 流转:
  //   title → auto ↔ choose → auto ↔ qte → auto ↔ tap → auto → ending
  //   各种互动状态都可以从 auto 进入，完成后回到 auto
  
  var score = 0;        // 累计得分（影响结局）
  var choices = {};     // 记录所有选择 { sceneId: choiceIndex }
  var paused = false;   // 音频暂停标记
  var interactQueue = []; // 待执行的互动事件队列
  
  return { init, update, handleInput, getState, getScore, ... };
})();
```

### 2.2 核心方法

| 方法 | 作用 |
|------|------|
| `init()` | 初始化状态机，绑定输入 |
| `update(dt)` | 每帧更新：检查互动触发、更新 QTE 计时 |
| `handleInput(type, data)` | 处理玩家输入（click/key） |
| `pauseForChoice(opts)` | 暂停音频，显示选项，等待选择 |
| `startQTE(opts)` | 启动 QTE 事件（计时 + 连击） |
| `startTap(opts)` | 启动点击事件（需要 N 次点击） |
| `resume()` | 互动结束，恢复音频播放 |
| `getState()` | 返回当前状态 |
| `getScore()` | 返回累计得分 |

### 2.3 互动事件定义

每个场景的互动点在 scenes.js 中通过 `interact` 属性定义：

```javascript
SCENES.push({
  id: 'ASK',
  dur: 11.5,
  draw: function(tl, p) { ... },
  interact: {
    type: 'choice',        // choice | qte | tap | inspect
    trigger: 6.0,          // 场景内触发时间（秒）
    timeout: 8,            // 超时秒数（0=无限）
    data: {
      title: '郝哥：两块钱一斤。',
      options: [
        { text: '这瓜皮子是金子做的？', score: +1, flag: 'sarcastic' },
        { text: '行，来一个。', score: 0, flag: 'agree' },
        { text: '你这瓜保熟吗？', score: +2, flag: 'direct' }
      ]
    },
    onChoose: function(idx, flag) {
      // 根据选择设置后续场景的分支
      choices['ASK'] = flag;
    }
  }
});
```

---

## Phase 3: 音效引擎 (sfx.js)

### 3.1 架构

```javascript
var SFX = (function(){
  var ctx = null;       // AudioContext（延迟创建）
  var master = null;    // 主增益
  
  // 音效库（WebAudio 合成，不依赖外部文件）
  var sounds = {
    click:    { type:'sine', freq:[800,600], dur:0.08 },
    choose:   { type:'sine', freq:[400,600,800], dur:0.15 },
    qte_ok:   { type:'square', freq:[523,659,784], dur:0.2 },
    qte_fail: { type:'sawtooth', freq:[200,150], dur:0.3 },
    tap:      { type:'sine', freq:[600,800], dur:0.05 },
    slash:    { type:'sawtooth', freq:[400,200,100], dur:0.4, noise:true },
    splash:   { type:'noise', dur:0.3 },
    sting:    { type:'square', freq:[200,100], dur:0.5 },
    heart:    { type:'sine', freq:[60,80], dur:0.15 },
    win:      { type:'sine', freq:[523,659,784,1047], dur:0.4 },
    dead:     { type:'sawtooth', freq:[300,200,100], dur:0.6 }
  };
  
  function init() { ctx = new AudioContext(); master = ctx.createGain(); ... }
  function play(name, vol) { ... 合成播放 ... }
  
  return { init, play };
})();
```

### 3.2 音效清单

| 音效 | 触发场景 | 合成方式 |
|------|---------|---------|
| `click` | 按钮点击 | 短促正弦波 800→600Hz |
| `choose` | 选项确认 | 上升三连音 400→600→800Hz |
| `qte_ok` | QTE 成功 | 大三和弦 523→659→784Hz |
| `qte_fail` | QTE 失败 | 低沉锯齿波 200→150Hz |
| `tap` | 点击敲瓜 | 短促正弦波 600→800Hz |
| `slash` | 切瓜 | 锯齿波 + 噪声 400→100Hz |
| `splash` | 血溅 | 噪声爆发 0.3s |
| `sting` | 紧张重音 | 方波 200→100Hz |
| `heart` | 倒计时心跳 | 低频正弦波 60→80Hz |
| `win` | 成功 | 上行四音 523→784→1047Hz |
| `dead` | 失败 | 下行锯齿波 300→100Hz |

---

## Phase 4: 场景互动点设计 (scenes.js 改造)

### 逐幕互动设计

| 幕 | ID | 时长 | 互动类型 | 触发时机 | 具体内容 |
|----|-----|------|---------|---------|---------|
| 01 | ARRIVE | 16s | 无/轻度 | — | 自动播放，建立氛围。可选：点击画面触发尘土粒子效果 |
| 02 | WALK | 3.5s | 无 | — | 过渡幕，自动播放 |
| 03 | ASK | 11.5s | **选择** | tl=6s | "两块钱一斤"后暂停，3 个对话选项 |
| 04 | DOUBT | 21.5s | **选择** | tl=7.7s | "这瓜保熟吗"后暂停，2 个回应选项 |
| 05 | PICK | 12s | **点击** | tl=0s | 画面上 3 个瓜，玩家点击选择 |
| 06 | WEIGH | 13.5s | **QTE** | tl=5.5s | 磁铁掉落时，快速点击 3 次"揭穿" |
| 07 | LOOK | 12.5s | **点击** | tl=6s | 敲瓜环节，点击 3 次听声 |
| 08 | SLASH | 8.5s | **QTE** | tl=1.6s | 蓄力→快速连按 5 次切瓜 |
| 09 | RED | 8s | 无 | — | 高潮展示，根据前面选择显示不同效果 |
| 10 | LEAVE | 19.78s | **选择** | tl=9s | 冷眼对视时，2 个结局选择 |

**总计：6 个互动点（3 选择 + 2 QTE + 1 点击）**

### 互动触发机制

scenes.js 中每个有互动的场景添加 `interact` 属性：

```javascript
// 幕 03 ASK — 对话选择
interact: {
  type: 'choice',
  trigger: 6.0,    // tl=6s 时触发
  timeout: 10,     // 10 秒超时（自动选默认）
  data: {
    title: '郝哥：两块钱一斤。',
    options: [
      { text: '这瓜皮子是金子做的？', score: 1, flag: 'sarcastic' },
      { text: '行，来一个。', score: 0, flag: 'agree' },
      { text: '你嫌贵我还嫌贵呢？', score: 1, flag: 'counter' }
    ]
  }
}

// 幕 08 SLASH — QTE 切瓜
interact: {
  type: 'qte',
  trigger: 1.6,    // tl=1.6s 蓄力开始
  timeLimit: 3,    // 3 秒内完成
  required: 5,     // 需要 5 次点击
  data: {
    prompt: '连按空格/点击 切瓜！',
    successMsg: '劈开了！',
    failMsg: '没劈动…'
  }
}
```

---

## Phase 5: 主循环改造 (main.js)

### 5.1 改造点

**当前 main.js 职责：**
- 音轨驱动时间轴
- 场景切换 + 转场合成
- CRT 后处理
- UI 控制

**改造后 main.js 职责：**
- 音轨驱动时间轴（保留）
- 场景切换 + 转场合成（保留）
- **NDS 后处理**（替换 CRT）
- **调用 game.js 状态机**
- **处理互动触发**
- UI 控制（简化）

### 5.2 关键改造

```javascript
// 主循环改造
function loop() {
  if (st.started && st.playing) {
    st.time = Math.min(track.currentTime, TOTAL - .001);
  }

  if (st.started) {
    // 1. 渲染场景（现有逻辑）
    composite(st.time);

    // 2. 检查互动触发（新增）
    Game.update(sceneLocalTime, currentScene);

    // 3. NDS 后处理（替换 CRT）
    presentNDS();

    // 4. 更新 UI（简化）
    updateBar();
  }
  requestAnimationFrame(loop);
}

// NDS 后处理（替换 present()）
function presentNDS() {
  dctx.drawImage(bufO, 0, 0, DW, DH);  // 像素放大
  // 色阶量化（可选，性能考虑可能跳过）
  // LCD 网格 + 子像素（CSS 实现，不在 canvas 上画）
  // 暗角（保留现有径向渐变）
}
```

### 5.3 互动触发流程

```
scene.js draw() 被调用
    ↓
main.js 检查 currentScene.interact
    ↓
if (tl >= interact.trigger && !interact.fired) {
    interact.fired = true;
    Game.pauseForChoice(interact.data);  // 或 startQTE / startTap
    // 音频暂停，UI 覆盖层显示
}
    ↓
玩家操作 → Game.handleInput()
    ↓
Game.resume() → 音频恢复，UI 隐藏
    ↓
scene.js draw() 继续（根据选择结果调整绘制）
```

---

## Phase 6: 实施顺序

### Step 1: NDS CSS 外壳（纯视觉，不动逻辑）
- 改造 index.html 布局
- 重写 css/style.css（NDS 机身 + LCD 滤镜）
- 验证：打开页面看到 NDS 外壳，动画正常播放

### Step 2: sfx.js 音效引擎
- 创建 js/sfx.js
- 实现 WebAudio 合成音效
- 验证：调用 SFX.play('click') 听到音效

### Step 3: game.js 状态机框架
- 创建 js/game.js
- 实现状态机 + pauseForChoice / resume
- 实现 UI 覆盖层控制（显示/隐藏选项）
- 验证：手动调用 pauseForChoice 显示选项，点击后恢复

### Step 4: scenes.js 加互动触发点
- 给 ASK / DOUBT / PICK / WEIGH / LOOK / SLASH / LEAVE 添加 interact 属性
- 场景 draw() 中根据 choices 结果调整绘制
- 验证：互动点正确触发

### Step 5: main.js 整合
- 引入 game.js 状态机
- 替换 CRT 后处理为 NDS
- 添加互动触发检查
- 验证：完整流程可玩

### Step 6: 调优
- 调整互动时机（跟音频对齐）
- 调整 QTE 难度
- 调整得分系统
- 测试所有分支

---

## 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `index.html` | **重写** | NDS 布局 + 互动 UI 覆盖层 |
| `css/style.css` | **重写** | NDS 机身 + LCD 滤镜 + UI 组件 |
| `js/game.js` | **新增** | 状态机 + 互动管理 |
| `js/sfx.js` | **新增** | Chiptune 音效引擎 |
| `js/main.js` | **改造** | 整合状态机 + NDS 后处理 |
| `js/scenes.js` | **改造** | 加 interact 属性 + 分支绘制 |
| `js/px.js` | **保留** | 微调：加 quantize 函数（可选） |
| `js/art.js` | **保留** | 不变 |
| `js/transitions.js` | **保留** | 不变 |
| `audio.mp3` | **保留** | 不变 |
