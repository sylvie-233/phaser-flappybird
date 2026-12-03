# 像素小鸟 · Flappy Bird Monorepo

基于 **React + Phaser 4 + Electron** 的 Flappy Bird。游戏世界由 Phaser 渲染，UI 由 React 渲染，核心玩法逻辑下沉到无渲染依赖的独立包中；一套代码同时构建 **Web** 与 **Desktop** 两端。

> 美术素材由脚本程序化生成为 **PNG 图片文件**并直接入库（`packages/game/assets/`），
> Phaser 按普通图片加载，可用任意像素画工具替换或复用；音效由 WebAudio 实时合成。

| 开始页 | 游玩 | 结算 |
| --- | --- | --- |
|![开始页](docs/screenshots/start.png)|![游玩](docs/screenshots/gameplay.png)|![结算](docs/screenshots/gameover.png)|

## 特性

- **双端同源**：Web（Vite 静态站点）与 Desktop（Electron Forge + NSIS 安装包）共享全部游戏与 UI 代码
- **分层架构**：`@flappy/core`（确定性模拟内核，可单元测试）/ `@flappy/game`（Phaser 表现层）/ `@flappy/ui`（React 覆盖层）
- **状态桥**：UI 与 Phaser 通过 `GameBridge` 双向通信（命令下行、状态上行），互不直接依赖
- **PNG 素材**：小鸟三帧 / 管道 / 地面 / 云 / 城市 / 天空，脚本生成、文件入库、方便替换
- **合成音效**：拍翅、得分、撞击、坠落、开局嗖声，支持静音（M 键 / 按钮）
- **最高分持久化**：localStorage 存储，结算面板显示奖牌评级（铜 10 / 银 20 / 金 30 / 白金 40）
- **暂停**：P 键或角落按钮暂停/继续，暂停时冻结世界与动画
- **确定性可测**：mulberry32 种子随机，同种子生成相同管道序列，core 包附 vitest 单测

## 技术栈

| 层 | 技术 |
| --- | --- |
| 包管理 / 编排 | pnpm workspaces · Turborepo |
| 语言 | TypeScript（strict，`noUncheckedIndexedAccess`） |
| 游戏世界 | Phaser 4（`Scale.FIT` 288×512 逻辑分辨率，`pixelArt`） |
| UI | React 19 · `useSyncExternalStore` · 手写像素风 CSS |
| Web 构建 | Vite 8 + `@vitejs/plugin-react` |
| 桌面端 | Electron 45 + Electron Forge 8（Vite 插件） · NSIS 简体中文安装向导 |
| 库构建 | tsup（types / core 产出 ESM + d.ts；game / ui 为源码直出包） |
| 测试 | Vitest |
| 素材 / 图标 | Python + Pillow 脚本生成（`scripts/`） |
| 规范 | ESLint 9 平面配置 · Prettier |

## 目录结构

```
flappybird-monorepo/
├── apps/
│   ├── web/                      # Web 端（Vite + React 入口）
│   │   └── src/App.tsx           # 组合 Phaser 画布 + React 覆盖层
│   └── desktop/                  # 桌面端（Electron Forge）
│       ├── forge.config.ts       # 打包配置（NSIS maker、图标资源）
│       ├── src/main.ts           # 主进程：窗口、生命周期
│       ├── src/preload.ts        # 预加载：只读桌面信息
│       ├── src/renderer.tsx      # 渲染进程入口
│       └── assets/icon.*         # 程序化生成的 png/ico 图标
├── packages/
│   ├── core/                     # 游戏核心逻辑（无 DOM / 无 Phaser 依赖）
│   │   ├── src/engine.ts         # FlappyEngine：物理、管道、碰撞、计分
│   │   ├── src/constants.ts      # 全部可调参数（重力、速度、尺寸……）
│   │   ├── src/medals.ts         # 奖牌评级
│   │   ├── src/random.ts         # mulberry32 种子随机
│   │   └── test/engine.test.ts   # 单测（含机器人自动通关测试）
│   ├── game/                     # Phaser 表现层
│   │   ├── assets/               # PNG 素材（小鸟三帧、管道、地面、云、天空、城市）
│   │   ├── src/scenes/           # BootScene（加载素材）/ GameScene
│   │   ├── src/audio.ts          # WebAudio 合成音效
│   │   └── src/bridge.ts         # GameBridge：React ↔ Phaser 状态桥
│   ├── ui/                       # React 覆盖层
│   │   ├── src/game-overlay.tsx  # HUD / 角落按钮 / 面板调度
│   │   ├── src/panels.tsx        # 开始 / 暂停 / 结算面板
│   │   └── src/styles.css        # 像素风样式（双端共用）
│   ├── types/                    # 共享类型（状态、命令、Controller 契约）
│   ├── tsconfig/                 # 共享 TS 配置
│   └── eslint-config/            # 共享 ESLint 平面配置
├── scripts/
│   ├── generate-assets.py        # 生成 packages/game/assets/*.png
│   └── generate-icons.py         # 生成桌面端 png/ico 图标
├── docs/screenshots/             # 界面截图
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

## 架构与数据流

```
┌──────────────────────┐         ┌───────────────────────────┐
│  React UI (@flappy/ui)│         │ Phaser 场景 (@flappy/game) │
│  HUD / 开始 / 结算     │         │ 精灵同步 / 动画 / 音效      │
└─────────┬────────────┘         └─────────────┬─────────────┘
          │ controller.start()/flap()/…        │
          ▼                                    │ 每帧 engine.update(dt)
     ┌───────────────────────────┐             ▼
     │ GameBridge (@flappy/game) │   ┌─────────────────────────┐
     │ 命令下行 → onCommand       │──▶│ FlappyEngine (@flappy/  │
     │ 状态上行 ← setScore/finish│◀──│ core)：确定性模拟内核    │
     └───────────────────────────┘   └─────────────────────────┘
          │ 不可变快照 + 订阅
          ▼
   useSyncExternalStore → React 重渲染
