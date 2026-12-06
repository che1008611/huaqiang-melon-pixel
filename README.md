<div align="center">

# 🍉 华强买瓜 · 像素剧场

**把 2003 年石家庄街边的经典一幕，做成一台可以亲手操作的 NDS 风格像素电视机。**

HTML5 Canvas · 零依赖 · 单页即玩

![license](https://img.shields.io/badge/license-MIT-blue.svg)
![platform](https://img.shields.io/badge/platform-web-brightgreen.svg)
![dependencies](https://img.shields.io/badge/dependencies-0-success.svg)

</div>

## 📸 截图

<p align="center">
  <img src="screenshots/01-intro.jpg" width="32%" alt="片头">
  <img src="screenshots/02-arrive.jpg" width="32%" alt="到达瓜摊">
  <img src="screenshots/03-weigh.jpg" width="32%" alt="称重">
</p>

## ✨ 这是什么

一个纯前端的像素互动剧场：把「华强买瓜」这段名场面，用 1280×720 的 Canvas 逐帧重绘成 NDS 掌机风格的像素动画，并套上一层 CRT 扫描线滤镜。全片约 2 分 06 秒，按时间轴切成 10 幕，音频驱动、字幕同步。

整个项目只有一个 `index.html` + 几个原生 JS，不需要构建、不依赖任何框架。

## 🎬 十幕时间轴

| # | 场景 | 时长 | 说明 |
|---|------|------|------|
| 1 | 街头到达 ARRIVE | 16.0s | 2003 · 石家庄 · 街边瓜摊 |
| 2 | 走向瓜摊 WALK | 3.5s | 骑车人下车走向摊子 |
| 3 | 问价 ASK | 11.5s | 「这瓜多少钱一斤啊」 |
| 4 | 挑瓜质疑 DOUBT | 21.5s | 「你这瓜保熟吗」 |
| 5 | 挑瓜 PICK | 12.0s | 上手敲瓜、掂量 |
| 6 | 称重 WEIGH | 13.5s | 上秤、看秤星 |
| 7 | 对视挑刺 LOOK | 12.5s | 眼神交锋 |
| 8 | 劈瓜 SLASH | 8.5s | 一刀劈开 |
| 9 | 红瓤特写 RED | 8.0s | 瓜瓤炸开的特写 |
| 10 | 扬长而去 LEAVE | 19.8s | 骑车离开 |

## 🎮 操作

| 按键 | 功能 |
|------|------|
| `Space` | 播放 / 暂停 |
| `←` `→` | 上一幕 / 下一幕 |
| `R` | 重播 |
| `M` | 静音 |
| `F` | 全屏 |

也可以直接点击底部进度条跳转。

## 🚀 运行

**方式一：直接打开**

双击 `index.html` 即可。

**方式二：起一个静态服务器**（推荐，避免个别浏览器对本地文件的限制）

```bash
npx serve .
# 或
python -m http.server 8080
```

然后访问 `http://localhost:8080/`。

## 📁 目录

```
.
├── index.html      # 页面骨架 + CRT 外壳
├── css/style.css   # 像素电视机 / 控制条样式
├── js/
│   ├── main.js     # 播放器状态机、时间轴、键盘与进度条
│   ├── scenes.js   # 10 幕的绘制逻辑
│   ├── art.js      # 像素素材与绘制工具
│   ├── px.js       # 像素化 / 调色板
│   └── transitions.js # 转场：闪切、像素溶解、故障撕裂
├── audio.mp3       # 原声轨
├── screenshots/    # 预览截图
└── PLAN.md         # 设计与分镜计划
```

## 📝 说明

- 画面全部由代码 + 少量参考图实时绘制，未直接搬运原视频。
- 「华强买瓜」原始影视片段版权归原权利方所有；本仓库为**非商业的致敬 / 学习作品**，音频仅用于还原氛围。如需商用请自行替换素材。

## 📄 License

代码以 [MIT](LICENSE) 协议开源。
