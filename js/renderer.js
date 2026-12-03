// 渲染模块：画布尺寸适配、棋盘背景、蛇身/龙头/食物/粒子。只读 state，不改它
import { CELL, COLS, ROWS, LOGICAL_W, LOGICAL_H, DC } from './config.js';

let canvas, ctx;
let scaleX = 1, scaleY = 1, offsetX = 0, offsetY = 0;
let particles = [];
const MAX_PARTICLES = 120; // 粒子上限，防止蛇很长时堆积拖慢绘制
// 预渲染的棋盘背景（含网格线）：只在尺寸变化时重画一次，每帧直接 drawImage
let gridCanvas = null;

export function initRenderer(cv) {
  canvas = cv;
  ctx = cv.getContext('2d');
}

// 按实际显示尺寸 × devicePixelRatio 重建后备缓冲，避免手机上蛇身发糊。
// 棋盘是正方形：取短边作为缩放基准（等比），长边方向居中留黑边，
// 保证蛇格永远是正方形、棋盘比例正确。
export function setupCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);

  // 统一缩放系数：以短边为基准，长边富余部分留作居中黑边
  const scale = (Math.min(w, h) * dpr) / LOGICAL_W;
  scaleX = scale;
  scaleY = scale;
  offsetX = (canvas.width - LOGICAL_W * scale) / 2;
  offsetY = (canvas.height - LOGICAL_H * scale) / 2;

  buildGrid();
}

// 预渲染棋盘背景 + 网格线到离屏 canvas（按物理像素画，避免缩放后线条发糊）
function buildGrid() {
  gridCanvas = document.createElement('canvas');
  gridCanvas.width = canvas.width;
  gridCanvas.height = canvas.height;
  const g = gridCanvas.getContext('2d');
  g.fillStyle = '#0a0a14';
  g.fillRect(0, 0, canvas.width, canvas.height);

  g.setTransform(scaleX, 0, 0, scaleY, offsetX, offsetY);
  g.fillStyle = '#0a0a14';
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  g.strokeStyle = 'rgba(255,215,0,0.03)';
  g.lineWidth = 1;
  for (let i = 0; i <= COLS; i++) {
    g.beginPath(); g.moveTo(i * CELL, 0); g.lineTo(i * CELL, LOGICAL_H); g.stroke();
  }
  for (let j = 0; j <= ROWS; j++) {
    g.beginPath(); g.moveTo(0, j * CELL); g.lineTo(LOGICAL_W, j * CELL); g.stroke();
  }
}

// ---------- particle system ---------- 龙头后的金色火星粒子
export function emitParticles(head) {
  if (particles.length >= MAX_PARTICLES) return;
  for (let i = 0; i < 2; i++) {
    particles.push({
      x: head.x * CELL + CELL / 2 + (Math.random() - 0.5) * 10,
      y: head.y * CELL + CELL / 2 + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 1.2,
      life: 1, decay: 0.04 + Math.random() * 0.03,
      color: Math.random() > 0.5 ? '#ffd700' : '#ff6b35',
      size: 2 + Math.random() * 2,
    });
  }
}

