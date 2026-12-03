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
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#71c5cf',
    transparent: options.transparent ?? false,
    pixelArt: true,
    roundPixels: true,
    audio: { noAudio: true },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, GameScene],
  });
  game.registry.set('bridge', bridge);
  // 调试钩子（可在 DevTools 控制台中检查场景对象）
  (globalThis as { __flappyGame?: Phaser.Game }).__flappyGame = game;
  return game;
}
