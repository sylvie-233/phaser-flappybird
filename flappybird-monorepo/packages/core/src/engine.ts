import {
  BIRD_HEIGHT,
  BIRD_HITBOX_INSET_X,
  BIRD_HITBOX_INSET_Y,
  BIRD_START_Y,
  BIRD_WIDTH,
  BIRD_X,
  DIE_GRAVITY,
  FIRST_PIPE_X,
  FLAP_VELOCITY,
  GAME_WIDTH,
  GRAVITY,
  MAX_FALL_SPEED,
  MAX_FRAME,
  MAX_STEP,
  PIPE_GAP,
  PIPE_GAP_MAX_CENTER,
  PIPE_GAP_MIN_CENTER,
  PIPE_SPACING,
  PIPE_SPEED,
  PIPE_WIDTH,
  PLAYFIELD_HEIGHT,
} from './constants';
import { createRng } from './random';

/** 引擎内部阶段：dying 表示撞到管道后正在坠落，此阶段不再响应输入 */
export type EnginePhase = 'idle' | 'playing' | 'dying' | 'over';

export interface EnginePipe {
  readonly id: number;
  /** 管道左边缘 x */
  x: number;
  /** 缺口垂直中心 */
  readonly gapCenterY: number;
  /** 是否已经为玩家记过分 */
  scored: boolean;
}

export interface EngineBird {
  /** 中心点 x */
  x: number;
  /** 中心点 y */
  y: number;
  /** 垂直速度（px/s，向下为正） */
  vy: number;
  /** 视觉旋转角（弧度） */
  rotation: number;
}

export type EngineEvent =
  | { readonly type: 'score'; readonly score: number }
  | { readonly type: 'hit' }
  | { readonly type: 'die' }
  | { readonly type: 'over'; readonly score: number };

export interface EngineOptions {
  seed?: number;
}

export interface Hitbox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** 判定盒与管道是否相交（判定盒比精灵小一圈，管道只按管身宽度计算，不含管帽加宽） */
export function intersectsPipe(box: Hitbox, pipe: EnginePipe): boolean {
  if (box.right <= pipe.x || box.left >= pipe.x + PIPE_WIDTH) {
    return false;
  }
  const gapTop = pipe.gapCenterY - PIPE_GAP / 2;
  const gapBottom = pipe.gapCenterY + PIPE_GAP / 2;
  return box.top < gapTop || box.bottom > gapBottom;
}

/**
 * Flappy Bird 核心模拟引擎。
 *
 * 完全确定性：同一 seed + 同一输入序列 → 同一结果。
 * 不依赖 DOM / Phaser / 时钟，渲染层每帧调用 `update(dt)` 并读取状态进行绘制。
 */
export class FlappyEngine {
  private _phase: EnginePhase = 'idle';
  private _score = 0;
  private _pipes: EnginePipe[] = [];
  private readonly _bird: EngineBird = {
    x: BIRD_X,
    y: BIRD_START_Y,
    vy: 0,
    rotation: 0,
  };
  private rng: () => number;
  private nextPipeId = 1;

  constructor(options: EngineOptions = {}) {
    this.rng = createRng((options.seed ?? Date.now()) >>> 0);
  }

  get phase(): EnginePhase {
    return this._phase;
  }

  get score(): number {
    return this._score;
  }

  get pipes(): readonly EnginePipe[] {
    return this._pipes;
  }

  get bird(): Readonly<EngineBird> {
    return this._bird;
  }

  /** 回到初始 idle 状态；传入 seed 可重置随机序列 */
  reset(seed?: number): void {
    if (seed !== undefined) {
      this.rng = createRng(seed >>> 0);
    }
    this._phase = 'idle';
    this._score = 0;
    this._pipes = [];
    this.nextPipeId = 1;
    this._bird.x = BIRD_X;
    this._bird.y = BIRD_START_Y;
    this._bird.vy = 0;
    this._bird.rotation = 0;
  }

  /** 开始一局：重置后立刻起跳，并生成第一根管道 */
  start(): void {
    this.reset();
    this._phase = 'playing';
    this._bird.vy = FLAP_VELOCITY;
    this.spawnPipe(FIRST_PIPE_X);
  }

  /** 拍翅；仅 playing 阶段生效。返回本次拍翅是否被应用 */
  flap(): boolean {
    if (this._phase !== 'playing') {
      return false;
    }
    this._bird.vy = FLAP_VELOCITY;
    return true;
  }

  /** 生成一根管道（x 为左边缘，缺省用随机缺口中心） */
  spawnPipe(x: number, gapCenterY: number = this.randomGapCenter()): void {
    this._pipes.push({
      id: this.nextPipeId,
      x,
      gapCenterY,
      scored: false,
    });
    this.nextPipeId += 1;
  }

