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

/** 各图层深度（数值越大越靠前）：管道在地面之后，小鸟在全部静态层之上 */
const DEPTH = {
  sky: 0,
  cloudsFar: 1,
  city: 2,
  cloudsNear: 3,
  pipes: 5,
  ground: 7,
  bird: 8,
} as const;

/** 单根管道对应的四个精灵（上下管身 + 上下管帽） */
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
 *
 * 帧循环：读取 bridge 快照 → 按阶段驱动引擎与背景滚动 → 将引擎状态同步到精灵。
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

  /** 窗口失焦 / 页面隐藏时自动暂停（箭头函数保证 off 时引用一致） */
  private readonly handleWindowBlur = (): void => {
    const phase = this.bridge.getState().phase;
    // 仅在正常游玩中暂停；死亡坠落（engine.phase = dying）不打断，让这一局自然落地
    if (phase === 'playing' && this.engine.phase === 'playing') {
      this.bridge.togglePause();
    }
  };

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
    this.bird = this.add.sprite(0, 0, 'bird-1').setDepth(DEPTH.bird);
    this.setupInput();

    this.unsubscribeCommands = this.bridge.onCommand((command) => this.handleCommand(command));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribeCommands?.();
      this.unsubscribeCommands = null;
      this.game.events.off(Phaser.Core.Events.BLUR, this.handleWindowBlur);
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.handleWindowBlur);
      // 释放 WebAudio 上下文，避免热更新 / 重新挂载时泄漏
      this.sfx.dispose();
    });

    // 窗口失焦或页面切到后台时自动暂停，避免玩家不在时小鸟撞上管道
    this.game.events.on(Phaser.Core.Events.BLUR, this.handleWindowBlur);
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.handleWindowBlur);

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

    // 视差与地面滚动：游玩时全速，待机时慢速，暂停与结算时静止
    if (phase !== 'paused') {
      this.scrollBackdrop(dt, phase);
    }
    if (phase !== 'playing') {
      return;
    }

    // 引擎推进（含子步长拆分，掉帧也不会击穿管道），事件转成表现与 UI 状态
    const events = this.engine.update(dt);
    for (const event of events) {
      this.handleEngineEvent(event);
    }
    this.syncBird();
    this.syncPipes();
  }

  // ---------- 场景搭建 ----------

  /** 创建天空、两层云、城市剪影与地面（均为 TileSprite，滚动由 tilePositionX 驱动） */
  private createBackdrop(): void {
    this.add.image(0, 0, 'sky').setOrigin(0, 0).setDepth(DEPTH.sky);
    this.cloudsFar = this.add
      .tileSprite(0, 36, GAME_WIDTH, 48, 'clouds-far')
      .setOrigin(0, 0)
      .setDepth(DEPTH.cloudsFar);
    this.city = this.add
      .tileSprite(0, PLAYFIELD_HEIGHT - CITY_HEIGHT, GAME_WIDTH, CITY_HEIGHT, 'city')
      .setOrigin(0, 0)
      .setDepth(DEPTH.city);
    this.cloudsNear = this.add
      .tileSprite(0, 124, GAME_WIDTH, 48, 'clouds-near')
      .setOrigin(0, 0)
      .setDepth(DEPTH.cloudsNear);
    this.ground = this.add
      .tileSprite(0, PLAYFIELD_HEIGHT, GAME_WIDTH, GROUND_HEIGHT, 'ground')
      .setOrigin(0, 0)
      .setDepth(DEPTH.ground);
  }

  /** 注册扇翅动画：飞行帧率快、待机帧率慢；纹理由 BootScene 加载 */
  private createBirdAnimations(): void {
    const frames = BIRD_FRAME_CYCLE.map((key) => ({ key }));
    if (!this.anims.exists(BIRD_FLY_ANIM)) {
      this.anims.create({ key: BIRD_FLY_ANIM, frames, frameRate: 10, repeat: -1 });
    }
    if (!this.anims.exists(BIRD_IDLE_ANIM)) {
      this.anims.create({ key: BIRD_IDLE_ANIM, frames, frameRate: 5, repeat: -1 });
    }
  }

  /**
   * 输入绑定（键盘 + 指针）。
   * 所有按键最终都转换成 GameBridge 命令，与 React 按钮走同一条路径，
   * 保证 UI 状态（快照）始终是唯一事实来源。
   */
  private setupInput(): void {
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // 仅左键 / 触摸触发拍翅，避免右键菜单等操作误触
      if (pointer.button === 0) {
        this.onPrimaryTap();
      }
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

  /** 处理 GameBridge 下发的命令：开始/重开、拍翅、暂停、回到待机、静音 */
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

  /** 开始 / 重开一局：重置引擎、清空管道精灵、切到飞行动画 */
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

  /** 回到待机画面：小鸟原地缓浮，管道清空 */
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

  /** 停止待机浮动动画（开始游戏 / 销毁前调用） */
  private stopIdleTween(): void {
    this.idleTween?.remove();
    this.idleTween = null;
    this.tweens.killTweensOf(this.bird);
  }

  // ---------- 输入 ----------

  /**
   * 主点击行为（画布点击 / 空格 / ↑）：
   * 待机 → 开始；游玩中 → 拍翅；暂停中 → 继续。结算界面需通过按钮操作。
   */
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

  /**
   * 焦点是否落在 UI 按钮/链接上。
   * 按钮获得焦点时浏览器会把空格/回车当作点击，需要让出快捷键，
   * 避免一次按键触发两次操作（UI 侧点击后会主动 blur，正常情况下极少命中）。
   */
  private isUiFocused(): boolean {
    if (typeof document === 'undefined') {
      return false;
    }
    const active = document.activeElement;
    return active instanceof HTMLElement && (active.tagName === 'BUTTON' || active.tagName === 'A');
  }

  // ---------- 引擎事件 → 表现 ----------

  /** 将引擎事件翻译成声音、镜头、染色与 UI 状态上报 */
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

  /**
   * 背景视差滚动：地面与管道同速，云与城市按不同系数减速产生纵深。
   * 暂停 / 结算阶段速度为 0（静止）。
   */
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

  /** 小鸟精灵跟随引擎状态（位置与俯仰角） */
  private syncBird(): void {
    const bird = this.engine.bird;
    this.bird.setPosition(bird.x, bird.y);
    this.bird.setRotation(bird.rotation);
  }

  /**
   * 管道精灵池：按引擎管道 id 维护 4 个精灵（上下管身 + 上下管帽），
   * 每帧同步位置与拉伸高度；引擎移除管道后销毁对应精灵。
   */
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

      // 管身用横向渐变纹理纵向拉伸，与管帽拼接处重叠 2px 避免接缝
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

  /** 创建一根管道的全部精灵（原点设为左上角，便于用设计坐标直接定位） */
  private createPipeView(): PipeView {
    return {
      bodyTop: this.add.image(0, 0, 'pipe-body').setOrigin(0, 0).setDepth(DEPTH.pipes),
      capTop: this.add.image(0, 0, 'pipe-cap').setOrigin(0, 0).setDepth(DEPTH.pipes),
      capBottom: this.add.image(0, 0, 'pipe-cap').setOrigin(0, 0).setDepth(DEPTH.pipes),
      bodyBottom: this.add.image(0, 0, 'pipe-body').setOrigin(0, 0).setDepth(DEPTH.pipes),
    };
  }

  private destroyPipeView(view: PipeView): void {
    view.bodyTop.destroy();
    view.capTop.destroy();
    view.capBottom.destroy();
    view.bodyBottom.destroy();
  }

  /** 销毁全部管道精灵（重开 / 回待机 / 场景构建时调用） */
  private clearPipes(): void {
    for (const view of this.pipeViews.values()) {
      this.destroyPipeView(view);
    }
    this.pipeViews.clear();
  }
}