```

- **命令**（UI → 游戏）：`start` / `flap` / `pause` / `resume` / `restart` / `back-to-idle` / `set-muted`
- **状态**（游戏 → UI）：`phase` / `score` / `best` / `isNewBest` / `muted`
- `GameBridge` 同时负责最高分与静音的 localStorage 持久化
- 键盘快捷键由 Phaser 场景统一接管，转换为同一套 bridge 命令，保证两端行为一致
- 开始页除按钮外整层点击穿透到画布，实现「点击任意处开始」

## 快速开始

要求：Node.js ≥ 20.11，pnpm ≥ 10。仓库自带 `.npmrc` 国内镜像配置（npm 源 + Electron 二进制镜像），首次 `pnpm install` 会自动生效。

```bash
pnpm install        # 安装全部工作区依赖（会自动下载 Electron 二进制）
pnpm dev            # Web 开发服务器 → http://localhost:5173
pnpm dev:desktop    # 构建共享包并启动 Electron（Forge + Vite HMR）
```

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | Web 开发（Vite，端口 5173） |
| `pnpm dev:desktop` | 桌面端开发（Forge start） |
| `pnpm build` | 构建所有包 + Web 产物 + 桌面 package 目录 |
| `pnpm build:web` | 仅构建 Web 静态站点（`apps/web/dist`） |
| `pnpm build:desktop` | 仅构建桌面 package 目录 |
| `pnpm make` | 构建 NSIS 安装包（`apps/desktop/out/make/nsis/`，需在 Windows 上执行） |
| `pnpm test` | 运行 core 单元测试（Vitest） |
| `pnpm typecheck` | 全仓 TypeScript 检查 |
| `pnpm lint` | 全仓 ESLint |
| `pnpm clean` | 清理产物 |

## 桌面打包

```bash
pnpm build:desktop   # → apps/desktop/out/像素小鸟-win32-x64/（免安装目录 + exe）
pnpm make            # → apps/desktop/out/make/nsis/FlappyBird-Setup-1.0.0.exe（安装向导）
```

安装包使用 NSIS 简体中文向导：可选择安装目录、创建桌面/开始菜单快捷方式。
（NSIS maker 仅支持在 Windows 上出包，macOS/Linux 可自行追加 zip maker。）

## 操作说明

| 输入 | 行为 |
| --- | --- |
| 空格 / ↑ / 鼠标点击画布 | 拍翅（开始页点击任意处直接开局） |
| P | 暂停 / 继续（暂停时点击画布也可继续） |
| M | 静音开关 |
| R | 结算界面快速重开 |
| Enter | 开始 / 重开 |

## 素材与可调参数

- 物理与关卡手感：`packages/core/src/constants.ts`（重力、拍翅速度、管道间距/缺口、速度、判定盒容错）
- 奖牌阈值：`packages/core/src/medals.ts`
- **游戏素材**：`packages/game/assets/*.png`，可用任意像素画工具直接改图；
  也可运行 `python3 scripts/generate-assets.py` 按脚本重新生成（小鸟像素矩阵、管道色带、地面、云、城市都在脚本中定义）
- 应用图标：`python3 scripts/generate-icons.py` 重新生成 `apps/desktop/assets/`
- 音效：`packages/game/src/audio.ts`（WebAudio 合成参数）
- 存储键：`packages/game/src/bridge.ts`（`flappy.best-score` / `flappy.muted`）

## FAQ

**Electron 二进制下载慢 / 失败？** 项目 `.npmrc` 已配置 `electron_mirror=https://npmmirror.com/mirrors/electron/`；
如需官方源可删除该行或替换为其它镜像后重新 `pnpm install`。

**pnpm 提示忽略构建脚本？** `pnpm-workspace.yaml` 的 `onlyBuiltDependencies` 已放行 `electron` 与 `esbuild`；若仍有提示，执行 `pnpm approve-builds` 勾选即可。

**为什么 game / ui 包不经 tsup 构建？** 它们包含 PNG 资源导入（`*.png` → 资源 URL），由消费方 Vite 统一打包更简单、HMR 也更快；`types` / `core` 是纯逻辑包，仍用 tsup 产出 ESM + d.ts。

**为什么不用 Phaser 自带的文本/音效系统？** UI 文案全部交给 React（样式与交互更可控），音效使用 WebAudio 现场合成（零资源、可静音），Phaser 只负责游戏世界。

**调试钩子**：页面加载后可通过 `window.__flappyGame` / `window.__flappyScene` 在 DevTools 中检查 Phaser 实例与场景状态（自动化测试也依赖它们）。
