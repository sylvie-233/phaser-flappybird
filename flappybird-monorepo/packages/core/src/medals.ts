import type { MedalTier } from '@flappy/types';

/** 各奖牌的最低得分线 */
export const MEDAL_THRESHOLDS: Readonly<Record<Exclude<MedalTier, 'none'>, number>> = {
  bronze: 10,
  silver: 20,
  gold: 30,
  platinum: 40,
};

/** 按本局得分计算奖牌等级 */
export function medalForScore(score: number): MedalTier {
  if (score >= MEDAL_THRESHOLDS.platinum) {
    return 'platinum';
  }
  if (score >= MEDAL_THRESHOLDS.gold) {
    return 'gold';
  }
  if (score >= MEDAL_THRESHOLDS.silver) {
    return 'silver';
  }
  if (score >= MEDAL_THRESHOLDS.bronze) {
    return 'bronze';
  }
  return 'none';
}
