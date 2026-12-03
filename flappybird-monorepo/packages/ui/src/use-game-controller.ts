import { useSyncExternalStore } from 'react';

import type { GameController, GameUiState } from '@flappy/types';

/**
 * 订阅 GameController 的状态快照。
 * GameBridge 每次状态变化都会创建新的不可变快照，保证 React 正确重渲染。
 */
export function useGameController(controller: GameController): GameUiState {
  return useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);
}
