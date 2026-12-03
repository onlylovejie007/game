// 输入模块：键盘 + 触控虚拟摇杆。只调用传入的回调（setDir / togglePause），不持有游戏状态
import { PAD_SIZE, PAD_RADIUS, DEAD_ZONE, PAD_IDLE_MS } from './config.js';

export function bindKeyboard({ setDir, togglePause }) {
  document.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();

    // 焦点在按钮上时，空格交给按钮本身处理（避免重复触发）
    if ((key === ' ' || key === 'p') && e.target.tagName === 'BUTTON') return;

    if (key === ' ' || key === 'p') {
      togglePause();
      e.preventDefault();
      return;
    }

    let newDir = null;
    if (key === 'arrowup' || key === 'w') newDir = { x: 0, y: -1 };
    else if (key === 'arrowdown' || key === 's') newDir = { x: 0, y: 1 };
    else if (key === 'arrowleft' || key === 'a') newDir = { x: -1, y: 0 };
    else if (key === 'arrowright' || key === 'd') newDir = { x: 1, y: 0 };

    if (newDir) {
      setDir(newDir);
      e.preventDefault();
    }
  });
}

// 触控控制：手指按下处唤出摇杆，拖动摇杆手柄实时转向（手机用）
export function bindTouch({ canvas, setDir }) {
  const pad = document.getElementById('pad');
  const knob = document.getElementById('knob');
  let touchActive = false;
  let padHideTimer = null;

  function showPad() {
    pad.classList.add('show');
    clearTimeout(padHideTimer);
    // 松手后闲置一段时间自动淡出；若期间又按下则不隐藏
    padHideTimer = setTimeout(() => {
      if (!touchActive) pad.classList.remove('show');
    }, PAD_IDLE_MS);
  }

  // 摇杆中心限制在视口内，避免贴边时圆盘被裁掉
  function placePad(x, y) {
    const half = PAD_SIZE / 2;
    const cx = Math.min(Math.max(x, half), window.innerWidth - half);
    const cy = Math.min(Math.max(y, half), window.innerHeight - half);
    pad.style.left = (cx - half) + 'px';
    pad.style.top = (cy - half) + 'px';
    knob.style.transform = 'translate(0, 0)';
    showPad();
  }

  function padCenter() {
    const r = pad.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }

  // 把拖拽向量归为四方向之一（取绝对值较大的轴）
  function dirFromVector(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) {
      return { x: dx > 0 ? 1 : -1, y: 0 };
    }
    return { x: 0, y: dy > 0 ? 1 : -1 };
  }

  function updatePadAt(x, y) {
    const { cx, cy } = padCenter();
    let dx = x - cx;
    let dy = y - cy;

    const len = Math.hypot(dx, dy);
    if (len > PAD_RADIUS) {
      dx = dx / len * PAD_RADIUS;
      dy = dy / len * PAD_RADIUS;
    }

    knob.style.transform = `translate(${dx}px, ${dy}px)`;

    if (len < DEAD_ZONE) return; // 死区内不改变方向
    setDir(dirFromVector(dx, dy));
  }

  function endTouch() {
    touchActive = false;
    knob.style.transform = 'translate(0, 0)';
    showPad();
  }

  canvas.addEventListener('touchstart', e => {
    const t = e.touches[0];
    touchActive = true;
    placePad(t.clientX, t.clientY);
  }, { passive: true });

  canvas.addEventListener('touchmove', e => {
    e.preventDefault(); // 阻止页面滚动
    if (!touchActive) return;
    const t = e.touches[0];
    updatePadAt(t.clientX, t.clientY);
  }, { passive: false });

  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);
}
