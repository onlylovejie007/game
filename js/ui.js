// UI 模块：HUD、覆盖层（暂停/结束/存档选择）、菜单按钮、toast。只操作 DOM，不含游戏逻辑
import { saveSummary } from './storage.js';

const $ = id => document.getElementById(id);

let toastTimer = null;

export function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 1500);
}

export function setScore(score) { $('score').textContent = score; }
export function setHighscore(hs) { $('highscore').textContent = hs; }

export function updatePauseButton(paused) {
  const btn = $('btnPause');
  btn.textContent = paused ? '▶ Continue' : '⏸ Pause';
  btn.classList.toggle('paused', paused);
}

// 覆盖层按钮显隐规则：
//   gameOver     -> 只有 Restart / （若有存档）Resume
//   awaitingSave -> Continue 隐藏，显示 Resume / Restart
//   paused       -> Continue + Restart + OverlaySave（有存档时再加 Resume）
export function updateOverlayButtons({ gameOver, paused, awaitingSave, hasSave }) {
  $('btnContinue').style.display = (gameOver || awaitingSave) ? 'none' : 'inline-block';
  $('btnResume').style.display = hasSave ? 'inline-block' : 'none';
  $('btnRestart').style.display = (gameOver || paused || awaitingSave) ? 'inline-block' : 'none';
  // 覆盖层保存按钮：仅在暂停时显示，游戏结束或等待选择时隐藏
  $('btnOverlaySave').style.display = paused ? 'inline-block' : 'none';
}

export function showOverlay(text) {
  $('overlayText').textContent = text;
  $('overlay').style.display = 'block';
}

export function hideOverlay() {
  $('overlay').style.display = 'none';
}

// ---------- collapsible menu ----------
export function toggleMenu() {
  $('toolbar').classList.toggle('open');
}

// 点击菜单以外的地方收起菜单
export function closeMenuOnOutsideClick() {
  document.addEventListener('click', e => {
    const tb = $('toolbar');
    if (!tb.contains(e.target)) tb.classList.remove('open');
  });
}

export function summaryText(saved) { return saveSummary(saved); }
