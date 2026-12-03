import base from '@flappy/eslint-config/base';

export default [
  ...base,
  {
    // 原生工程由 Capacitor / Gradle 生成，不参与前端 lint
    ignores: ['android/**', 'assets/**'],
  },
];
