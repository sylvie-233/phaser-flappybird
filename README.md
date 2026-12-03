# 像素小鸟 · Flappy Bird（React + Phaser + Electron）

本仓库的工程代码位于 [`flappybird-monorepo/`](./flappybird-monorepo/README.md)。

- 游戏世界：Phaser 4（脚本生成的 PNG 像素素材，直接加载图片）
- 游戏 UI：React 19 覆盖层
- 双端：Web（Vite）+ Desktop（Electron Forge，NSIS 安装包）
- Monorepo：pnpm workspaces + Turborepo，核心玩法逻辑独立在 `packages/core`

快速开始（详细架构、命令与打包说明见 [flappybird-monorepo/README.md](./flappybird-monorepo/README.md)）：

```bash
cd flappybird-monorepo
pnpm install        # 已配置国内镜像（.npmrc）
pnpm dev            # Web 端 → http://localhost:5173
pnpm dev:desktop    # 桌面端
```
