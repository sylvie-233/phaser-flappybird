import { medalForScore } from '@flappy/core';
import type { GameController, GameUiState, MedalTier } from '@flappy/types';
import type { MouseEvent } from 'react';

const MEDAL_LABEL: Record<MedalTier, string> = {
  none: '—',
  bronze: '铜牌',
  silver: '银牌',
  gold: '金牌',
  platinum: '白金',
};

/** 点击后主动失焦，避免按钮保持 focus 抢占空格/回车快捷键 */
function press(action: () => void) {
  return (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    action();
  };
}

export interface StartPanelProps {
  state: GameUiState;
  controller: GameController;
}

export function StartPanel({ state, controller }: StartPanelProps) {
  return (
    <section className="start-layout" aria-label="开始游戏">
      {/* 标题在顶部，中间留白展示画布中的待机小鸟，按钮在下方 */}
      <header className="start-layout__head">
        <h1 className="game-title">像素小鸟</h1>
        <p className="game-name">FLAPPY BIRD</p>
        <p className="panel-best">
          最高分 <strong>{state.best}</strong>
        </p>
      </header>
      <footer className="start-layout__foot">
        <button type="button" className="pixel-btn start-btn" onClick={press(() => controller.start())}>
          开始游戏
        </button>
        <p className="panel-hint">空格 / 点击屏幕 拍翅</p>
        <p className="panel-hint panel-hint--dim">P 暂停 · M 静音 · R 重开</p>
      </footer>
    </section>
  );
}

export interface PausePanelProps {
  controller: GameController;
}

export function PausePanel({ controller }: PausePanelProps) {
  return (
    <section className="panel panel--pause" aria-label="已暂停">
      <h2 className="panel-title">已暂停</h2>
      <button type="button" className="pixel-btn" onClick={press(() => controller.togglePause())}>
        继续游戏
      </button>
      <button
        type="button"
        className="pixel-btn pixel-btn--gold"
        onClick={press(() => controller.restart())}
      >
        重新开始
      </button>
      <button
        type="button"
        className="pixel-btn pixel-btn--ghost"
        onClick={press(() => controller.backToIdle())}
      >
        返回主页
      </button>
    </section>
  );
}

export interface GameOverPanelProps {
  state: GameUiState;
  controller: GameController;
}

export function GameOverPanel({ state, controller }: GameOverPanelProps) {
  const medal = medalForScore(state.score);
  return (
    <section className="panel panel--gameover" aria-label="游戏结束">
      <h2 className="panel-title">游戏结束</h2>
      {state.isNewBest ? <p className="new-best">新纪录！</p> : null}
      <div className="result">
        <div className={`medal medal--${medal}`}>
          <span className="medal__label">{MEDAL_LABEL[medal]}</span>
        </div>
        <div className="result__scores">
          <div className="result__row">
            <span>本局得分</span>
            <strong>{state.score}</strong>
          </div>
          <div className="result__row">
            <span>历史最高</span>
            <strong>{state.best}</strong>
          </div>
        </div>
      </div>
      <button type="button" className="pixel-btn" onClick={press(() => controller.restart())}>
        再来一次
      </button>
      <button
        type="button"
        className="pixel-btn pixel-btn--ghost"
        onClick={press(() => controller.backToIdle())}
      >
        返回主页
      </button>
    </section>
  );
}
