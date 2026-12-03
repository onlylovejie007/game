// localStorage 封装 + 存档校验：读写失败（隐私模式/配额）不抛异常，只返回结果
import { SAVE_KEY, SAVE_VERSION, COLS, ROWS } from './config.js';

export function storeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function storeSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
export function storeRemove(key) {
  try { localStorage.removeItem(key); } catch { /* 忽略 */ }
}

// 方向必须是单位向量（整数且曼哈顿长度为 1）；null 视为合法（读取方会兜底）
function validDir(d) {
  return !d || (Number.isInteger(d.x) && Number.isInteger(d.y) &&
    Math.abs(d.x) + Math.abs(d.y) === 1);
}

// 校验一份存档数据是否可用；返回 true/false，不抛异常
export function validateSave(data) {
  if (!data || data.version !== SAVE_VERSION) return false;
  if (!Array.isArray(data.snake) || data.snake.length === 0) return false;
  if (data.snake.some(s =>
    !Number.isInteger(s.x) || !Number.isInteger(s.y) ||
    s.x < 0 || s.x >= COLS || s.y < 0 || s.y >= ROWS)) return false;
  // 蛇身不能自相交（存档被改坏时会出现这种状态）
  const seen = new Set(data.snake.map(s => s.x + ',' + s.y));
  if (seen.size !== data.snake.length) return false;
  if (!Number.isInteger(data.food?.x) || !Number.isInteger(data.food?.y) ||
      data.food.x < 0 || data.food.x >= COLS ||
      data.food.y < 0 || data.food.y >= ROWS) return false;
  if (seen.has(data.food.x + ',' + data.food.y)) return false;
  if (!validDir(data.dir) || !validDir(data.nextDir)) return false;
  return true;
}

// 存档摘要文本：长度/得分/保存时间，用于覆盖层提示
export function saveSummary(data) {
  const parts = ['长度 ' + data.snake.length + ' 格，得分 ' + (data.score || 0)];
  if (Number.isInteger(data.savedAt)) {
    const mins = Math.round((Date.now() - data.savedAt) / 60000);
    if (mins < 1) parts.push('刚刚保存');
    else if (mins < 60) parts.push(mins + ' 分钟前保存');
    else parts.push(new Date(data.savedAt).toLocaleString());
  }
  return parts.join('，');
}

// 把当前状态序列化为存档对象（纯函数，不碰 localStorage）
export function serializeState(state) {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    snake: state.snake,
    food: state.food,
    dir: state.dir,
    nextDir: state.nextDir,
    score: state.score,
    speed: state.speed,
    paused: state.paused
  };
}

// 读取并校验存档；坏档自动删除并返回 { data: null, corrupt: true/false }
export function readSave() {
  const raw = storeGet(SAVE_KEY);
  if (!raw) return { data: null, corrupt: false };
  try {
    const data = JSON.parse(raw);
    if (validateSave(data)) return { data, corrupt: false };
    storeRemove(SAVE_KEY);
    return { data: null, corrupt: false }; // 版本不符等：静默作废
  } catch {
    storeRemove(SAVE_KEY);
    return { data: null, corrupt: true }; // JSON 解析失败：提示用户
  }
}
