import { describe, expect, it } from 'vitest';

import {
  BIRD_START_Y,
  FLAP_VELOCITY,
  PIPE_GAP,
  PIPE_GAP_MAX_CENTER,
  PIPE_GAP_MIN_CENTER,
  PIPE_WIDTH,
  PLAYFIELD_HEIGHT,
} from '../src/constants';
import { FlappyEngine, intersectsPipe } from '../src/engine';
import type { EngineEvent } from '../src/engine';
import { medalForScore } from '../src/medals';

const DT = 1 / 60;

function collectEvents(engine: FlappyEngine, seconds: number): EngineEvent[] {
  const events: EngineEvent[] = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    events.push(...engine.update(DT));
  }
  return events;
}

describe('FlappyEngine', () => {
  it('idle 状态下不推进模拟', () => {
    const engine = new FlappyEngine({ seed: 1 });
    const events = engine.update(DT);
    expect(events).toEqual([]);
    expect(engine.phase).toBe('idle');
    expect(engine.bird.y).toBe(BIRD_START_Y);
    expect(engine.pipes).toEqual([]);
  });

  it('开始后立即获得向上速度，随后不拍翅会坠落死亡', () => {
    const engine = new FlappyEngine({ seed: 1 });
    engine.start();
    expect(engine.phase).toBe('playing');
    expect(engine.bird.vy).toBe(FLAP_VELOCITY);

    const events = collectEvents(engine, 2);
    expect(engine.phase).toBe('over');
    expect(events.some((event) => event.type === 'die')).toBe(true);
    expect(events.some((event) => event.type === 'over')).toBe(true);
    // 落地后紧贴地面
    expect(engine.bird.y).toBe(PLAYFIELD_HEIGHT - 12);
  });

  it('拍翅立即重置上升速度', () => {
    const engine = new FlappyEngine({ seed: 2 });
    engine.start();
    collectEvents(engine, 0.5);
    expect(engine.bird.vy).toBeGreaterThan(0);

    const before = engine.bird.y;
    expect(engine.flap()).toBe(true);
    expect(engine.bird.vy).toBe(FLAP_VELOCITY);
    engine.update(DT);
    expect(engine.bird.y).toBeLessThan(before);
  });

  it('非 playing 阶段拍翅无效', () => {
    const engine = new FlappyEngine({ seed: 3 });
    expect(engine.flap()).toBe(false);
    engine.start();
    collectEvents(engine, 2); // 落地
    expect(engine.phase).toBe('over');
    expect(engine.flap()).toBe(false);
  });

  it('同一 seed 生成相同的缺口序列', () => {
    const a = new FlappyEngine({ seed: 42 });
    const b = new FlappyEngine({ seed: 42 });
    a.start();
    b.start();
    for (let i = 0; i < 300; i += 1) {
      a.update(DT);
      b.update(DT);
    }
    expect(a.pipes.map((pipe) => pipe.gapCenterY)).toEqual(
      b.pipes.map((pipe) => pipe.gapCenterY),
    );
  });

  it('不同 seed 的缺口序列不同', () => {
    const a = new FlappyEngine({ seed: 1 });
    const b = new FlappyEngine({ seed: 2 });
    for (let i = 0; i < 5; i += 1) {
      a.spawnPipe(300);
      b.spawnPipe(300);
    }
    expect(a.pipes.map((pipe) => pipe.gapCenterY)).not.toEqual(
      b.pipes.map((pipe) => pipe.gapCenterY),
    );
  });

  it('缺口中心始终在允许范围内', () => {
    const engine = new FlappyEngine({ seed: 9 });
    for (let i = 0; i < 50; i += 1) {
      engine.spawnPipe(300);
    }
    for (const pipe of engine.pipes) {
      expect(pipe.gapCenterY).toBeGreaterThanOrEqual(PIPE_GAP_MIN_CENTER);
      expect(pipe.gapCenterY).toBeLessThanOrEqual(PIPE_GAP_MAX_CENTER);
      expect(pipe.gapCenterY - PIPE_GAP / 2).toBeGreaterThan(0);
      expect(pipe.gapCenterY + PIPE_GAP / 2).toBeLessThan(PLAYFIELD_HEIGHT);
    }
  });

  it('跟随缺口飞行的机器人可以稳定穿过管道得分', () => {
    const engine = new FlappyEngine({ seed: 7 });
    engine.start();
    let maxScore = 0;
    let frames = 0;
    while (engine.phase === 'playing' && frames < 60 * 25) {
      const next = engine.pipes.find((pipe) => pipe.x + PIPE_WIDTH > engine.bird.x - 20);
      const aim = next ? next.gapCenterY : BIRD_START_Y;
      if (engine.bird.y > aim + 30) {
        engine.flap();
      }
      engine.update(DT);
      maxScore = Math.max(maxScore, engine.score);
      frames += 1;
    }
    expect(maxScore).toBeGreaterThanOrEqual(5);
    expect(engine.phase).toBe('playing');
  });

  it('撞上管道进入 dying 阶段，坠落后结束对局', () => {
    const engine = new FlappyEngine({ seed: 3 });
    engine.start();
    // 在鸟的正前方生成一根缺口远离鸟的管道，必然相撞
    engine.spawnPipe(engine.bird.x + 6, PIPE_GAP_MAX_CENTER);

    const first = engine.update(DT);
    expect(first.some((event) => event.type === 'hit')).toBe(true);
    expect(engine.phase).toBe('dying');

    const later = collectEvents(engine, 2);
    expect(engine.phase).toBe('over');
    expect(later.some((event) => event.type === 'over')).toBe(true);
  });

  it('掉帧时按子步长推进，不会击穿管道', () => {
    const engine = new FlappyEngine({ seed: 3 });
    engine.start();
    engine.spawnPipe(engine.bird.x + 6, PIPE_GAP_MAX_CENTER);
    // 单次 update 传入 100ms，内部应拆分为多个子步并检测到碰撞
    const events = engine.update(0.1);
    expect(events.some((event) => event.type === 'hit')).toBe(true);
  });
});

describe('intersectsPipe', () => {
  const pipe = { id: 1, x: 100, gapCenterY: 200, scored: false };

  it('缺口内的判定盒不碰撞', () => {
    expect(
      intersectsPipe({ left: 110, right: 130, top: 170, bottom: 230 }, pipe),
    ).toBe(false);
  });

  it('上方管道碰撞', () => {
    expect(
      intersectsPipe({ left: 110, right: 130, top: 40, bottom: 80 }, pipe),
    ).toBe(true);
  });

  it('下方管道碰撞', () => {
    expect(
      intersectsPipe({ left: 110, right: 130, top: 300, bottom: 340 }, pipe),
    ).toBe(true);
  });

  it('水平方向完全错开时不碰撞', () => {
    expect(
      intersectsPipe({ left: 20, right: 99, top: 0, bottom: 10 }, pipe),
    ).toBe(false);
  });
});

describe('medalForScore', () => {
  it('按得分区间返回奖牌', () => {
    expect(medalForScore(0)).toBe('none');
    expect(medalForScore(9)).toBe('none');
    expect(medalForScore(10)).toBe('bronze');
    expect(medalForScore(19)).toBe('bronze');
    expect(medalForScore(20)).toBe('silver');
    expect(medalForScore(30)).toBe('gold');
    expect(medalForScore(40)).toBe('platinum');
    expect(medalForScore(99)).toBe('platinum');
  });
});
