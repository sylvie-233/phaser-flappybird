import Phaser from 'phaser';

import {
  FlappyEngine,
  GAME_WIDTH,
  GROUND_HEIGHT,
  PIPE_CAP_HEIGHT,
  PIPE_CAP_OVERHANG,
  PIPE_GAP,
  PIPE_SPEED,
  PIPE_WIDTH,
  PLAYFIELD_HEIGHT,
} from '@flappy/core';
import type { EngineEvent } from '@flappy/core';
import type { GameCommand, GamePhase } from '@flappy/types';

import { SoundManager } from '../audio';
import type { GameBridge } from '../bridge';

const BIRD_FLY_ANIM = 'bird-fly';
const BIRD_IDLE_ANIM = 'bird-idle';

/** 城市剪影纹理高度（贴在可飞行区底部） */
const CITY_HEIGHT = 84;

/** 扇翅循环：中 → 下 → 中 → 上 */
const BIRD_FRAME_CYCLE = ['bird-1', 'bird-2', 'bird-1', 'bird-0'] as const;

interface PipeView {
  bodyTop: Phaser.GameObjects.Image;
  capTop: Phaser.GameObjects.Image;
  capBottom: Phaser.GameObjects.Image;
  bodyBottom: Phaser.GameObjects.Image;
}

/**
 * 主游戏场景。
 *
 * 职责划分：
 * - @flappy/core 的 FlappyEngine 负责全部模拟（物理/管道/碰撞/计分）；
 * - 本场景只做「状态同步 + 表现」（精灵位置、动画、视差滚动、音效、镜头反馈）；
 * - 与 React 的全部通信经由 GameBridge（命令下发 / 状态上报）。
 */
export class GameScene extends Phaser.Scene {
  private bridge!: GameBridge;
  private engine!: FlappyEngine;
  private readonly sfx = new SoundManager();
  private readonly pipeViews = new Map<number, PipeView>();
  private bird!: Phaser.GameObjects.Sprite;
  private ground!: Phaser.GameObjects.TileSprite;
  private cloudsFar!: Phaser.GameObjects.TileSprite;
  private cloudsNear!: Phaser.GameObjects.TileSprite;
  private city!: Phaser.GameObjects.TileSprite;
  private idleTween: Phaser.Tweens.Tween | null = null;
  private unsubscribeCommands: (() => void) | null = null;

  constructor() {
    super('game');
  }

