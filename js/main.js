// 入口模块：组装各模块，持有 timer / highscore / hasSave 等运行时状态
import { state, resetState, step, setDir } from './state.js';
import { initRenderer, setupCanvas, draw, emitParticles, emitParticlesPerFrame } from './renderer.js';
import { storeGet, storeSet, storeRemove, readSave, serializeState } from './storage.js';
import { HIGHSCORE_KEY, SAVE_KEY, AUTOSAVE_INTERVAL } from './config.js';
import * as ui from './ui.js';
import { bindKeyboard, bindTouch } from './input.js';

let timer = null;
let highscore = parseInt(storeGet(HIGHSCORE_KEY) || '0', 10) || 0;
let hasSave = false;
let awaitingSave = false; // 启动时发现存档，等待用户选择“继续”或“重开”
let stepsSinceSave = 0;

ui.setHighscore(highscore);

// ---------- animation loop ----------
// 独立 rAF 循环：食物脉冲、粒子等动画不受 step 间隔影响，持续重绘
let rafId = null;
function animLoop() {
  if (!state.gameOver && !state.paused) emitParticlesPerFrame(state.snake[0]);
  draw(state);
  rafId = requestAnimationFrame(animLoop);
}

// ---------- 游戏循环控制 ----------
function startTimer() {
  clearInterval(timer);
  timer = setInterval(tick, state.speed);
}
function stopTimer() {
  clearInterval(timer);
  timer = null;
}

function tick() {
  const result = step();

  if (result.dead) {
    endGame();
    return;
  }

  ui.setScore(state.score);
  if (state.score > highscore) {
    highscore = state.score;
    storeSet(HIGHSCORE_KEY, String(highscore));
    ui.setHighscore(highscore);
  }

  // 吃到食物后若速度变化，重建定时器
  if (result.ate) startTimer();

  emitParticles(state.snake[0]);
  // 绘制统一交给 rAF 循环，这里不再重复 draw，避免每步多画一次
}

function endGame() {
  stopTimer();
  // 这一局已经结束，旧存档留着只会在下次启动时“复活”一条马上又撞死的蛇
  storeRemove(SAVE_KEY);
  hasSave = false;
  ui.showOverlay('游戏结束！得分: ' + state.score);
  ui.updateOverlayButtons({ gameOver: true, paused: false, awaitingSave: false, hasSave });
}

// ---------- 存档 ----------
function writeSave(silent = false) {
  const json = JSON.stringify(serializeState(state));
  // 写完后读回比对：某些浏览器（隐私模式/配额满/无痕）写入不抛异常但也没落盘，
  // 只靠 storeSet 的返回值会误以为保存成功
  const ok = storeSet(SAVE_KEY, json) && storeGet(SAVE_KEY) === json;
  if (!ok) {
    if (!silent) ui.showToast('保存失败：浏览器未写入存储（隐私模式或空间不足）');
    return false;
  }
  hasSave = true;
  stepsSinceSave = 0;
  return true;
}

function saveGame(silent = false) {
  if (state.gameOver) {
    if (!silent) ui.showToast('游戏已结束，无法保存');
    return;
  }
  if (!writeSave(silent)) return;
  if (!silent) {
    ui.showToast('已保存 ✓');
    refreshOverlay();
  }
}


// 把存档数据应用回运行时状态：init 与「继续上次」共用，避免两份恢复逻辑走偏
function applySave(data) {
  state.snake = data.snake;
  state.food = data.food;
  state.dir = data.dir || { x: 1, y: 0 };
  state.nextDir = data.nextDir || state.dir;

  // 存档里的方向若与蛇身实际走向相反（掉头瞬间被保存），纠正为真实走向，
  // 否则下一步会立刻撞进自己脖子导致误判死亡
  if (state.snake.length > 1) {
    const hx = state.snake[0].x - state.snake[1].x;
    const hy = state.snake[0].y - state.snake[1].y;
    if (state.dir.x === -hx && state.dir.y === -hy) {
      state.dir = { x: hx, y: hy };
      state.nextDir = state.dir;
    }
  }

  state.score = data.score || 0;
  // 钳制速度防止存档被改坏后定时器失控
  state.speed = Math.min(400, Math.max(60, data.speed || 200));
  state.gameOver = false;
  state.paused = !!data.paused;
  awaitingSave = false;
  hasSave = true;
  stepsSinceSave = 0;

  ui.setScore(state.score);
  ui.updatePauseButton(state.paused);
  if (state.paused) {
    stopTimer();
    ui.showOverlay('已读取存档（暂停中）');
  } else {
    ui.hideOverlay();
    startTimer();
  }
  refreshOverlay();
  draw(state);
}

function resumeSaved() {
  const { data } = readSave();
  if (!data) {
    ui.showToast('没有存档');
    return;
  }
  applySave(data);
  ui.showToast('已读取存档 ✓');
}

