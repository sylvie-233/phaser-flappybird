# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 仓库结构

- Git 根目录是 `phaser-flappybird/`，实际代码都在 `flappybird-monorepo/`（pnpm workspace + Turborepo）。
- `flappybird-monorepo/apps/`：
  - `web`：Vite 8 + React 19 Web 端；
  - `desktop`：Electron Forge 8 桌面端（Vite 插件 + NSIS 简体中文安装向导）。
- `flappybird-monorepo/packages/`：
  - `core`：确定性游戏模拟内核（物理 / 管道 / 碰撞 / 计分），无 DOM、无 Phaser 依赖，附 vitest 单测；
  - `game`：Phaser 4 表现层（场景、PNG 素材加载、WebAudio 合成音效、GameBridge 状态桥）；
  - `ui`：React 覆盖层（HUD、开始/暂停/结算面板、像素风样式）；
  - `types`：共享类型与 `GameController` 契约；
  - `tsconfig` / `eslint-config`：共享 TS 与 ESLint 平面配置。
- `packages/game/assets/`：游戏素材 PNG（小鸟三帧、管道、地面、云、天空、城市），由脚本生成、文件入库，可用任意像素画工具直接修改。
- `apps/desktop/assets/`：应用图标（`icon.png` / `icon.ico` / `icon-256.png`）。
- `scripts/`：`generate-assets.py`（生成游戏素材）、`generate-icons.py`（生成应用图标）。
- `docs/`（仓库根）：界面截图（`docs/screenshots/`，README 引用）与爱发电赞助二维码。
- 根目录 `manage.ps1`：PowerShell 7 本地运维脚本，封装 install / dev / build / make / test / 素材生成等操作（`pwsh ./manage.ps1 status` 查看环境状态）。

## 常用命令

根目录 `manage.ps1` 封装了下列常用操作（推荐入口）：

```powershell
pwsh ./manage.ps1 status         # 环境 / 依赖 / 产物状态
pwsh ./manage.ps1 install|dev|dev:desktop
pwsh ./manage.ps1 build|build:web|build:desktop|make|preview
pwsh ./manage.ps1 test|typecheck|lint|clean|assets|icons
```

也可以直接在 `flappybird-monorepo/` 下执行：

```bash
pnpm install                    # .npmrc 已配置国内镜像（npm 源 + electron_mirror）
pnpm dev                        # Web 开发（Vite，端口 5173）
pnpm dev:desktop                # 先构建 packages，再 electron-forge start
pnpm build                      # turbo 构建全部包 + Web 产物 + 桌面 package 目录
pnpm build:web                  # 仅 Web 静态站点（apps/web/dist）
pnpm build:desktop              # 仅桌面 package（apps/desktop/out/）
pnpm make                       # NSIS 安装包（仅 Windows 可出包）→ apps/desktop/out/make/nsis/
pnpm test                       # core / game 的 vitest 用例
pnpm typecheck                  # 全仓 tsc --noEmit
pnpm lint                       # 全仓 ESLint（--max-warnings 0）
pnpm clean                      # 清理产物
```

单包操作（turbo 会自动处理依赖构建）：

```bash
pnpm --filter @flappy/core test
pnpm --filter @flappy/core build        # types/core 读取 dist，改源码后必须重建
pnpm --filter @flappy/web dev
pnpm --filter @flappy/desktop start
```

素材与图标重新生成（仓库根目录）：

```bash
python3 scripts/generate-assets.py      # 写入 packages/game/assets/*.png
python3 scripts/generate-icons.py       # 写入 apps/desktop/assets/icon*
```

## 架构与数据流

**分层**：`FlappyEngine`（@flappy/core）是唯一权威模拟，`GameScene` 每帧 `engine.update(dt)` 后同步精灵表现；React UI 只依赖 @flappy/types 的 `GameController` 接口，经 `GameBridge`（@flappy/game）与场景通信，不直接接触 Phaser。

- 命令（UI → 游戏）：`start` / `flap` / `pause` / `resume` / `restart` / `back-to-idle` / `set-muted`；
- 状态（游戏 → UI）：不可变快照 `phase` / `score` / `best` / `isNewBest` / `muted`，经 `useSyncExternalStore` 触发重渲染；
- `GameBridge` 负责 localStorage 持久化：`flappy.best-score`、`flappy.muted`；
- 键盘（空格 / ↑ / P / M / R / Enter）在 `GameScene` 统一处理并转换成 bridge 命令；窗口失焦 / 页面切后台会自动暂停（死亡坠落阶段不打断）；开始页除按钮外整层 `pointer-events: none` 穿透到画布，实现「点击任意处开始」；指针只响应左键 / 触摸。

