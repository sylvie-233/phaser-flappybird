import type {
  GameCommand,
  GameCommandListener,
  GameController,
  GameUiState,
} from '@flappy/types';

const STORAGE_KEY_BEST = 'flappy.best-score';
const STORAGE_KEY_MUTED = 'flappy.muted';

type Listener = () => void;

/** 允许注入的最小存储接口（便于测试或非浏览器环境） */
export type BridgeStorage = Pick<Storage, 'getItem' | 'setItem'> | null;

export interface GameBridgeOptions {
  /** 不传时自动探测 localStorage；显式传 null 表示禁用持久化 */
  storage?: BridgeStorage;
}

function defaultStorage(): BridgeStorage {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    // 隐私模式 / 沙箱环境访问 localStorage 可能抛异常
    return null;
  }
}

const INITIAL_STATE: GameUiState = Object.freeze({
  phase: 'idle',
  score: 0,
  best: 0,
  isNewBest: false,
  muted: false,
});

/**
 * 游戏状态桥：
 * - 面向 React：实现 GameController（订阅快照 + 派发动作），最佳成绩/静音持久化；
 * - 面向 Phaser 场景：通过 onCommand 下发命令，通过 setScore/finish 上报运行结果。
 *
 * 命令流向：UI/键盘 → GameBridge → 场景；
 * 状态流向：场景（引擎事件）→ GameBridge → React（useSyncExternalStore）。
 */
export class GameBridge implements GameController {
  private state: GameUiState;
  private readonly storage: BridgeStorage;
  private readonly listeners = new Set<Listener>();
  private readonly commandListeners = new Set<GameCommandListener>();

  constructor(options: GameBridgeOptions = {}) {
    this.storage = options.storage === undefined ? defaultStorage() : options.storage;
    this.state = Object.freeze({
      ...INITIAL_STATE,
      best: this.readInt(STORAGE_KEY_BEST),
      muted: this.readFlag(STORAGE_KEY_MUTED),
    });
  }

  // ---------- GameController（React 侧） ----------

  getState = (): GameUiState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  start(): void {
    if (this.state.phase === 'playing' || this.state.phase === 'paused') {
      return;
    }
    this.patch({ phase: 'playing', score: 0, isNewBest: false });
    this.emit({ type: 'start' });
  }

  flap(): void {
    if (this.state.phase !== 'playing') {
      return;
    }
    this.emit({ type: 'flap' });
  }

  togglePause(): void {
    if (this.state.phase === 'playing') {
      this.patch({ phase: 'paused' });
      this.emit({ type: 'pause' });
      return;
    }
    if (this.state.phase === 'paused') {
      this.patch({ phase: 'playing' });
      this.emit({ type: 'resume' });
    }
  }

  restart(): void {
    if (this.state.phase !== 'gameover' && this.state.phase !== 'paused') {
      return;
    }
    this.patch({ phase: 'playing', score: 0, isNewBest: false });
    this.emit({ type: 'restart' });
  }

  backToIdle(): void {
    if (this.state.phase !== 'gameover' && this.state.phase !== 'paused') {
      return;
    }
    this.patch({ phase: 'idle', score: 0, isNewBest: false });
    this.emit({ type: 'back-to-idle' });
  }

  toggleMute(): void {
    const muted = !this.state.muted;
    this.patch({ muted });
    this.write(STORAGE_KEY_MUTED, muted ? '1' : '0');
    this.emit({ type: 'set-muted', muted });
  }

  // ---------- 场景侧接口 ----------

  /** 订阅命令（Phaser 场景挂接） */
  onCommand(listener: GameCommandListener): () => void {
    this.commandListeners.add(listener);
    return () => {
      this.commandListeners.delete(listener);
    };
  }

  /** 场景每得一分时上报 */
  setScore(score: number): void {
    if (this.state.score === score) {
      return;
    }
    this.patch({ score });
  }

  /** 场景在一局结束时上报（引擎 'over' 事件） */
  finish(score: number): void {
    if (this.state.phase === 'gameover') {
      return;
    }
    const previousBest = this.state.best;
    const best = Math.max(previousBest, score);
    const isNewBest = score > 0 && score > previousBest;
    if (best !== previousBest) {
      this.write(STORAGE_KEY_BEST, String(best));
    }
    this.patch({ phase: 'gameover', score, best, isNewBest });
  }

  // ---------- 内部 ----------

  private patch(partial: Partial<GameUiState>): void {
    this.state = Object.freeze({ ...this.state, ...partial });
    for (const listener of this.listeners) {
      listener();
    }
  }

  private emit(command: GameCommand): void {
    for (const listener of this.commandListeners) {
      listener(command);
    }
  }

  private readInt(key: string): number {
    const raw = this.read(key);
    if (raw === null) {
      return 0;
    }
    const value = Number.parseInt(raw, 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  private readFlag(key: string): boolean {
    return this.read(key) === '1';
  }

  private read(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      this.storage?.setItem(key, value);
    } catch {
      // 存储失败不影响游戏进行
    }
  }
}