function restart() {
  // 重新开始：保留旧存档不动，当前新局不自动保存，避免覆盖旧存档
  resetState();
  stopTimer();
  stepsSinceSave = 0;
  awaitingSave = false;
  hasSave = !!storeGet(SAVE_KEY); // 旧存档仍在，只是当前局没有新存档
  ui.setScore(0);
  ui.updatePauseButton(false);
  ui.hideOverlay();
  startTimer();
  refreshOverlay();
  draw(state);
}

// ---------- 暂停 ----------
function togglePause() {
  if (state.gameOver) return;
  awaitingSave = false;
  state.paused = !state.paused;
  if (state.paused) {
    stopTimer();
    ui.showOverlay('已暂停');
  } else {
    ui.hideOverlay();
    startTimer();
  }
  ui.updatePauseButton(state.paused);
  refreshOverlay();
}

function refreshOverlay() {
  ui.updateOverlayButtons({
    gameOver: state.gameOver,
    paused: state.paused,
    awaitingSave,
    hasSave
  });
}

// ---------- 初始化 ----------
function init() {
  resetState();
  stopTimer();
  stepsSinceSave = 0;
  ui.setScore(0);
  ui.updatePauseButton(false);

  const { data, corrupt } = readSave();
  if (data) {
    // 直接读取存档并恢复游戏，无需用户手动选择
    applySave(data);
    ui.showToast('已恢复上次进度 ✓');
  } else {
    // 没有存档，正常重置开始
    awaitingSave = false;
    hasSave = false;
    ui.hideOverlay();
    startTimer();
    // 有最高分说明存储是通的，只是这一局没有存档（上次已结束或被清过）
    if (highscore > 0) ui.showToast('未找到存档，已开始新局');
  }
  if (corrupt) ui.showToast('存档损坏，已自动清除');
  refreshOverlay();
  draw(state);
}

// ---------- 退出 ----------
function exitGame() {
  // 先静默保存再结束，保证进度不丢
  if (!state.gameOver && !awaitingSave) saveGame(true);
  stopTimer();
  state.gameOver = true;
  state.paused = false;
  ui.updatePauseButton(false);
  draw(state);

  // 浏览器不允许脚本关闭用户自己打开的标签页，所以改为跳转到空白页：
  // 手机浏览器通常会直接关掉这个页面；桌面浏览器会显示空白页，手动关闭即可。
  try {
    location.replace('about:blank');
  } catch {
    ui.showOverlay('已退出游戏，进度已保存。\n得分: ' + state.score +
      '\n跳转失败，请手动关闭标签页');
    refreshOverlay();
  }
}

// ---------- auto-save ----------
// 切后台 / 关页面时自动暂停（不自动存档，避免覆盖旧存档）
function autoSaveOnHide() {
  if (state.gameOver || awaitingSave) return;
  if (!state.paused) {
    state.paused = true;
    stopTimer();
    ui.updatePauseButton(true);
    ui.showOverlay('已自动暂停');
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) autoSaveOnHide();
});
window.addEventListener('pagehide', autoSaveOnHide);

// ---------- landscape handling ----------
// 普通浏览器无法随意旋转屏幕：支持的设备在首次触摸时进入全屏并锁定横屏，
// 不支持的（iOS Safari）则显示竖屏旋转提示
const rotateTip = document.getElementById('rotateTip');
const isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

function checkOrientation() {
  const portrait = window.innerHeight > window.innerWidth;
  rotateTip.classList.toggle('show', isTouchDevice && portrait);
}

async function tryLockLandscape() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
      await screen.orientation.lock('landscape');
    }
  } catch {
    // 不支持就忽略，由竖屏提示兜底
  }
}

// ---------- wiring ----------
const canvas = document.getElementById('game');
initRenderer(canvas);

bindKeyboard({ setDir, togglePause });
bindTouch({ canvas, setDir });

ui.closeMenuOnOutsideClick();
document.getElementById('btnPause').addEventListener('click', togglePause);
document.getElementById('btnSave').addEventListener('click', () => saveGame());
document.getElementById('btnExit').addEventListener('click', exitGame);
document.getElementById('btnContinue').addEventListener('click', togglePause);
document.getElementById('btnResume').addEventListener('click', resumeSaved);
document.getElementById('btnRestart').addEventListener('click', restart);
document.getElementById('btnOverlaySave').addEventListener('click', () => saveGame());

window.addEventListener('resize', () => { setupCanvas(); }); // rAF 循环会自动重绘，无需手动 draw
window.addEventListener('orientationchange', checkOrientation);
document.addEventListener('touchstart', tryLockLandscape, { once: true, passive: true });

setupCanvas();
checkOrientation();
init();
animLoop(); // 启动持续重绘循环（食物/粒子动画）
