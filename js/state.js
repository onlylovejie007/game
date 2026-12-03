// 游戏状态与核心逻辑：纯数据操作，不碰 DOM、不做绘制
import { COLS, ROWS, START_SPEED, MIN_SPEED, SPEED_STEP, SCORE_PER_FOOD } from './config.js';

export const state = {
  snake: [],
  food: null,
  dir: { x: 1, y: 0 },
  nextDir: { x: 1, y: 0 },
  score: 0,
  speed: START_SPEED,
  gameOver: false,
  paused: false,
};

// 重置为初始状态（蛇头朝右，长度 3）
export function resetState() {
  state.snake = [
    { x: 10, y: 10 },
    { x: 9,  y: 10 },
    { x: 8,  y: 10 }
  ];
  state.dir = { x: 1, y: 0 };
  state.nextDir = { x: 1, y: 0 };
  state.score = 0;
  state.speed = START_SPEED;
  state.gameOver = false;
  state.paused = false;
  placeFood();
}

// 随机放食物，避开蛇身
export function placeFood() {
  do {
    state.food = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS)
    };
  } while (state.snake.some(s => s.x === state.food.x && s.y === state.food.y));
}

// 设置方向：禁止直接掉头（与当前方向相反的输入被忽略）
export function setDir(newDir) {
  if (state.paused || state.gameOver) return;
  if (newDir.x !== -state.dir.x || newDir.y !== -state.dir.y) {
    state.nextDir = newDir;
  }
}

// 走一步。返回事件对象，由调用方（main.js）决定如何更新 UI / 定时器
//   ate: 是否吃到食物；dead: 是否撞到自己
export function step() {
  state.dir = state.nextDir;
  const head = { x: state.snake[0].x + state.dir.x, y: state.snake[0].y + state.dir.y };

  // 穿墙：从反方向出来
  head.x = (head.x + COLS) % COLS;
  head.y = (head.y + ROWS) % ROWS;

  // 撞到自己 -> 游戏结束
  if (state.snake.some(s => s.x === head.x && s.y === head.y)) {
    state.gameOver = true;
    return { ate: false, dead: true };
  }

  state.snake.unshift(head);

  const ate = head.x === state.food.x && head.y === state.food.y;
  if (ate) {
    state.score += SCORE_PER_FOOD;
    placeFood();
    if (state.speed > MIN_SPEED) state.speed -= SPEED_STEP;
  } else {
    state.snake.pop(); // 没吃到食物则去掉尾巴
  }

  return { ate, dead: false };
}
