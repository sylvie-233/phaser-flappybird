import { useEffect, useRef, useState } from 'react';

import { GameBridge, createFlappyGame } from '@flappy/game';
import { GameOverlay, useGameController } from '@flappy/ui';

/**
 * 应用外壳：
 * - Phaser 画布负责游戏世界（场景、物理表现、音效）
 * - React 覆盖层负责 UI（开始/暂停/结算面板、HUD）
 * - 二者通过 GameBridge 通信（见 @flappy/game 的 bridge.ts）
 */
export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [bridge] = useState(() => new GameBridge());

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    const game = createFlappyGame(container, bridge);
    return () => {
      game.destroy(true);
    };
  }, [bridge]);

  const state = useGameController(bridge);

  return (
    <div className="flappy-stage">
      <div className="flappy-canvas" ref={containerRef} />
      <GameOverlay state={state} controller={bridge} />
    </div>
  );
}