  /**
   * 推进模拟。
   * 内部按 MAX_STEP 拆分为子步长，保证碰撞检测不会因掉帧而击穿。
   * 返回本帧发生的所有事件（渲染层据此播放音效、更新 UI、结束对局）。
   */
  update(dtSeconds: number): EngineEvent[] {
    if (this._phase !== 'playing' && this._phase !== 'dying') {
      return [];
    }
    const events: EngineEvent[] = [];
    let remaining = Math.min(Math.max(dtSeconds, 0), MAX_FRAME);
    while (remaining > 0 && (this._phase === 'playing' || this._phase === 'dying')) {
      const step = Math.min(remaining, MAX_STEP);
      this.step(step, events);
      remaining -= step;
    }
    return events;
  }

  private step(dt: number, events: EngineEvent[]): void {
    const bird = this._bird;

    if (this._phase === 'playing') {
      // 竖直运动
      bird.vy = Math.min(bird.vy + GRAVITY * dt, MAX_FALL_SPEED);
      bird.y += bird.vy * dt;
      const minY = BIRD_HEIGHT / 2;
      if (bird.y < minY) {
        // 顶部软约束：飞不出画面上方，但也不会因此死亡
        bird.y = minY;
        if (bird.vy < 0) {
          bird.vy = 0;
        }
      }
      bird.rotation = rotationFor(bird.vy);

      // 管道移动与生成
      for (const pipe of this._pipes) {
        pipe.x -= PIPE_SPEED * dt;
      }
      this.maybeSpawnPipe();

      // 计分：管道整体越过小鸟中心
      for (const pipe of this._pipes) {
        if (!pipe.scored && pipe.x + PIPE_WIDTH < bird.x) {
          pipe.scored = true;
          this._score += 1;
          events.push({ type: 'score', score: this._score });
        }
      }

      // 清理完全离开画面的管道
      if (this._pipes.length > 0 && this._pipes[0]!.x + PIPE_WIDTH < -8) {
        this._pipes = this._pipes.filter((pipe) => pipe.x + PIPE_WIDTH >= -8);
      }

      // 撞地面：立即结束
      if (bird.y + BIRD_HEIGHT / 2 >= PLAYFIELD_HEIGHT) {
        bird.y = PLAYFIELD_HEIGHT - BIRD_HEIGHT / 2;
        bird.rotation = 1.5;
        this._phase = 'over';
        events.push({ type: 'hit' }, { type: 'die' }, { type: 'over', score: this._score });
        return;
      }

      // 撞管道：进入坠落阶段
      const box = this.hitbox();
      for (const pipe of this._pipes) {
        if (intersectsPipe(box, pipe)) {
          this._phase = 'dying';
          bird.vy = Math.max(bird.vy, -160);
          events.push({ type: 'hit' });
          return;
        }
      }
      return;
    }

    // dying：不再响应输入，也不再与管道碰撞，坠落到地面后结束
    bird.vy = Math.min(bird.vy + DIE_GRAVITY * dt, MAX_FALL_SPEED * 1.4);
    bird.y += bird.vy * dt;
    bird.rotation = Math.min(bird.rotation + 6.5 * dt, 1.5);
    if (bird.y + BIRD_HEIGHT / 2 >= PLAYFIELD_HEIGHT) {
      bird.y = PLAYFIELD_HEIGHT - BIRD_HEIGHT / 2;
      bird.rotation = 1.5;
      this._phase = 'over';
      events.push({ type: 'die' }, { type: 'over', score: this._score });
    }
  }

  private hitbox(): Hitbox {
    const bird = this._bird;
    return {
      left: bird.x - BIRD_WIDTH / 2 + BIRD_HITBOX_INSET_X,
      right: bird.x + BIRD_WIDTH / 2 - BIRD_HITBOX_INSET_X,
      top: bird.y - BIRD_HEIGHT / 2 + BIRD_HITBOX_INSET_Y,
      bottom: bird.y + BIRD_HEIGHT / 2 - BIRD_HITBOX_INSET_Y,
    };
  }

  private maybeSpawnPipe(): void {
    const last = this._pipes[this._pipes.length - 1];
    if (!last || last.x <= GAME_WIDTH - PIPE_SPACING) {
      this.spawnPipe(last ? last.x + PIPE_SPACING : FIRST_PIPE_X);
    }
  }

  private randomGapCenter(): number {
    const t = this.rng();
    return PIPE_GAP_MIN_CENTER + t * (PIPE_GAP_MAX_CENTER - PIPE_GAP_MIN_CENTER);
  }
}

/** 俯冲时逐渐低头：vy 从拍翅速度到终端速度映射到 -0.35 ~ 1.35 rad */
function rotationFor(vy: number): number {
  const t = (vy - FLAP_VELOCITY) / (MAX_FALL_SPEED - FLAP_VELOCITY);
  return Math.min(Math.max(-0.35 + t * 1.7, -0.35), 1.35);
}
