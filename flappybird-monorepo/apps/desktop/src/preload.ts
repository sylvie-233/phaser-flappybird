import { contextBridge } from 'electron';

/** 暴露给渲染进程的只读桌面信息（不开放任何敏感能力） */
contextBridge.exposeInMainWorld('flappyDesktop', {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
});
