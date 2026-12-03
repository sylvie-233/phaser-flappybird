import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // 工作区共享包声明了 React / Phaser，强制解析到同一份实例，
    // 避免打包后出现双 React（Invalid hook call）或双 Phaser。
    dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'phaser'],
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