  create(): void {
    const bridge = this.game.registry.get('bridge') as GameBridge | undefined;
    if (!bridge) {
      throw new Error('GameBridge 未注入 Phaser registry');
    }
    this.bridge = bridge;
    this.engine = new FlappyEngine();
    this.sfx.setMuted(this.bridge.getState().muted);

    this.createBackdrop();
    this.createBirdAnimations();
    this.bird = this.add.sprite(0, 0, 'bird-1').setDepth(8);
    this.setupInput();

    this.unsubscribeCommands = this.bridge.onCommand((command) => this.handleCommand(command));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribeCommands?.();
      this.unsubscribeCommands = null;
    });

    // 调试钩子（自动化测试 / DevTools 使用，无副作用）
    (globalThis as { __flappyScene?: GameScene }).__flappyScene = this;

    // 覆盖极端时序：React 在场景就绪前就点了「开始」
    if (this.bridge.getState().phase === 'playing') {
      this.beginRun();
    } else {
      this.enterIdle();
    }
  }

  override update(_time: number, delta: number): void {
    const phase = this.bridge.getState().phase;
    const dt = delta / 1000;

    if (phase !== 'paused') {
      this.scrollBackdrop(dt, phase);
    }
    if (phase !== 'playing') {
      return;
    }

    const events = this.engine.update(dt);
    for (const event of events) {
      this.handleEngineEvent(event);
    }
    this.syncBird();
    this.syncPipes();
  }

  // ---------- 场景搭建 ----------

  private createBackdrop(): void {
    this.add.image(0, 0, 'sky').setOrigin(0, 0).setDepth(0);
    this.cloudsFar = this.add
      .tileSprite(0, 36, GAME_WIDTH, 48, 'clouds-far')
      .setOrigin(0, 0)
      .setDepth(1);
    this.city = this.add
      .tileSprite(0, PLAYFIELD_HEIGHT - CITY_HEIGHT, GAME_WIDTH, CITY_HEIGHT, 'city')
      .setOrigin(0, 0)
      .setDepth(2);
    this.cloudsNear = this.add
      .tileSprite(0, 124, GAME_WIDTH, 48, 'clouds-near')
      .setOrigin(0, 0)
      .setDepth(3);
    this.ground = this.add
      .tileSprite(0, PLAYFIELD_HEIGHT, GAME_WIDTH, GROUND_HEIGHT, 'ground')
      .setOrigin(0, 0)
      .setDepth(7);
  }

  private createBirdAnimations(): void {
    const frames = BIRD_FRAME_CYCLE.map((key) => ({ key }));
    if (!this.anims.exists(BIRD_FLY_ANIM)) {
      this.anims.create({ key: BIRD_FLY_ANIM, frames, frameRate: 10, repeat: -1 });
    }
    if (!this.anims.exists(BIRD_IDLE_ANIM)) {
      this.anims.create({ key: BIRD_IDLE_ANIM, frames, frameRate: 5, repeat: -1 });
    }
  }

  private setupInput(): void {
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.onPrimaryTap();
    });

    const keyboard = this.input.keyboard;
    if (!keyboard) {
      return;
    }

    const onTapKey = (event: KeyboardEvent) => {
      event.preventDefault();
      if (!this.isUiFocused()) {
        this.onPrimaryTap();
      }
    };
    keyboard.on('keydown-SPACE', onTapKey);
    keyboard.on('keydown-UP', onTapKey);

    keyboard.on('keydown-P', (event: KeyboardEvent) => {
      if (!this.isUiFocused()) {
        event.preventDefault();
        this.bridge.togglePause();
      }
    });
    keyboard.on('keydown-M', () => {
      if (!this.isUiFocused()) {
        this.bridge.toggleMute();
      }
    });
    keyboard.on('keydown-R', (event: KeyboardEvent) => {
      if (!this.isUiFocused()) {
        event.preventDefault();
        this.bridge.restart();
      }
    });
    keyboard.on('keydown-ENTER', (event: KeyboardEvent) => {
      if (this.isUiFocused()) {
        return;
      }
      event.preventDefault();
      const phase = this.bridge.getState().phase;
      if (phase === 'idle' || phase === 'gameover') {
        this.bridge.start();
      }
    });
  }

  // ---------- 命令处理（来自 React / 键盘） ----------

  private handleCommand(command: GameCommand): void {
    switch (command.type) {
      case 'start':
      case 'restart':
        this.beginRun();
        break;
      case 'flap':
        if (this.engine.flap()) {
          this.sfx.play('flap');
        }
        break;
      case 'pause':
        this.anims.pauseAll();
        this.tweens.pauseAll();
        break;
      case 'resume':
        this.anims.resumeAll();
        this.tweens.resumeAll();
        break;
      case 'back-to-idle':
        this.enterIdle();
        break;
      case 'set-muted':
        this.sfx.setMuted(command.muted);
        break;
    }
  }

  private beginRun(): void {
    this.anims.resumeAll();
    this.tweens.resumeAll();
    this.stopIdleTween();
    this.clearPipes();
    this.bird.setAlpha(1);
    this.engine.start();
    const bird = this.engine.bird;
    this.bird.setPosition(bird.x, bird.y).setRotation(0);
    this.bird.play(BIRD_FLY_ANIM, true);
    this.sfx.play('swoosh');
    this.syncPipes();
  }

  private enterIdle(): void {
    this.anims.resumeAll();
    this.tweens.resumeAll();
    this.stopIdleTween();
    this.clearPipes();
    this.engine.reset();
    const bird = this.engine.bird;
    this.bird.setPosition(bird.x, bird.y).setRotation(0).setAlpha(1).clearTint();
    this.bird.play(BIRD_IDLE_ANIM, true);
    this.idleTween = this.tweens.add({
      targets: this.bird,
      y: bird.y + 10,
      duration: 750,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  private stopIdleTween(): void {
    this.idleTween?.remove();
    this.idleTween = null;
    this.tweens.killTweensOf(this.bird);
  }

  // ---------- 输入 ----------

  private onPrimaryTap(): void {
    const phase = this.bridge.getState().phase;
    if (phase === 'idle') {
      this.bridge.start();
      return;
    }
    if (phase === 'playing') {
      this.bridge.flap();
      return;
    }
    if (phase === 'paused') {
      this.bridge.togglePause();
    }
  }

  private isUiFocused(): boolean {
    if (typeof document === 'undefined') {
      return false;
    }
    const active = document.activeElement;
    return active instanceof HTMLElement && (active.tagName === 'BUTTON' || active.tagName === 'A');
  }

  // ---------- 引擎事件 → 表现 ----------

  private handleEngineEvent(event: EngineEvent): void {
    switch (event.type) {
      case 'score':
        this.bridge.setScore(event.score);
        this.sfx.play('score');
        break;
      case 'hit':
        this.sfx.play('hit');
        this.cameras.main.shake(140, 0.008);
        // Phaser 4：填充式染色需要显式指定 TintMode（setTintFill 已弃用）
        this.bird.setTint(0xff6b6b).setTintMode(Phaser.TintModes.FILL);
        this.time.delayedCall(90, () => {
          this.bird.clearTint();
        });
        break;
      case 'die':
        this.sfx.play('die');
        break;
      case 'over':
        this.tweens.killTweensOf(this.bird);
        this.bird.anims.stop();
        this.bird.setRotation(1.5);
        this.bridge.finish(event.score);
        break;
    }
  }

  // ---------- 帧同步 ----------

  private scrollBackdrop(dt: number, phase: GamePhase): void {
    const base = phase === 'playing' ? PIPE_SPEED : phase === 'idle' ? PIPE_SPEED * 0.35 : 0;
    const amount = base * dt;
    if (amount <= 0) {
      return;
    }
    this.ground.tilePositionX += amount;
    this.cloudsFar.tilePositionX += amount * 0.06;
    this.cloudsNear.tilePositionX += amount * 0.16;
    this.city.tilePositionX += amount * 0.28;
  }

  private syncBird(): void {
    const bird = this.engine.bird;
    this.bird.setPosition(bird.x, bird.y);
    this.bird.setRotation(bird.rotation);
  }

  private syncPipes(): void {
    const seen = new Set<number>();
    for (const pipe of this.engine.pipes) {
      seen.add(pipe.id);
      let view = this.pipeViews.get(pipe.id);
      if (!view) {
        view = this.createPipeView();
        this.pipeViews.set(pipe.id, view);
      }
      const gapTop = pipe.gapCenterY - PIPE_GAP / 2;
      const gapBottom = pipe.gapCenterY + PIPE_GAP / 2;
      const topBodyHeight = Math.max(gapTop - PIPE_CAP_HEIGHT + 2, 1);
      const bottomBodyHeight = Math.max(PLAYFIELD_HEIGHT - gapBottom - PIPE_CAP_HEIGHT + 2, 1);

      view.bodyTop.setPosition(pipe.x, 0).setDisplaySize(PIPE_WIDTH, topBodyHeight);
      view.capTop.setPosition(pipe.x - PIPE_CAP_OVERHANG, gapTop - PIPE_CAP_HEIGHT);
      view.capBottom.setPosition(pipe.x - PIPE_CAP_OVERHANG, gapBottom);
      view.bodyBottom
        .setPosition(pipe.x, gapBottom + PIPE_CAP_HEIGHT - 2)
        .setDisplaySize(PIPE_WIDTH, bottomBodyHeight);
    }
    for (const [id, view] of this.pipeViews) {
      if (!seen.has(id)) {
        this.destroyPipeView(view);
        this.pipeViews.delete(id);
      }
    }
  }

  private createPipeView(): PipeView {
    const depth = 5;
    return {
      bodyTop: this.add.image(0, 0, 'pipe-body').setOrigin(0, 0).setDepth(depth),
      capTop: this.add.image(0, 0, 'pipe-cap').setOrigin(0, 0).setDepth(depth),
      capBottom: this.add.image(0, 0, 'pipe-cap').setOrigin(0, 0).setDepth(depth),
      bodyBottom: this.add.image(0, 0, 'pipe-body').setOrigin(0, 0).setDepth(depth),
    };
  }

  private destroyPipeView(view: PipeView): void {
    view.bodyTop.destroy();
    view.capTop.destroy();
    view.capBottom.destroy();
    view.bodyBottom.destroy();
  }

  private clearPipes(): void {
    for (const view of this.pipeViews.values()) {
      this.destroyPipeView(view);
    }
    this.pipeViews.clear();
  }
}
