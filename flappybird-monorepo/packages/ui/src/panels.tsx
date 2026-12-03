import { medalForScore } from '@flappy/core';
import type { GameController, GameUiState, MedalTier } from '@flappy/types';

import { press } from './press';

/** 奖牌等级的展示文案（none 用破折号表示未达奖牌线） */
const MEDAL_LABEL: Record<MedalTier, string> = {
  none: '—',
  bronze: '铜牌',
  silver: '银牌',
  gold: '金牌',
  platinum: '白金',
};

export interface StartPanelProps {
  state: GameUiState;
  controller: GameController;
}

/**
 * 开始页：标题在顶部、按钮与提示在底部，中间留白用于展示画布中的待机小鸟。
 * 除开始按钮外整层点击穿透到画布（CSS pointer-events），实现「点击任意处开始」。
 */
export function StartPanel({ state, controller }: StartPanelProps) {
  return (
    <section className="start-layout" aria-label="开始游戏">
      <header className="start-layout__head">
        <h1 className="game-title">像素小鸟</h1>
        <p className="game-name">FLAPPY BIRD</p>
        <p className="panel-best">
          最高分 <strong>{state.best}</strong>
        </p>
      </header>
      <footer className="start-layout__foot">
        <button
          type="button"
          className="pixel-btn start-btn"
          onClick={press(() => controller.start())}
        >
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

/** 暂停面板：继续 / 重新开始 / 返回主页；暂停时点击画布空白处同样可以继续 */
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

/**
 * 结算面板：本局得分、历史最高、奖牌评级与「新纪录」标记。
 * 奖牌阈值来自 @flappy/core 的 medalForScore（铜 10 / 银 20 / 金 30 / 白金 40）。
 */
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
