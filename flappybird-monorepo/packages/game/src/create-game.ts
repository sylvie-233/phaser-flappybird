import Phaser from 'phaser';

import { GAME_HEIGHT, GAME_WIDTH } from '@flappy/core';

import type { GameBridge } from './bridge';
import { BootScene } from './scenes/boot-scene';
import { GameScene } from './scenes/game-scene';

export interface FlappyGameOptions {
  /** 是否使用透明画布（默认 false，使用内置天空背景） */
  transparent?: boolean;
}

/**
 * 在指定容器内创建 Phaser 游戏实例。
 * 调用方（React 应用）负责生命周期：组件卸载时执行 game.destroy(true)。
 */
export function createFlappyGame(
  parent: HTMLElement,
  bridge: GameBridge,
  options: FlappyGameOptions = {},
): Phaser.Game {
  const game = new Phaser.Game({
    // Phaser 4 为 WebGL 渲染；画布内部分辨率固定为设计尺寸
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#71c5cf',
    transparent: options.transparent ?? false,
    // 关闭抗锯齿 + 最近邻采样，保证像素素材放大后依然锐利
    pixelArt: true,
    roundPixels: true,
    // 音效由 SoundManager（WebAudio）实时合成，关闭 Phaser 内置音频系统
    audio: { noAudio: true },
    // FIT：画布按 288×512 比例整体缩放并居中，与 DOM 覆盖层（CSS aspect-ratio）对齐
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, GameScene],
  });
  // 场景通过 registry 拿到同一个 GameBridge 实例（与 React 共享）
  game.registry.set('bridge', bridge);
  // 调试钩子（自动化测试 / DevTools 使用，无副作用）
  (globalThis as { __flappyGame?: Phaser.Game }).__flappyGame = game;
  return game;
}
