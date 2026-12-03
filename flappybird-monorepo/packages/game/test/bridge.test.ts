import type { GameCommand } from '@flappy/types';
import { describe, expect, it } from 'vitest';

import { GameBridge } from '../src/bridge';

/** 内存版存储：只实现 GameBridge 需要的 getItem / setItem */
class MemoryStorage {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }

  seed(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function setup(storage: MemoryStorage = new MemoryStorage()) {
  const bridge = new GameBridge({ storage });
  const commands: GameCommand[] = [];
  let notifications = 0;
  bridge.onCommand((command) => {
    commands.push(command);
  });
  bridge.subscribe(() => {
    notifications += 1;
  });
  return { bridge, commands, storage, notifications: () => notifications };
}

describe('GameBridge', () => {
  it('初始状态为待机，快照不可变', () => {
    const { bridge } = setup();
    expect(bridge.getState()).toEqual({
      phase: 'idle',
      score: 0,
      best: 0,
      isNewBest: false,
      muted: false,
    });
    expect(Object.isFrozen(bridge.getState())).toBe(true);
  });

  it('启动时读取已保存的最高分与静音状态，损坏数据回退为默认值', () => {
    const storage = new MemoryStorage();
    storage.seed('flappy.best-score', '12');
    storage.seed('flappy.muted', '1');
    const { bridge } = setup(storage);
    expect(bridge.getState().best).toBe(12);
    expect(bridge.getState().muted).toBe(true);

    const corrupt = new MemoryStorage();
    corrupt.seed('flappy.best-score', 'not-a-number');
    const { bridge: fallback } = setup(corrupt);
    expect(fallback.getState().best).toBe(0);
  });

  it('start 进入游玩并下发 start 命令，重复调用被忽略', () => {
    const { bridge, commands } = setup();
    bridge.start();
    expect(bridge.getState().phase).toBe('playing');
    expect(commands).toEqual([{ type: 'start' }]);

    bridge.start();
    expect(commands).toHaveLength(1);
  });

  it('flap 仅在游玩阶段下发命令', () => {
    const { bridge, commands } = setup();
    bridge.flap();
    expect(commands).toHaveLength(0);

    bridge.start();
    commands.length = 0;
    bridge.flap();
    expect(commands).toEqual([{ type: 'flap' }]);
  });

  it('暂停 / 继续往返并下发对应命令，待机阶段忽略', () => {
    const { bridge, commands } = setup();
    bridge.togglePause();
    expect(commands).toHaveLength(0);

    bridge.start();
    commands.length = 0;
    bridge.togglePause();
    expect(bridge.getState().phase).toBe('paused');
    expect(commands).toEqual([{ type: 'pause' }]);

    bridge.togglePause();
    expect(bridge.getState().phase).toBe('playing');
    expect(commands).toEqual([{ type: 'pause' }, { type: 'resume' }]);
  });

  it('restart 只允许在结算或暂停时重开', () => {
    const { bridge, commands } = setup();
    bridge.restart();
    expect(commands).toHaveLength(0);

    bridge.start();
    bridge.finish(3);
    commands.length = 0;
    bridge.restart();
    expect(bridge.getState().phase).toBe('playing');
    expect(bridge.getState().score).toBe(0);
    expect(commands).toEqual([{ type: 'restart' }]);
  });

  it('backToIdle 从结算返回待机并清空本局分数', () => {
    const { bridge } = setup();
    bridge.start();
    bridge.finish(6);
    bridge.backToIdle();
    expect(bridge.getState().phase).toBe('idle');
    expect(bridge.getState().score).toBe(0);
  });

  it('finish 记录最高分、标记新纪录并持久化', () => {
    const { bridge, storage } = setup();
    bridge.start();
    bridge.setScore(5);
    bridge.finish(5);
    expect(bridge.getState()).toMatchObject({
      phase: 'gameover',
      score: 5,
      best: 5,
      isNewBest: true,
    });
    expect(storage.getItem('flappy.best-score')).toBe('5');
  });

  it('低于历史最高分不覆盖，0 分不算新纪录', () => {
    const storage = new MemoryStorage();
    storage.seed('flappy.best-score', '8');
    const { bridge } = setup(storage);

    bridge.start();
    bridge.finish(3);
    expect(bridge.getState().best).toBe(8);
    expect(bridge.getState().isNewBest).toBe(false);

    bridge.restart();
    bridge.finish(0);
    expect(bridge.getState().best).toBe(8);
    expect(bridge.getState().isNewBest).toBe(false);
  });

  it('静音切换会持久化并下发 set-muted 命令', () => {
    const { bridge, storage, commands } = setup();
    bridge.toggleMute();
    expect(bridge.getState().muted).toBe(true);
    expect(storage.getItem('flappy.muted')).toBe('1');
    expect(commands).toEqual([{ type: 'set-muted', muted: true }]);

    bridge.toggleMute();
    expect(bridge.getState().muted).toBe(false);
    expect(storage.getItem('flappy.muted')).toBe('0');
    expect(commands.at(-1)).toEqual({ type: 'set-muted', muted: false });
  });

  it('setScore 相同分数不产生新快照与通知', () => {
    const { bridge, notifications } = setup();
    bridge.start();
    const before = notifications();
    bridge.setScore(2);
    bridge.setScore(2);
    expect(notifications() - before).toBe(1);
    expect(bridge.getState().score).toBe(2);
  });

  it('存储抛异常时不影响游戏流程', () => {
    const broken = {
      getItem(): string | null {
        throw new Error('storage blocked');
      },
      setItem(): void {
        throw new Error('storage blocked');
      },
    };
    const bridge = new GameBridge({ storage: broken });
    expect(bridge.getState().best).toBe(0);

    bridge.start();
    bridge.finish(4);
    expect(bridge.getState().best).toBe(4);
    bridge.toggleMute();
    expect(bridge.getState().muted).toBe(true);
  });
});
