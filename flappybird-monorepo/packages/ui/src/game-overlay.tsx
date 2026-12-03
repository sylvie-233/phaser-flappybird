import type { GameController, GameUiState } from '@flappy/types';

import { GameOverPanel, PausePanel, StartPanel } from './panels';

export interface GameOverlayProps {
  state: GameUiState;
  controller: GameController;
}

/**
 * 覆盖在 Phaser 画布上的 React UI 层：
 * 空白区域 pointer-events: none，点击可穿透到画布拍翅；
 * 面板与按钮区域自动接管点击。
 */
export function GameOverlay({ state, controller }: GameOverlayProps) {
  return (
    <div className="flappy-ui" data-phase={state.phase}>
      <div className="flappy-ui__corner">
        {state.phase === 'playing' ? (
          <button
            type="button"
            className="corner-btn"
            aria-label="暂停"
            title="暂停（P）"
            onClick={() => controller.togglePause()}
          >
            <span className="icon-pause" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          className={state.muted ? 'corner-btn corner-btn--muted' : 'corner-btn'}
          aria-label={state.muted ? '开启音效' : '关闭音效'}
          title={state.muted ? '开启音效（M）' : '关闭音效（M）'}
          onClick={() => controller.toggleMute()}
        >
          <span className="icon-sound" aria-hidden="true">
            ♪
          </span>
        </button>
      </div>

      {state.phase === 'playing' ? (
        <div className="score-hud" key={state.score}>
          {state.score}
        </div>
      ) : null}

      {state.phase === 'idle' ? <StartPanel state={state} controller={controller} /> : null}
      {state.phase === 'paused' ? <PausePanel controller={controller} /> : null}
      {state.phase === 'gameover' ? <GameOverPanel state={state} controller={controller} /> : null}
    </div>
  );
}
