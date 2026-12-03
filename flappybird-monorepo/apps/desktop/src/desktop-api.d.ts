/** 预加载脚本暴露的桌面信息 */
export interface FlappyDesktopApi {
  readonly platform: string;
  readonly versions: {
    readonly electron: string;
    readonly chrome: string;
    readonly node: string;
  };
}

declare global {
  interface Window {
    readonly flappyDesktop?: FlappyDesktopApi;
  }
}

export {};
