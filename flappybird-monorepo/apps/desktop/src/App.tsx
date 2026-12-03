import { useEffect, useRef, useState } from 'react';

import { GameBridge, createFlappyGame } from '@flappy/game';
import { GameOverlay, useGameController } from '@flappy/ui';

/**
 * 桌面端应用外壳。
 * 与 Web 端保持同一套组合方式：Phaser 画布 + React 覆盖层 + GameBridge。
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