// 每帧少量发射，保证粒子持续可见（不受 step 间隔影响）
export function emitParticlesPerFrame(head) {
  if (particles.length >= MAX_PARTICLES) return;
  particles.push({
    x: head.x * CELL + CELL / 2 + (Math.random() - 0.5) * 8,
    y: head.y * CELL + CELL / 2 + (Math.random() - 0.5) * 8,
    vx: (Math.random() - 0.5) * 1.0, vy: (Math.random() - 0.5) * 1.0,
    life: 1, decay: 0.02 + Math.random() * 0.02,
    color: Math.random() > 0.5 ? '#ffd700' : '#ff6b35',
    size: 2 + Math.random() * 2,
  });
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy; p.life -= p.decay;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = p.life * 0.6;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// ---------- pearl food ---------- 发光珍珠食物
// 渐变对象缓存：只在食物位置变化时重建，避免每帧 createRadialGradient
let foodGrad = null, foodGradX = -1, foodGradY = -1;
function drawFood(food) {
  const cx = food.x * CELL + CELL / 2, cy = food.y * CELL + CELL / 2;
  const r = CELL / 2 - 1;
  const t = Date.now() / 600;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);

  ctx.fillStyle = 'rgba(255,215,0,0.15)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 4 + pulse * 2, 0, Math.PI * 2); ctx.fill();

  if (foodGradX !== cx || foodGradY !== cy) {
    foodGrad = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, r);
    foodGrad.addColorStop(0, '#fff8e0');
    foodGrad.addColorStop(0.4, '#ffd700');
    foodGrad.addColorStop(1, '#b8860b');
    foodGradX = cx; foodGradY = cy;
  }
  ctx.fillStyle = foodGrad;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.25, 0, Math.PI * 2); ctx.fill();

  // 像素十字闪光
  ctx.fillStyle = 'rgba(255,215,0,0.6)';
  const s = 2;
  ctx.fillRect(cx - s, cy - r - 2, s * 2, s);
  ctx.fillRect(cx - s, cy + r + 2, s * 2, s);
  ctx.fillRect(cx - r - 2, cy - s, s, s * 2);
  ctx.fillRect(cx + r + 2, cy - s, s, s * 2);
}

