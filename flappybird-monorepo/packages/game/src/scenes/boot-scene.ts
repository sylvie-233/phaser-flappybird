import Phaser from 'phaser';

import bird0Url from '../../assets/bird-0.png';
import bird1Url from '../../assets/bird-1.png';
import bird2Url from '../../assets/bird-2.png';
import cityUrl from '../../assets/city.png';
import cloudsFarUrl from '../../assets/clouds-far.png';
import cloudsNearUrl from '../../assets/clouds-near.png';
import groundUrl from '../../assets/ground.png';
import pipeBodyUrl from '../../assets/pipe-body.png';
import pipeCapUrl from '../../assets/pipe-cap.png';
import skyUrl from '../../assets/sky.png';

/**
 * 启动场景：加载静态素材后切入游戏场景。
 * PNG 素材存放在 packages/game/assets/，由 Vite 处理为带哈希的资源 URL，
 * 可用任意像素画工具重新生成/替换（见 scripts/generate-assets.py）。
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.load.image('bird-0', bird0Url);
    this.load.image('bird-1', bird1Url);
    this.load.image('bird-2', bird2Url);
    this.load.image('pipe-body', pipeBodyUrl);
    this.load.image('pipe-cap', pipeCapUrl);
    this.load.image('ground', groundUrl);
    this.load.image('sky', skyUrl);
    this.load.image('clouds-far', cloudsFarUrl);
    this.load.image('clouds-near', cloudsNearUrl);
    this.load.image('city', cityUrl);
  }

  create(): void {
    this.scene.start('game');
  }
}
