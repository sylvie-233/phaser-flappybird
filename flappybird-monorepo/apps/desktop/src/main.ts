import path from 'node:path';

import { app, BrowserWindow, Menu, shell } from 'electron';

const APP_TITLE = '像素小鸟 · Flappy Bird';

let mainWindow: BrowserWindow | null = null;

function buildWindow(): BrowserWindow {
  // 开发态从项目 assets 读取；打包后由 forge extraResource 复制到 resources/
  const icon = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '../../assets/icon.png');

  const window = new BrowserWindow({
    width: 480,
    height: 800,
    minWidth: 360,
    minHeight: 640,
    useContentSize: true,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0e1f2a',
    title: APP_TITLE,
    icon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });

  // 窗口准备完毕后再显示，避免启动阶段白屏闪烁
  window.once('ready-to-show', () => {
    window.show();
  });

  // 游戏不需要任何新窗口 / 外链跳转
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (!app.isPackaged) {
    window.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === 'F12') {
        event.preventDefault();
        window.webContents.toggleDevTools();
      }
    });
  }

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  return window;
}

// 单实例锁：避免重复启动产生多个游戏窗口；
// 第二次启动时聚焦已有窗口（Windows / macOS 通用）。
const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) {
      return;
    }
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.focus();
  });

  app
    .whenReady()
    .then(() => {
      Menu.setApplicationMenu(null);
      app.setAppUserModelId('com.flappybird.desktop');
      mainWindow = buildWindow();
      mainWindow.on('closed', () => {
        mainWindow = null;
      });
    })
    .catch((error: unknown) => {
      console.error('[desktop] 启动失败', error);
      app.quit();
    });

  // Windows / Linux 关闭全部窗口即退出；macOS 保留进程，点击 Dock 图标时重建窗口
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = buildWindow();
    }
  });
}