// ---------- dragon body segment ----------
function drawBody(seg, index, totalLen) {
  const x = seg.x * CELL, y = seg.y * CELL;
  const t = Date.now() / 400;
  const isEven = (index + Math.floor(t)) % 2 === 0;
  const baseColor = isEven ? DC.scaleBase : DC.scaleAlt;

  // taper: smaller toward tail
  const ratio = index / totalLen;
  const size = CELL - 2 - ratio * 4;
  const offset = (CELL - size) / 2;

  // 主体
  ctx.fillStyle = baseColor;
  ctx.fillRect(x + offset, y + offset, size, size);

  // belly stripe
  ctx.fillStyle = DC.belly;
  ctx.fillRect(x + offset + 2, y + CELL / 2 - 1, size - 4, 3);

  // sparse scale dots (even segments only)
  if (isEven) {
    ctx.fillStyle = '#1a5c38';
    ctx.fillRect(x + offset + 2, y + offset + 2, 2, 2);
    ctx.fillRect(x + size - 4, y + CELL / 2 + 2, 2, 2);
  }

  // top highlight
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + offset + 1, y + offset, size - 2, 2);

  // tail fins
  if (index > totalLen * 0.75) {
    const finAlpha = (index / totalLen - 0.75) * 4;
    ctx.fillStyle = `rgba(78,205,196,${finAlpha * 0.6})`;
    ctx.fillRect(x + offset - 2, y + CELL / 2 - 3, 4, 6);
    ctx.fillRect(x + size + offset - 2, y + CELL / 2 - 3, 4, 6);
  }

  // golden rim glow near head
  if (index < totalLen * 0.2) {
    ctx.strokeStyle = `rgba(255,170,51,${0.4 - index / totalLen * 0.3})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + offset, y + offset, size, size);
  }
}

// ---------- dragon head ----------
function drawHead(head, dir) {
  const x = head.x * CELL, y = head.y * CELL;
  const t = Date.now() / 300;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2);

  // glow halo
  ctx.fillStyle = `rgba(255,107,53,${0.1 + pulse * 0.08})`;
  ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, CELL + 4, 0, Math.PI * 2); ctx.fill();

  // head body
  ctx.fillStyle = DC.head;
  ctx.fillRect(x, y, CELL, CELL);
  ctx.fillStyle = DC.headDark;
  ctx.fillRect(x, y, CELL, 4);

  // eyes positioned by direction
  let e1x, e1y, e2x, e2y;
  if (dir.x === 1) { e1x = x + CELL - 5; e1y = y + 4; e2x = x + CELL - 5; e2y = y + CELL - 4; }
  else if (dir.x === -1) { e1x = x + 5; e1y = y + 4; e2x = x + 5; e2y = y + CELL - 4; }
  else if (dir.y === -1) { e1x = x + 4; e1y = y + 3; e2x = x + CELL - 4; e2y = y + 3; }
  else { e1x = x + 4; e1y = y + CELL - 3; e2x = x + CELL - 4; e2y = y + CELL - 3; }

  ctx.fillStyle = DC.eye;
  ctx.beginPath(); ctx.arc(e1x, e1y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(e2x, e2y, 3, 0, Math.PI * 2); ctx.fill();

  // pupils
  const po = dir.x + dir.y;
  ctx.fillStyle = DC.pupil;
  ctx.beginPath(); ctx.arc(e1x + po, e1y + po, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(e2x + po, e2y + po, 1.5, 0, Math.PI * 2); ctx.fill();

  // whiskers (animated gold lines)
  ctx.strokeStyle = DC.whisker; ctx.lineWidth = 2; ctx.lineCap = 'round';
  const wl = 6 + pulse * 3;
  if (dir.x === 1) {
    ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(x - wl, y + 2 + Math.sin(t * 4) * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + CELL - 5); ctx.lineTo(x - wl, y + CELL - 2 + Math.cos(t * 3) * 2); ctx.stroke();
  } else if (dir.x === -1) {
    ctx.beginPath(); ctx.moveTo(x + CELL, y + 5); ctx.lineTo(x + CELL + wl, y + 2 + Math.sin(t * 4) * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + CELL, y + CELL - 5); ctx.lineTo(x + CELL + wl, y + CELL - 2 + Math.cos(t * 3) * 2); ctx.stroke();
  } else if (dir.y === -1) {
    ctx.beginPath(); ctx.moveTo(x + 5, y + CELL); ctx.lineTo(x + 2 + Math.sin(t * 4) * 2, y + CELL + wl); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + CELL - 5, y + CELL); ctx.lineTo(x + CELL - 2 + Math.cos(t * 3) * 2, y + CELL + wl); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.lineTo(x + 2 + Math.sin(t * 4) * 2, y - wl); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + CELL - 5, y); ctx.lineTo(x + CELL - 2 + Math.cos(t * 3) * 2, y - wl); ctx.stroke();
  }

  // horns
  ctx.fillStyle = DC.whisker;
  if (dir.x === 1 || dir.x === -1) {
    ctx.fillRect(x + 4, y - 3, 3, 3);
    ctx.fillRect(x + CELL - 7, y - 3, 3, 3);
  } else {
    ctx.fillRect(x - 3, y + 4, 3, 3);
    ctx.fillRect(x - 3, y + CELL - 7, 3, 3);
  }

  // mouth dark pixels
  ctx.fillStyle = '#8b2500';
  if (dir.x === 1) ctx.fillRect(x + CELL - 4, y + CELL / 2 - 2, 4, 4);
  else if (dir.x === -1) ctx.fillRect(x, y + CELL / 2 - 2, 4, 4);
  else if (dir.y === -1) ctx.fillRect(x + CELL / 2 - 2, y, 4, 4);
  else ctx.fillRect(x + CELL / 2 - 2, y + CELL - 4, 4, 4);

  // nostrils
  ctx.fillStyle = '#3a1500';
  ctx.fillRect(x + 3, y + 6, 2, 2);
  ctx.fillRect(x + CELL - 5, y + 6, 2, 2);
}

// 主绘制入口：传入当前 state（由 main.js 持有），渲染一帧
export function draw(state) {
  if (!state.snake.length || !state.food) return;

  // 每帧背景直接贴预渲染的离屏 canvas，省去重画 40 条网格线
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (gridCanvas) {
    ctx.drawImage(gridCanvas, 0, 0);
  } else {
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // 恢复棋盘变换矩阵
  ctx.setTransform(scaleX, 0, 0, scaleY, offsetX, offsetY);

  drawFood(state.food);
  updateParticles();

  const totalLen = state.snake.length;
  for (let i = totalLen - 1; i >= 1; i--) {
    drawBody(state.snake[i], i, totalLen);
  }
  drawHead(state.snake[0], state.dir);
  drawParticles();
}
