// 游戏常量与调色板：所有模块从这里导入，改数值只动这一个文件
export const CELL = 20;          // 每格大小（逻辑坐标）
export const COLS = 20;          // 20 列
export const ROWS = 20;          // 20 行
export const LOGICAL_W = COLS * CELL; // 逻辑画布尺寸，绘制始终按这套坐标
export const LOGICAL_H = ROWS * CELL;

export const START_SPEED = 200;  // 初始每步间隔（毫秒）
export const MIN_SPEED = 80;     // 最快允许间隔
export const SPEED_STEP = 2;     // 每次吃到食物减少的间隔
export const SCORE_PER_FOOD = 10;

// 存档相关
export const SAVE_KEY = 'snakeSave';
export const HIGHSCORE_KEY = 'snakeHigh';
export const SAVE_VERSION = 1;   // 存档格式版本，结构变了就升版本号，旧档自动作废
export const AUTOSAVE_INTERVAL = 10; // 每走 N 步静默自动保存一次

// 虚拟摇杆
export const PAD_SIZE = 150;     // 圆盘直径（与 CSS 中宽高保持一致）
export const PAD_RADIUS = 52;    // 手柄可移动的最大半径
export const DEAD_ZONE = 12;     // 死区：小于这个距离不改变方向
export const PAD_IDLE_MS = 1500; // 松手后摇杆多久自动淡出

// ========== dragon palette ========== 像素蛟龙配色
export const DC = {
  head: '#ff6b35', headDark: '#cc4a1e', eye: '#ffd700', pupil: '#1a0a00',
  scaleBase: '#2d8b5f', scaleAlt: '#1a6b45', belly: '#f0e6d3',
  whisker: '#ffaa33', fin: '#4ecdc4',
};
