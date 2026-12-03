/**
 * 游戏世界常量。
 * 所有数值以「设计分辨率」288x512（经典 Flappy Bird 比例）为单位，
 * Phaser 画布通过 Scale.FIT 整体缩放，逻辑层不感知真实屏幕尺寸。
 */

/** 设计分辨率（逻辑像素） */
export const GAME_WIDTH = 288;
export const GAME_HEIGHT = 512;

/** 地面高度（画在逻辑区底部） */
export const GROUND_HEIGHT = 96;

/** 可飞行区域高度（地面以上） */
export const PLAYFIELD_HEIGHT = GAME_HEIGHT - GROUND_HEIGHT;

/** 小鸟中心点 x（固定在画面左侧） */
export const BIRD_X = 86;

/** 小鸟精灵尺寸（像素矩阵 17x12，按 2 倍绘制） */
export const BIRD_WIDTH = 34;
export const BIRD_HEIGHT = 24;

/**
 * 小鸟判定盒内缩量：比精灵小一圈，给玩家少量容错（经典做法）。
 */
export const BIRD_HITBOX_INSET_X = 5;
export const BIRD_HITBOX_INSET_Y = 3;

/** 小鸟出生位置（可飞行区域竖直居中偏上） */
export const BIRD_START_Y = PLAYFIELD_HEIGHT / 2 - 20;

/** 物理（单位：px、px/s、px/s²） */
export const GRAVITY = 1350;
export const FLAP_VELOCITY = -400;
export const MAX_FALL_SPEED = 620;

/** 死亡坠落阶段使用更大的重力，让节奏更干脆 */
export const DIE_GRAVITY = 1800;

/** 管道尺寸与运动 */
export const PIPE_WIDTH = 52;
export const PIPE_CAP_HEIGHT = 26;
/** 管帽比管身左右各宽出的像素 */
export const PIPE_CAP_OVERHANG = 3;
/** 上下管道之间的缺口高度 */
export const PIPE_GAP = 112;
/** 管道向左移动速度 */
export const PIPE_SPEED = 110;
/** 相邻管道（左边缘）的水平间距 */
export const PIPE_SPACING = 172;

/** 缺口中心的允许范围：上下各留 64px，玩家有足够反应空间 */
export const PIPE_GAP_MIN_CENTER = PIPE_GAP / 2 + 64;
export const PIPE_GAP_MAX_CENTER = PLAYFIELD_HEIGHT - PIPE_GAP / 2 - 64;

/** 首根管道生成位置（屏幕右缘外） */
export const FIRST_PIPE_X = GAME_WIDTH + 64;

/** 单步最大时长（秒）：防止切换标签页/卡顿后小鸟瞬移穿过管道 */
export const MAX_STEP = 1 / 30;

/** 单次 update 允许推进的最大时长（秒） */
export const MAX_FRAME = 0.1;
