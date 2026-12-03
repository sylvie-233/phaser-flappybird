import type { MouseEvent } from 'react';

/**
 * 包装按钮点击：先主动失焦，再执行动作。
 *
 * 按钮被点击后会保持 focus，此时按空格 / 回车会被浏览器解释为「再次点击按钮」，
 * 抢占游戏内的拍翅 / 开始快捷键。统一在点击后 blur，让键盘操作始终交给 Phaser 输入层。
 */
export function press(action: () => void) {
  return (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    action();
  };
}
