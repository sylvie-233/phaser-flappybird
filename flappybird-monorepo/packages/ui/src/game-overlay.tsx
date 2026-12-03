import type { GameController, GameUiState } from '@flappy/types';

import { GameOverPanel, PausePanel, StartPanel } from './panels';
import { press } from './press';

export interface GameOverlayProps {
  state: GameUiState;
  controller: GameController;
}

/**
 * 覆盖在 Phaser 画布上的 React UI 层：
 * - 空白区域 pointer-events: none，点击穿透到画布拍翅；
 * - 面板与按钮区域自动接管点击，按钮点击后主动 blur 让出快捷键。
 *
 * 各阶段渲染：待机 → 开始页；游玩 → 分数 HUD + 暂停/静音按钮；
 * 暂停 / 结算 → 半透明遮罩 + 对应面板。
 */
export function GameOverlay({ state, controller }: GameOverlayProps) {
  return (
    <div className="flappy-ui" data-phase={state.phase}>
      {/* 右上角常驻静音按钮；游玩中额外显示暂停按钮 */}
      <div className="flappy-ui__corner">
        {state.phase === 'playing' ? (
          <button
            type="button"
            className="corner-btn"
            aria-label="暂停"
            title="暂停（P）"
            onClick={press(() => controller.togglePause())}
          >
            <span className="icon-pause" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          className={state.muted ? 'corner-btn corner-btn--muted' : 'corner-btn'}
          aria-label={state.muted ? '开启音效' : '关闭音效'}
          title={state.muted ? '开启音效（M）' : '关闭音效（M）'}
          onClick={press(() => controller.toggleMute())}
        >
          <span className="icon-sound" aria-hidden="true">
            ♪
          </span>
        </button>
      </div>

      {/*
        分数 HUD：key 绑定分数，每次得分重新挂载以重放 pop 动画；
        role=status + aria-live 让读屏软件播报得分变化。
      */}
      {state.phase === 'playing' ? (
        <div className="score-hud" key={state.score} role="status" aria-live="polite">
          {state.score}
        </div>
      ) : null}

      {state.phase === 'idle' ? <StartPanel state={state} controller={controller} /> : null}
      {state.phase === 'paused' ? <PausePanel controller={controller} /> : null}
      {state.phase === 'gameover' ? <GameOverPanel state={state} controller={controller} /> : null}
    </div>
  );
}
