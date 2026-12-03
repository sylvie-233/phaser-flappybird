import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor 8 Android 封装配置。
 *
 * - `webDir` 复用 `apps/web` 的 Vite 构建产物，移动端不重复维护第三份应用外壳；
 *   构建流程：`pnpm mobile:sync`（先构建 Web，再 `cap sync android`）。
 * - `appId` 决定 Android applicationId（包名），`appName` 为应用显示名。
 */
const config: CapacitorConfig = {
  appId: 'cc.sylvie.flappybird',
  appName: '像素小鸟',
  webDir: '../web/dist',
  android: {
    // 与游戏页背景一致，避免启动瞬间白屏
    backgroundColor: '#0e1f2a',
  },
};

export default config;