**坐标与尺寸**：设计分辨率 288×512，`Scale.FIT` 整体缩放；所有逻辑坐标使用设计像素，参数集中在 `packages/core/src/constants.ts`（重力、拍翅速度、管道缺口/速度/间距、判定盒容错等）。地面高 96，可飞行区 416。

**素材**：PNG 存放在 `packages/game/assets/`，`BootScene` 通过 `import xxx from '../../assets/x.png'`（Vite 资源 URL）拿到地址后 `this.load.image(key, url)` 注册；新增或替换素材需同时更新 `boot-scene.ts` 与 `generate-assets.py` 中的绘制逻辑。小鸟是 17×12 像素矩阵按 2 倍绘制（34×24）；管道管身 52 宽、管帽 58×26；地面 24×96 平铺；城市 288×84；天空 288×512；云 288×48。

**音效**：`packages/game/src/audio.ts` 用 WebAudio 现场合成（拍翅/得分/撞击/坠落/嗖声），无音频文件；静音状态从 bridge 快照读取。

**Phaser 4 与 Phaser 3 的差异**（不要凭 3.x 经验改代码）：
- `setTintFill()` 已弃用为空方法，填充式染色用 `setTint(color).setTintMode(Phaser.TintModes.FILL)`；
- `Scene` 类型只声明了 `update`，子类需要 `override`；`create` / `preload` 无基类声明，不要加 `override`；
- 渲染器为 WebGL；`pixelArt: true` 保持像素清晰。

**桌面端打包**：Forge 的 Vite 插件默认只把 `.vite` 打进 asar，因此窗口图标经 `packagerConfig.extraResource` 复制到 `resources/icon.png`，打包态用 `process.resourcesPath` 读取；`preload.cjs` / `main.cjs` 的输出名与 `package.json` 的 `main` 字段保持对应。NSIS maker 只接受在 Windows 上出包。

**调试钩子**：页面加载后 `window.__flappyGame`（Phaser.Game）与 `window.__flappyScene`（GameScene）可用；自动化验证依赖它们驱动页面内机器人拍翅。

## 代码约定

- 全仓 ESM；`packages/tsconfig/base.json` 开启 `strict`、`noUncheckedIndexedAccess`、`noImplicitOverride`、`noUnusedLocals/Parameters`、`verbatimModuleSyntax`；类型导入用 `import type`。
- `types` / `core` 用 tsup 构建到 `dist/`，apps 读取 dist；`game` / `ui` 是源码直出包（无 build 脚本，exports 指向 `src/index.ts`），由各端 Vite 直接编译，以便 `*.png` 资源导入与 HMR 生效。
- ESLint flat config：基础包用 `@flappy/eslint-config/base`，React 端用 `@flappy/eslint-config/react`；每个包 `eslint . --max-warnings 0`，另有 Prettier。
- 注释、UI 文案、提交信息都用中文；类型 / 接口 / 标识符用英文。
- UI 层禁止直接 import Phaser：需要新增交互时，扩展 `@flappy/types` 的命令与 `GameController` 接口，在 `GameBridge` 与 `GameScene` 两侧实现。
- 本项目不做移动端触控适配（明确不需要）；桌面窗口默认 480×800。

## 测试与验证

- `@flappy/core` 有 vitest 单测（15 项）：重力/拍翅/落地死亡、管道碰撞与 dying 流程、计分、同种子确定性、缺口范围、机器人自动通关、掉帧子步长防击穿等。改动物理参数后跑 `pnpm --filter @flappy/core test`。
- `@flappy/game` 的 `GameBridge` 有 vitest 单测（12 项）：状态迁移守卫、命令下发、最高分 / 静音持久化、存储异常兜底、快照不可变与订阅去重。改动 bridge 后跑 `pnpm --filter @flappy/game test`。
- 渲染层没有 UI 单测；建议用 Playwright 对真实构建产物做冒烟验证（启动、自动拍翅得分、结算、最高分持久化、失焦自动暂停），页面内可借助 `__flappyScene` 驱动机器人。
