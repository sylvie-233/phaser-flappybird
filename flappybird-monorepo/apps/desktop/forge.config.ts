import path from 'node:path';

import type { ForgeConfig } from '@electron-forge/shared-types';
import { VitePlugin } from '@electron-forge/plugin-vite';
import MakerNsis from 'electron-forge-maker-nsis';

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    executableName: 'FlappyBird',
    icon: path.resolve(__dirname, 'assets/icon'),
    // @electron/packager 打包时会单独下载/缓存一份 Electron 运行时（与 pnpm 安装的 electron 不同，
    // 缓存位于 %LOCALAPPDATA%\electron\Cache）。这里固定国内镜像，避免首次打包卡在下载阶段；
    // 缓存建立后后续打包会明显变快。
    download: {
      mirrorOptions: {
        mirror: 'https://npmmirror.com/mirrors/electron/',
      },
    },
    // Forge 的 Vite 插件默认只把 .vite 目录打进 asar，
    // 窗口图标通过 extraResource 复制到 resources/ 下供主进程使用。
    extraResource: [path.resolve(__dirname, 'assets/icon.png')],
    win32metadata: {
      CompanyName: 'FlappyBird',
      FileDescription: '像素小鸟 · Flappy Bird',
      ProductName: '像素小鸟',
    },
  },
  rebuildConfig: {},
  makers: [
    new MakerNsis({
      // 关闭一键安装，显示安装向导；允许用户选择安装目录。
      oneClick: false,
      allowToChangeInstallationDirectory: true,
      perMachine: false,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: '像素小鸟',
      uninstallDisplayName: '像素小鸟',
      artifactName: 'FlappyBird-Setup-${version}.${ext}',
      installerIcon: path.resolve(__dirname, 'assets/icon.ico'),
      uninstallerIcon: path.resolve(__dirname, 'assets/icon.ico'),
      // 简体中文安装向导（NSIS language id 2052）
      language: '2052',
    }),
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: 'src/main.ts',
          config: 'vite.main.config.ts',
          target: 'main',
        },
        {
          entry: 'src/preload.ts',
          config: 'vite.preload.config.ts',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.ts',
        },
      ],
    }),
  ],
};

export default config;
