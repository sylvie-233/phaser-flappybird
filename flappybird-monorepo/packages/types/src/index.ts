/** 游戏阶段（UI 视角） */
export type GamePhase = 'idle' | 'playing' | 'paused' | 'gameover';

/**
 * UI 订阅的完整快照。
 * 必须是不可变对象：每次变更都创建新引用，`useSyncExternalStore` 依赖引用变化触发重渲染。
 */
export interface GameUiState {
  readonly phase: GamePhase;
  readonly score: number;
  readonly best: number;
  readonly isNewBest: boolean;
  readonly muted: boolean;
}

/** React 覆盖层派发给游戏表现层的命令 */
export type GameCommand =
  | { readonly type: 'start' }
  | { readonly type: 'flap' }
  | { readonly type: 'pause' }
  | { readonly type: 'resume' }
  | { readonly type: 'restart' }
  | { readonly type: 'back-to-idle' }
  | { readonly type: 'set-muted'; readonly muted: boolean };

export type GameCommandListener = (command: GameCommand) => void;

/**
 * 游戏控制器契约：由 @flappy/game 的 GameBridge 实现。
 * React 组件只依赖此接口，避免 UI 包直接耦合 Phaser。
 */
export interface GameController {
  getState(): GameUiState;
  subscribe(listener: () => void): () => void;
  start(): void;
  flap(): void;
  togglePause(): void;
  restart(): void;
  backToIdle(): void;
  toggleMute(): void;
}

/** 奖牌等级（按本局得分区间） */
export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';

/** 应用平台标识 */
export type AppPlatform = 'web' | 'desktop';
