# @flappy/mobile · Android 端（Capacitor）

用 Capacitor 9 把 `@flappy/web` 的构建产物封装为 Android 应用。**不要在移动端重复实现界面**，游戏与 UI 全部复用 `packages/*` 与 `apps/web`。

## 前置要求

- Node.js ≥ 24（Capacitor 9 CLI 要求；仓库其余部分 ≥ 20.11）、pnpm ≥ 10
- **JDK 17+（建议 21）**（AGP 9 / Gradle 9 要求；Android Studio 自带的 JBR 即可）
- **Android Studio**（含 Android SDK 与模拟器或真机 USB 调试）
- 设备 / 模拟器需 Android 8.0+（模板 minSdk 26，compileSdk / targetSdk 37）

## 常用命令

仓库根目录：

```bash
pnpm mobile:sync        # 构建 Web 产物并 cap sync 到 android/（改了游戏代码后执行）
pnpm mobile:android     # 同步后打开 Android Studio（首次在这里完成 Gradle Sync 并运行）
pnpm mobile:apk:debug   # 同步后直接出 debug APK
```

本目录：

```bash
pnpm sync        # cap sync android
pnpm open        # cap open android
pnpm run:android # cap run android（构建并安装到已连接设备）
pnpm apk:debug   # 直接调用 Gradle Wrapper（跨平台脚本见 scripts/gradle.mjs）
```

APK 输出：`android/app/build/outputs/apk/debug/app-debug.apk`

## 结构说明

- `capacitor.config.ts`：appId `cc.sylvie.flappybird`，`webDir` 指向 `../web/dist`。
- `android/`：`npx cap add android` 生成的原生工程（已入库存档；修改请遵循 Android 常规）。
- `assets/`：打包图标与闪屏源图（1024 图标 / 2732 闪屏），由 `scripts/generate-mobile-assets.py` 生成。
  重新生成后执行 `pnpm icons`（`capacitor-assets generate --android`）刷新 Android 各密度资源。

## 注意

- 构建加速（国内网络）：`android/gradle/wrapper/gradle-wrapper.properties` 的 Gradle 分发包使用
  **腾讯云镜像**（mirrors.cloud.tencent.com）；根 `android/build.gradle` 的 Maven 仓库优先使用
  **阿里云镜像**（google / public / gradle-plugin），官方源兜底。海外网络可自行改回官方源。
- 移动端适配在 `@flappy/ui` 的样式层完成（`viewport-fit=cover`、安全区、`touch-action`、竖屏 9:16 布局），
  触控输入由 Phaser 的 pointerdown 统一处理，无需额外代码。
- 每次改动 Web 代码后都要 `pnpm mobile:sync`，否则 APK 里仍是旧资源。
