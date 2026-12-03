# 像素小鸟 · Flappy Bird

> React + Phaser 4 + Electron 的 Flappy Bird。游戏世界由 Phaser 渲染、UI 由 React 渲染，核心玩法逻辑独立为无渲染依赖的包；一套代码同时构建 Web、桌面与 Android 三端。

![游玩界面](docs/screenshots/gameplay.png)

## 功能特性

- **三端同源**：Web（Vite 静态站点）、Desktop（Electron + NSIS 安装包）与 Android（Capacitor 9）共享全部游戏、UI 与共享包代码。
- **移动端**：竖屏触控与安全区适配，`apps/mobile` 提供 Capacitor 8 Android 工程（复用 Web 构建产物），可直接打包 APK。
- **分层架构**：`@flappy/core` 确定性模拟内核、`@flappy/game` Phaser 表现层、`@flappy/ui` React 覆盖层，经 `GameBridge` 双向通信，互不直接依赖。
- **像素素材**：小鸟三帧 / 管道 / 地面 / 云 / 城市 / 天空为入库 PNG，可用任意像素工具替换，也可运行脚本重新生成。
- **合成音效**：拍翅、得分、撞击、坠落、开局嗖声由 WebAudio 实时合成，零音频文件，支持静音（M）。
- **最高分与奖牌**：最高分 localStorage 持久化，结算按 10 / 20 / 30 / 40 分给出铜 / 银 / 金 / 白金奖牌。
- **暂停与快捷键**：P 暂停 / 继续，窗口失焦自动暂停；空格或点击拍翅，开始页点击任意处直接开局。
- **稳定性细节**：右键不触发拍翅、按钮点击后自动让出键盘焦点、音效在场景销毁时释放、分数变化对读屏可播报。
- **确定性可测**：mulberry32 种子随机，同种子生成相同管道序列；core 包附 15 项 vitest 单测（含机器人自动通关）。

## 页面预览

| 开始页 | 结算（新纪录） |
| --- | --- |
| ![开始页](docs/screenshots/start.png) | ![结算](docs/screenshots/gameover.png) |

### 移动端（竖屏触控适配）

| 开始页 | 游玩 |
| --- | --- |
| ![移动端开始页](docs/screenshots/mobile-start.png) | ![移动端游玩](docs/screenshots/mobile-play.png) |

## 技术栈

- **游戏世界**：Phaser 4（`Scale.FIT` 288×512 逻辑分辨率，`pixelArt`）
- **UI**：React 19、`useSyncExternalStore`、手写像素风 CSS
- **桌面端**：Electron 45、Electron Forge 8（Vite 插件）、NSIS 简体中文安装向导
- **移动端**：Capacitor 9（Android），复用 Web 构建产物，打包图标与闪屏程序化生成
- **Web**：Vite 8
- **共享包**：`@flappy/types`、`@flappy/core`（tsup → dist）、`@flappy/game` / `@flappy/ui`（源码直出）
- **工程**：pnpm workspace + Turborepo、TypeScript strict、Vitest、ESLint 9、Prettier

## 快速开始

```bash
cd flappybird-monorepo
pnpm install        # .npmrc 已配置国内镜像（npm 源 + Electron 二进制）
pnpm dev            # Web 开发 → http://localhost:5173
pnpm dev:desktop    # 桌面端开发
pnpm mobile:sync    # 构建并同步 Android 工程（需 Node ≥ 24）
pnpm mobile:android # 同步后打开 Android Studio
```

移动端出包需要 **Node ≥ 24**、**JDK 17+（建议 21）** 与 **Android Studio / Android SDK**（minSdk 26，需 Android 8.0+，雷电 9 即可）；仿真器可直接 `adb install` debug APK 测试。

常用命令：

| 命令 | 说明 |
| --- | --- |
| `pnpm build:web` | 构建 Web 静态站点（`apps/web/dist`） |
| `pnpm build:desktop` | 构建桌面 package（`apps/desktop/out/`） |
| `pnpm make` | NSIS 安装包（仅 Windows）→ `apps/desktop/out/make/nsis/` |
| `pnpm mobile:apk:debug` | 构建 debug APK（`apps/mobile/android/app/build/outputs/apk/debug/`） |
| `pnpm test` / `pnpm typecheck` / `pnpm lint` | 单测 / 类型检查 / ESLint |

也可以使用根目录运维脚本：`pwsh ./manage.ps1 dev`（支持 `install / build / make / preview / assets / icons` 等子命令，`pwsh ./manage.ps1 status` 查看环境状态）。

操作：空格 / ↑ / 点击画布拍翅，`P` 暂停，`M` 静音，`R` 结算界面快速重开，`Enter` 开始 / 重开。

## 目录结构

```text
phaser-flappybird/
├── flappybird-monorepo/
│   ├── apps/
│   │   ├── web/              # Vite + React Web 端
│   │   ├── desktop/          # Electron Forge 桌面端（NSIS 打包、应用图标）
│   │   └── mobile/           # Capacitor 8 Android 工程（复用 web 构建产物）
│   ├── packages/
│   │   ├── core/             # 确定性游戏内核（物理 / 管道 / 碰撞 / 计分）+ 单测
│   │   ├── game/             # Phaser 表现层：场景、PNG 素材、合成音效、GameBridge
│   │   ├── ui/               # React 覆盖层：HUD、开始 / 暂停 / 结算面板
│   │   └── types/ tsconfig/ eslint-config
│   └── scripts/              # 素材 / 图标生成脚本
├── docs/                     # 界面截图与赞助二维码
├── CLAUDE.md                 # 开发指引（架构、约定与注意事项）
├── manage.ps1                # 本地运维脚本（开发 / 构建 / 打包 / 素材生成）
└── README.md
```

更多开发细节（数据流、Phaser 4 注意事项、代码约定）见 [CLAUDE.md](CLAUDE.md)。

## 赞助支持

如果这个项目对你有帮助，欢迎通过爱发电支持作者。可使用支付宝或微信扫码赞助：

<p align="center">
  <a href="https://ifdian.net/a/sylvie233">
    <img src="docs/afdian-Sylvie.jpg" alt="爱发电赞助二维码（支付宝 / 微信扫码）" width="240">
  </a>
</p>

爱发电主页：<https://ifdian.net/a/sylvie233>

## License

[MIT](LICENSE)
