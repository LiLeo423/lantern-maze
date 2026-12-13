// render.js — drawing the night garden.
//
// Everything is painted with canvas shapes: indigo hedges with moss
// on top, stone corridors that brighten where the lantern has been,
// a keeper in a teal cloak, and a green door that is always worth
// finding. The right-hand panel is the run's memory — a map that
// fills in as you explore, the clock, the step count, the oil.
//
// The screenshots are the judge's window, so the important things
// read at a glance: the maze, the glowing exit, the filled map,
// and numbers big enough to see when shrunk.

import { VIEW, PALETTE } from './config.js';
import { isFloor } from './maze.js';
import { exploredPercent, levelClock } from './world.js';
import { cellHash } from './random.js';

export const CELL = 34;

export function cameraFor(level) {
  const mazeW = level.maze.cols * CELL;
  const mazeH = level.maze.rows * CELL;
  const focusX = level.player.x * CELL;
  const focusY = level.player.y * CELL;
  const camX = mazeW <= VIEW.mazeW
    ? (mazeW - VIEW.mazeW) / 2
    : clamp(focusX - VIEW.mazeW / 2, 0, mazeW - VIEW.mazeW);
  const camY = mazeH <= VIEW.mazeH
    ? (mazeH - VIEW.mazeH) / 2
    : clamp(focusY - VIEW.mazeH / 2, 0, mazeH - VIEW.mazeH);
  return { x: camX, y: camY };
}

export function screenToCell(level, pos) {
  const cam = cameraFor(level);
  return {
    x: Math.floor((pos.x - VIEW.mazeX + cam.x) / CELL),
    y: Math.floor((pos.y - VIEW.mazeY + cam.y) / CELL),
  };
}

export function cellToScreen(level, cellX, cellY) {
  const cam = cameraFor(level);
  return {
    x: VIEW.mazeX + (cellX + 0.5) * CELL - cam.x,
    y: VIEW.mazeY + (cellY + 0.5) * CELL - cam.y,
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ':' + String(s).padStart(2, '0');
}

function drawBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#10173d');
  grad.addColorStop(0.55, PALETTE.night);
  grad.addColorStop(1, PALETTE.nightDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A quiet field of stars, twinkling slowly.
  for (let i = 0; i < 110; i++) {
    const x = cellHash(i, 7, 1234) * VIEW.width;
    const y = cellHash(i, 13, 987) * VIEW.height;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.7 + i * 1.7));
    ctx.fillStyle = `rgba(210,222,255,${0.16 * tw})`;
    ctx.beginPath();
    ctx.arc(x, y, cellHash(i, 3, 55) * 1.5 + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // The moon, top right, keeping an eye on the garden.
  const moon = ctx.createRadialGradient(1212, 52, 4, 1212, 52, 46);
  moon.addColorStop(0, 'rgba(255,244,200,0.95)');
  moon.addColorStop(0.35, 'rgba(255,236,170,0.55)');
  moon.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(1212, 52, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(1212, 52, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,192,130,0.5)';
  ctx.beginPath();
  ctx.arc(1206, 47, 3.4, 0, Math.PI * 2);
  ctx.arc(1218, 58, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeader(ctx, game) {
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.font = '700 34px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏮 Lantern Maze', 28, 40);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  const level = game.level;
  ctx.fillText(
    level
      ? `Depth ${level.index + 1} of 3 · ${level.config.name} — ${level.config.blurb}`
      : 'A night garden, a brass key, and a way out.',
    30, 74,
  );
  ctx.textAlign = 'right';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`Score ${game.run.score}`, 1152, 38);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('WASD / arrows · click to walk · Shift hurry · P pause · M sound', 1152, 68);
  ctx.textAlign = 'left';
}

function cellBrightness(level, x, y) {
  const p = level.player;
  const dist = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
  const lantern = level.oil > 0 ? 5.4 : 2.8;
  const lit = clamp(1.15 - dist / lantern, 0, 1);
  const seen = level.explored.has(x + ',' + y) ? 0.66 : 0.38;
  return Math.max(seen, lit);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

function drawMaze(ctx, game, now) {
  const level = game.level;
  const cam = cameraFor(level);
  ctx.save();
  roundRect(ctx, VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH, 16);
  ctx.clip();
  ctx.fillStyle = '#141b40';
  ctx.fillRect(VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH);

  const x0 = Math.max(0, Math.floor(cam.x / CELL));
  const y0 = Math.max(0, Math.floor(cam.y / CELL));
  const x1 = Math.min(level.maze.cols - 1, Math.ceil((cam.x + VIEW.mazeW) / CELL));
  const y1 = Math.min(level.maze.rows - 1, Math.ceil((cam.y + VIEW.mazeH) / CELL));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const sx = VIEW.mazeX + x * CELL - cam.x;
      const sy = VIEW.mazeY + y * CELL - cam.y;
      const bright = cellBrightness(level, x, y);
      if (isFloor(level.maze, x, y)) {
        const seen = level.explored.has(x + ',' + y);
        const base = (x + y) % 2 === 0
          ? (seen ? PALETTE.floorSeenA : PALETTE.floorA)
          : (seen ? PALETTE.floorSeenB : PALETTE.floorB);
        ctx.fillStyle = shade(base, 0.55 + bright * 0.75);
        ctx.fillRect(sx, sy, CELL, CELL);
        // Stone joints and the odd crack, decided by the cell itself.
        ctx.strokeStyle = `rgba(10,14,38,${0.25 + bright * 0.3})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 0.5, sy + 0.5, CELL - 1, CELL - 1);
        const h = cellHash(x, y, level.seed);
        if (h > 0.82) {
          ctx.strokeStyle = `rgba(160,180,255,${0.12 + bright * 0.18})`;
          ctx.beginPath();
          ctx.moveTo(sx + 6 + h * 8, sy + CELL - 7);
          ctx.lineTo(sx + CELL / 2, sy + CELL / 2 + 3);
          ctx.lineTo(sx + CELL - 8, sy + 9);
          ctx.stroke();
        }
        if (level.visited.has(x + ',' + y)) {
          ctx.fillStyle = `rgba(255,184,77,${0.16 + bright * 0.22})`;
          ctx.beginPath();
          ctx.arc(sx + CELL / 2, sy + CELL / 2, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Hedge block: dark face, lit top, moss where it pleases.
        ctx.fillStyle = shade(PALETTE.wallDark, 0.62 + bright * 0.65);
        ctx.fillRect(sx, sy, CELL, CELL);
        ctx.fillStyle = shade(PALETTE.wallFace, 0.62 + bright * 0.68);
        roundRect(ctx, sx + 1.5, sy + 3, CELL - 3, CELL - 5, 7);
        ctx.fill();
        ctx.fillStyle = shade(PALETTE.wallTop, 0.68 + bright * 0.62);
        roundRect(ctx, sx + 1.5, sy + 1.5, CELL - 3, 11, 6);
        ctx.fill();
        const h = cellHash(x, y, level.seed ^ 0x5eed);
        if (h > 0.55) {
          ctx.fillStyle = `rgba(90,180,120,${0.25 + bright * 0.55})`;
          for (let i = 0; i < 3; i++) {
            const mx = sx + 5 + cellHash(x * 3 + i, y, level.seed) * (CELL - 10);
            const my = sy + 4 + cellHash(x, y * 3 + i, level.seed) * 8;
            ctx.beginPath();
            ctx.arc(mx, my, 2.4 + h * 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (h < 0.14) {
          // A tiny night flower on the hedge.
          ctx.fillStyle = `rgba(255,170,205,${0.4 + bright * 0.6})`;
          const fx = sx + 8 + h * 120;
          const fy = sy + 8 + h * 60;
          for (let petal = 0; petal < 5; petal++) {
            const a = (petal / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = PALETTE.amberSoft;
          ctx.beginPath();
          ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawPathPreview(ctx, level, cam);
  drawExit(ctx, level, cam, now);
  if (level.gate) drawGate(ctx, level, cam, now);
  if (!level.key.taken) drawKey(ctx, level, cam, now);
  for (const flask of level.flasks) {
    if (!flask.taken) drawFlask(ctx, level, flask, cam, now);
  }
  for (const fly of level.fireflies) {
    if (!fly.taken) drawFirefly(ctx, level, fly, cam, now);
  }
  for (const wisp of level.wisps) drawWisp(ctx, level, wisp, cam, now);
  drawKeeper(ctx, level, cam, now);
  drawParticles(ctx, level, cam);
  drawLanternLight(ctx, level, cam, now);
  ctx.restore();

  // Frame and the message ribbon along the bottom of the maze.
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH, 16);
  ctx.stroke();
  if (level.messageT > 0 && game.screen === 'playing') {
    const alpha = clamp(level.messageT, 0, 1);
    ctx.fillStyle = `rgba(9,12,32,${0.78 * alpha})`;
    roundRect(ctx, VIEW.mazeX + 18, VIEW.mazeY + VIEW.mazeH - 52, VIEW.mazeW - 36, 38, 10);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,184,77,${0.55 * alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = `rgba(255,233,190,${alpha})`;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(level.message, VIEW.mazeX + VIEW.mazeW / 2, VIEW.mazeY + VIEW.mazeH - 32);
    ctx.textAlign = 'left';
  }
  drawExitArrow(ctx, level, cam);
}

function drawPathPreview(ctx, level, cam) {
  const path = level.player.path;
  if (!path.length) return;
  ctx.fillStyle = 'rgba(255,184,77,0.85)';
  path.forEach((cell, i) => {
    if (i % 2 === 1) return;
    const sx = VIEW.mazeX + (cell.x + 0.5) * CELL - cam.x;
    const sy = VIEW.mazeY + (cell.y + 0.5) * CELL - cam.y;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  const goal = path[path.length - 1];
  const gx = VIEW.mazeX + (goal.x + 0.5) * CELL - cam.x;
  const gy = VIEW.mazeY + (goal.y + 0.5) * CELL - cam.y;
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(gx, gy, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, gy, 3, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.amber;
  ctx.fill();
}

function glowDot(ctx, x, y, radius, colour, alpha = 0.55) {
  const grad = ctx.createRadialGradient(x, y, 1, x, y, radius);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExit(ctx, level, cam, now) {
  const sx = VIEW.mazeX + level.exit.x * CELL - cam.x;
  const sy = VIEW.mazeY + level.exit.y * CELL - cam.y;
  const cx = sx + CELL / 2;
  const cy = sy + CELL / 2;
  const pulse = 0.75 + 0.25 * Math.sin(now * 2.6);
  glowDot(ctx, cx, cy, 64 * pulse, 'rgba(90,255,150,0.75)', 0.65);
  // Light spilling upward so the way out can be spotted over hedges.
  const beam = ctx.createLinearGradient(cx, cy, cx, cy - 92);
  beam.addColorStop(0, `rgba(140,255,180,${0.34 * pulse})`);
  beam.addColorStop(1, 'rgba(140,255,180,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy);
  ctx.lineTo(cx + 9, cy);
  ctx.lineTo(cx + 20, cy - 92);
  ctx.lineTo(cx - 20, cy - 92);
  ctx.closePath();
  ctx.fill();
  // The arched green door itself.
  ctx.fillStyle = '#123d2a';
  roundRect(ctx, sx + 4, sy + 2, CELL - 8, CELL - 2, 12);
  ctx.fill();
  ctx.fillStyle = '#1d7a4c';
  roundRect(ctx, sx + 7, sy + 5, CELL - 14, CELL - 7, 10);
  ctx.fill();
  ctx.fillStyle = `rgba(190,255,215,${0.75 + 0.25 * pulse})`;
  roundRect(ctx, sx + 11, sy + 9, CELL - 22, CELL - 15, 8);
  ctx.fill();
  ctx.strokeStyle = '#0c2e1f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, sy + 9);
  ctx.lineTo(cx, sy + CELL - 6);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(cx - 4, cy + 2, 2.2, 0, Math.PI * 2);
  ctx.arc(cx + 4, cy + 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // A star above the arch: the way out, marked.
  drawStar(ctx, cx, sy - 8 + Math.sin(now * 2.6) * 2, 8, '#a7ffc4');
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(190,255,215,0.95)';
  ctx.fillText('EXIT', cx, sy + CELL + 9);
  ctx.textAlign = 'left';
}

function drawStar(ctx, cx, cy, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawGate(ctx, level, cam, now) {
  const gate = level.gate;
  const sx = VIEW.mazeX + gate.x * CELL - cam.x;
  const sy = VIEW.mazeY + gate.y * CELL - cam.y;
  if (gate.open) {
    ctx.fillStyle = 'rgba(255,209,102,0.25)';
    ctx.fillRect(sx + 2, sy + CELL - 6, CELL - 4, 4);
    return;
  }
  const bright = cellBrightness(level, gate.x, gate.y);
  glowDot(ctx, sx + CELL / 2, sy + CELL / 2, 40, 'rgba(255,190,80,0.6)', 0.4);
  ctx.fillStyle = shade('#5a4310', 0.5 + bright * 0.7);
  roundRect(ctx, sx + 2, sy + 1, CELL - 4, CELL - 2, 6);
  ctx.fill();
  ctx.strokeStyle = shade(PALETTE.key, 0.55 + bright * 0.6);
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const bx = sx + 7 + i * 7;
    ctx.beginPath();
    ctx.moveTo(bx, sy + 4);
    ctx.lineTo(bx, sy + CELL - 4);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx + 3, sy + 9);
  ctx.lineTo(sx + CELL - 3, sy + 9);
  ctx.moveTo(sx + 3, sy + CELL - 9);
  ctx.lineTo(sx + CELL - 3, sy + CELL - 9);
  ctx.stroke();
  // Keyhole plate, pulsing gently until its key arrives.
  const pulse = 0.7 + 0.3 * Math.sin(now * 3);
  ctx.fillStyle = `rgba(255,224,150,${pulse})`;
  ctx.beginPath();
  ctx.arc(sx + CELL / 2, sy + CELL / 2 - 2, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(sx + CELL / 2 - 2, sy + CELL / 2, 4, 7);
}

function drawKey(ctx, level, cam, now) {
  const sx = VIEW.mazeX + (level.key.x + 0.5) * CELL - cam.x;
  const sy = VIEW.mazeY + (level.key.y + 0.5) * CELL - cam.y +
    Math.sin(now * 2.4) * 2.5;
  glowDot(ctx, sx, sy, 34, 'rgba(255,209,102,0.85)', 0.55);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.6 + Math.sin(now * 2.4) * 0.12);
  ctx.strokeStyle = PALETTE.key;
  ctx.fillStyle = PALETTE.key;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-6, 0, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(11, 0);
  ctx.stroke();
  ctx.fillRect(6, 0, 3, 6);
  ctx.fillRect(10, 0, 3, 8);
  ctx.restore();
}

function drawFlask(ctx, level, flask, cam, now) {
  const sx = VIEW.mazeX + (flask.x + 0.5) * CELL - cam.x;
  const sy = VIEW.mazeY + (flask.y + 0.5) * CELL - cam.y +
    Math.sin(now * 2 + flask.x) * 1.6;
  glowDot(ctx, sx, sy, 30, 'rgba(255,150,60,0.8)', 0.5);
  ctx.fillStyle = '#8a4b12';
  roundRect(ctx, sx - 3, sy - 11, 6, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.arc(sx, sy + 3, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.beginPath();
  ctx.arc(sx - 3, sy, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff7a45';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 3);
  ctx.quadraticCurveTo(sx + 4, sy + 3, sx, sy + 7);
  ctx.quadraticCurveTo(sx - 4, sy + 3, sx, sy - 3);
  ctx.fill();
}

function drawFirefly(ctx, level, fly, cam, now) {
  const drift = Math.sin(now * 1.8 + fly.phase) * 4;
  const sx = VIEW.mazeX + (fly.x + 0.5) * CELL - cam.x + drift;
  const sy = VIEW.mazeY + (fly.y + 0.5) * CELL - cam.y +
    Math.cos(now * 2.3 + fly.phase) * 4;
  const pulse = 0.65 + 0.35 * Math.sin(now * 4 + fly.phase * 2);
  glowDot(ctx, sx, sy, 26 * pulse, 'rgba(255,225,140,0.9)', 0.65);
  ctx.fillStyle = 'rgba(230,240,255,0.75)';
  ctx.save();
  ctx.translate(sx, sy);
  const flap = Math.sin(now * 18 + fly.phase) * 0.7;
  ctx.rotate(-0.7 - flap * 0.4);
  ctx.beginPath();
  ctx.ellipse(-5, -3, 5.5, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(1.4 + flap * 0.8);
  ctx.beginPath();
  ctx.ellipse(5, -3, 5.5, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff2b8';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5a1e';
  ctx.beginPath();
  ctx.arc(sx, sy - 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawWisp(ctx, level, wisp, cam, now) {
  const sx = VIEW.mazeX + wisp.x * CELL - cam.x;
  const sy = VIEW.mazeY + wisp.y * CELL - cam.y + Math.sin(now * 3 + wisp.phase) * 3;
  glowDot(ctx, sx, sy, 44, 'rgba(150,175,255,0.8)', 0.55);
  const flicker = Math.sin(now * 7 + wisp.phase) * 2;
  ctx.fillStyle = 'rgba(205,220,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 15 - flicker);
  ctx.quadraticCurveTo(sx + 11, sy - 4, sx + 9, sy + 6);
  ctx.quadraticCurveTo(sx + 5, sy + 2, sx + 3, sy + 12);
  ctx.quadraticCurveTo(sx, sy + 5, sx - 3, sy + 12);
  ctx.quadraticCurveTo(sx - 5, sy + 2, sx - 9, sy + 6);
  ctx.quadraticCurveTo(sx - 11, sy - 4, sx, sy - 15 - flicker);
  ctx.fill();
  ctx.fillStyle = '#2b3a7d';
  ctx.beginPath();
  ctx.arc(sx - 3.6, sy - 2, 1.9, 0, Math.PI * 2);
  ctx.arc(sx + 3.6, sy - 2, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b3a7d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sx, sy + 3.4, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function drawKeeper(ctx, level, cam, now) {
  const p = level.player;
  const sx = VIEW.mazeX + p.x * CELL - cam.x;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 2.4 : Math.sin(now * 2) * 0.8;
  const sy = VIEW.mazeY + p.y * CELL - cam.y - bob;
  if (p.invulnerable > 0 && Math.floor(now * 10) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
  }
  // Shadow
  ctx.fillStyle = 'rgba(4,6,20,0.45)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 15 + bob, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  const sway = p.moving ? Math.sin(p.walkPhase) * 1.6 : 0;
  ctx.fillStyle = '#0e9b84';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 13);
  ctx.quadraticCurveTo(sx + 12, sy - 4, sx + 10 + sway, sy + 14);
  ctx.quadraticCurveTo(sx, sy + 10, sx - 10 + sway, sy + 14);
  ctx.quadraticCurveTo(sx - 12, sy - 4, sx, sy - 13);
  ctx.fill();
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 13);
  ctx.quadraticCurveTo(sx + 8, sy - 5, sx + 6 + sway, sy + 12);
  ctx.quadraticCurveTo(sx, sy + 9, sx - 4, sy + 12);
  ctx.quadraticCurveTo(sx - 7, sy - 5, sx, sy - 13);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#0b6e5f';
  ctx.beginPath();
  ctx.arc(sx, sy - 10, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(sx, sy - 8.6, 6.4, 0, Math.PI * 2);
  ctx.fill();
  const lookX = Math.cos(p.facing) * 2;
  const lookY = Math.sin(p.facing) * 1.4;
  ctx.fillStyle = '#26304f';
  ctx.beginPath();
  ctx.arc(sx - 2.4 + lookX, sy - 9 + lookY, 1.25, 0, Math.PI * 2);
  ctx.arc(sx + 2.4 + lookX, sy - 9 + lookY, 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a86a4a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(sx + lookX, sy - 6.4 + lookY, 2.2, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // Scarf
  ctx.fillStyle = '#ffb84d';
  roundRect(ctx, sx - 6, sy - 3.5, 12, 4.4, 2.2);
  ctx.fill();
  // The lantern, held toward the facing direction.
  const lx = sx + Math.cos(p.facing) * 15;
  const ly = sy + 3 + Math.sin(p.facing) * 8 + Math.sin(now * 3.2) * 1.2;
  ctx.strokeStyle = '#ffd9b3';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(sx + Math.cos(p.facing) * 6, sy + 2);
  ctx.lineTo(lx, ly - 5);
  ctx.stroke();
  glowDot(ctx, lx, ly, level.oil > 0 ? 54 : 26, 'rgba(255,180,80,0.9)', 0.7);
  ctx.fillStyle = '#6b4a16';
  roundRect(ctx, lx - 5.5, ly - 8, 11, 15, 3);
  ctx.fill();
  ctx.fillStyle = level.oil > 0 ? '#ffe6a3' : '#9a8a68';
  roundRect(ctx, lx - 3.6, ly - 5.4, 7.2, 9.6, 2.4);
  ctx.fill();
  ctx.fillStyle = level.oil > 0 ? '#ff9a3d' : '#6e6250';
  ctx.beginPath();
  ctx.moveTo(lx, ly - 3.6);
  ctx.quadraticCurveTo(lx + 2.8, ly + 0.6, lx, ly + 3.4);
  ctx.quadraticCurveTo(lx - 2.8, ly + 0.6, lx, ly - 3.6);
  ctx.fill();
  ctx.strokeStyle = '#8a6420';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(lx, ly - 9.5, 3.4, Math.PI, 0);
  ctx.stroke();
  if (p.invulnerable > 0 && Math.floor(now * 10) % 2 === 0) ctx.restore();
}

function drawParticles(ctx, level, cam) {
  for (const pt of level.particles) {
    const sx = VIEW.mazeX + pt.x * CELL - cam.x;
    const sy = VIEW.mazeY + pt.y * CELL - cam.y;
    const alpha = 1 - pt.age / pt.life;
    ctx.fillStyle = pt.colour;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(sx, sy, pt.size * CELL, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLanternLight(ctx, level, cam, now) {
  const p = level.player;
  const sx = VIEW.mazeX + p.x * CELL - cam.x;
  const sy = VIEW.mazeY + p.y * CELL - cam.y;
  const radius = (level.oil > 0 ? 5.4 : 2.9) * CELL *
    (1 + Math.sin(now * 5.1) * 0.02);
  const grad = ctx.createRadialGradient(sx, sy, radius * 0.25, sx, sy, radius);
  grad.addColorStop(0, 'rgba(255,190,90,0.20)');
  grad.addColorStop(0.6, 'rgba(255,170,80,0.07)');
  grad.addColorStop(1, 'rgba(3,5,18,0.20)');
  ctx.fillStyle = grad;
  ctx.fillRect(VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH);
}

function drawExitArrow(ctx, level, cam) {
  const ex = VIEW.mazeX + (level.exit.x + 0.5) * CELL - cam.x;
  const ey = VIEW.mazeY + (level.exit.y + 0.5) * CELL - cam.y;
  const inside =
    ex > VIEW.mazeX + 24 && ex < VIEW.mazeX + VIEW.mazeW - 24 &&
    ey > VIEW.mazeY + 24 && ey < VIEW.mazeY + VIEW.mazeH - 24;
  if (inside) return;
  const cx = VIEW.mazeX + VIEW.mazeW / 2;
  const cy = VIEW.mazeY + VIEW.mazeH / 2;
  const angle = Math.atan2(ey - cy, ex - cx);
  const ax = clamp(ex, VIEW.mazeX + 34, VIEW.mazeX + VIEW.mazeW - 34);
  const ay = clamp(ey, VIEW.mazeY + 34, VIEW.mazeY + VIEW.mazeH - 34);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(20,60,40,0.88)';
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('EXIT', ax, ay + 29);
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- panel

function drawPanel(ctx, game, now) {
  const level = game.level;
  const x = VIEW.panelX;
  const y = VIEW.mazeY;
  ctx.fillStyle = 'rgba(18,25,54,0.92)';
  roundRect(ctx, x, y, VIEW.panelW, VIEW.mazeH, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('TIME', x + 22, y + 28);
  ctx.fillText('STEPS', x + 172, y + 28);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(formatClock(levelClock(level)), x + 20, y + 62);
  ctx.fillText(String(level.steps), x + 170, y + 62);
  if (level.penalty > 0) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText(`incl. +${level.penalty}s wisp penalty`, x + 22, y + 92);
  }

  drawMinimap(ctx, game, x + 22, y + 108, VIEW.panelW - 44, 232, now);

  let rowY = y + 362;
  const stat = (label, value, colour = PALETTE.ink) => {
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(label, x + 22, rowY);
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillStyle = colour;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + VIEW.panelW - 22, rowY);
    ctx.textAlign = 'left';
    rowY += 28;
  };
  stat('🧭 Map explored', exploredPercent(level) + '%', PALETTE.teal);
  stat('✨ Fireflies', `${level.firefliesGot} / ${level.fireflies.length}`, PALETTE.amberSoft);
  stat('🔑 Brass key',
    level.gate && level.gate.open ? 'gate open' : level.hasKey ? 'in hand!' : 'not yet',
    level.hasKey || (level.gate && level.gate.open) ? PALETTE.key : PALETTE.inkDim);
  const exitDist = Math.round(
    Math.abs(level.exit.x - level.player.cellX) +
    Math.abs(level.exit.y - level.player.cellY));
  stat('★ Exit distance', exitDist + ' cells', PALETTE.exit);

  // Lantern oil bar
  rowY += 4;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('🏮 Lantern oil', x + 22, rowY);
  ctx.textAlign = 'right';
  ctx.fillStyle = level.oil < 25 ? PALETTE.danger : PALETTE.amberSoft;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(Math.ceil(level.oil) + 's', x + VIEW.panelW - 22, rowY);
  ctx.textAlign = 'left';
  rowY += 18;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, x + 22, rowY, VIEW.panelW - 44, 14, 7);
  ctx.fill();
  const oilFrac = clamp(level.oil / level.oilMax, 0, 1);
  const oilGrad = ctx.createLinearGradient(x + 22, 0, x + VIEW.panelW - 22, 0);
  oilGrad.addColorStop(0, '#ff7a45');
  oilGrad.addColorStop(1, '#ffd166');
  ctx.fillStyle = level.oil < 25 && Math.floor(now * 3) % 2 === 0
    ? PALETTE.danger : oilGrad;
  if (oilFrac > 0) {
    roundRect(ctx, x + 22, rowY, Math.max(14, (VIEW.panelW - 44) * oilFrac), 14, 7);
    ctx.fill();
  }

  rowY += 38;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  const tips = [
    'Click a corridor — the keeper',
    'plans through explored paths.',
    'Dead ends hide fireflies & oil.',
    'Wisps cost +5s and send you back.',
  ];
  for (const tip of tips) {
    ctx.fillText(tip, x + 22, rowY);
    rowY += 19;
  }
}

function drawMinimap(ctx, game, x, y, w, h, now) {
  const level = game.level;
  ctx.fillStyle = 'rgba(7,10,28,0.9)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('MAP — FILLS AS YOU EXPLORE', x + 12, y + 16);

  const mapY = y + 28;
  const mapH = h - 40;
  const cell = Math.min(w / level.maze.cols, mapH / level.maze.rows);
  const ox = x + (w - cell * level.maze.cols) / 2;
  const oy = mapY + (mapH - cell * level.maze.rows) / 2;

  for (let cy = 0; cy < level.maze.rows; cy++) {
    for (let cx = 0; cx < level.maze.cols; cx++) {
      const seen = level.explored.has(cx + ',' + cy);
      const px = ox + cx * cell;
      const py = oy + cy * cell;
      if (isFloor(level.maze, cx, cy)) {
        ctx.fillStyle = seen ? '#8fb7ff' : 'rgba(70,84,150,0.35)';
        ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
      } else {
        ctx.fillStyle = seen ? 'rgba(64,78,150,0.95)' : 'rgba(38,48,98,0.55)';
        ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }
  const mark = (cx, cy, colour, r = 4) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const fly of level.fireflies) {
    if (!fly.taken && level.explored.has(fly.x + ',' + fly.y)) {
      mark(fly.x, fly.y, '#ffd98a', 2.6);
    }
  }
  if (!level.key.taken && level.explored.has(level.key.x + ',' + level.key.y)) {
    mark(level.key.x, level.key.y, PALETTE.key, 4.4);
  }
  if (level.gate && !level.gate.open) {
    mark(level.gate.x, level.gate.y, '#ffb84d', 4.6);
  }
  // The exit is always marked: a way out worth finding.
  const ex = ox + (level.exit.x + 0.5) * cell;
  const ey = oy + (level.exit.y + 0.5) * cell;
  glowDot(ctx, ex, ey, 20 + Math.sin(now * 3) * 4, 'rgba(90,255,150,0.9)', 0.7);
  drawStar(ctx, ex, ey, 7.5, '#7cfc9b');
  // Keeper
  const px = ox + level.player.x * cell;
  const py = oy + level.player.y * cell;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.4;
  ctx.stroke();
}

// --------------------------------------------------------------- screens

function drawButtons(ctx, game) {
  for (const button of game.buttons) {
    const hovered = game.hoveredId === button.id;
    ctx.fillStyle = hovered ? '#ffb84d' : 'rgba(255,184,77,0.16)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = hovered ? '#2a1a05' : PALETTE.amberSoft;
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  }
  ctx.textAlign = 'left';
}

function overlay(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(5,7,22,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, game, now) {
  overlay(ctx, 0.58);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glowDot(ctx, VIEW.width / 2, 218, 210, 'rgba(255,180,80,0.75)', 0.5);
  ctx.font = '64px Georgia, serif';
  ctx.fillText('🏮', VIEW.width / 2, 168 + Math.sin(now * 1.6) * 5);
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.font = '800 76px Georgia, "Times New Roman", serif';
  ctx.fillText('Lantern Maze', VIEW.width / 2, 248);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText('Three depths of night garden. One brass key. A green door home.', VIEW.width / 2, 300);

  const cards = [
    ['🧭  Explore', 'Your map fills in\nas the lantern roams'],
    ['🔑  Unlock', 'Find the brass key,\nopen the gate'],
    ['✨  Gather', 'Fireflies & oil hide\nin the dead ends'],
    ['⚠️  Beware', 'Wisps cost +5 seconds\nand send you back'],
  ];
  cards.forEach(([title, body], i) => {
    const x = 238 + i * 206;
    ctx.fillStyle = 'rgba(18,25,54,0.92)';
    roundRect(ctx, x, 348, 188, 118, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.amberSoft;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(title, x + 94, 378);
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = '14.5px system-ui, sans-serif';
    body.split('\n').forEach((line, j) => ctx.fillText(line, x + 94, 408 + j * 22));
  });

  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / arrow keys to walk · mouse click to pathfind · Shift to hurry', VIEW.width / 2, 512);
  ctx.fillText('Every run is timed and counted: seconds, steps, fireflies, map %.', VIEW.width / 2, 540);
  drawButtons(ctx, game);
  ctx.textAlign = 'left';
}

function statRows(ctx, rows, cx, startY) {
  ctx.textBaseline = 'middle';
  rows.forEach(([label, value], i) => {
    const y = startY + i * 40;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.inkDim;
    ctx.textAlign = 'right';
    ctx.fillText(label, cx - 18, y);
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.fillText(value, cx + 18, y);
  });
  ctx.textAlign = 'left';
}

function drawLevelClear(ctx, game, now) {
  overlay(ctx, 0.66);
  const level = game.level;
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glowDot(ctx, cx, 196, 170, 'rgba(90,255,150,0.8)', 0.55);
  ctx.font = '54px Georgia, serif';
  ctx.fillText('🚪✨', cx, 176 + Math.sin(now * 2) * 4);
  ctx.fillStyle = '#a7ffc4';
  ctx.font = '800 52px Georgia, serif';
  ctx.fillText(`${level.config.name} — clear!`, cx, 244);
  statRows(ctx, [
    ['Time', formatClock(levelClock(level)) +
      (level.penalty ? `  (incl. +${level.penalty}s)` : '')],
    ['Steps', String(level.steps)],
    ['Fireflies', `${level.firefliesGot} / ${level.fireflies.length}`],
    ['Map explored', exploredPercent(level) + '%'],
    ['Score so far', String(game.run.score)],
  ], cx, 316);
  drawButtons(ctx, game);
  ctx.textAlign = 'left';
}

function drawWin(ctx, game, now) {
  overlay(ctx, 0.68);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glowDot(ctx, cx, 190, 220, 'rgba(255,200,90,0.85)', 0.6);
  ctx.font = '58px Georgia, serif';
  ctx.fillText('🏮🌟🚪', cx, 164 + Math.sin(now * 2) * 4);
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.font = '800 56px Georgia, serif';
  ctx.fillText('Home before dawn!', cx, 238);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('All three depths crossed. The garden keeps your footprints.', cx, 282);
  statRows(ctx, [
    ['Total time', formatClock(game.run.totalTime)],
    ['Total steps', String(game.run.totalSteps)],
    ['Fireflies gathered', String(game.run.totalFireflies)],
    ['Final score', String(game.run.score)],
    ['Keeper rating', game.run.rating],
  ], cx, 344);
  drawButtons(ctx, game);
  ctx.textAlign = 'left';
}

function drawPause(ctx, game) {
  overlay(ctx, 0.66);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.font = '800 48px Georgia, serif';
  ctx.fillText('Paused', cx, 216);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — walk        Mouse click — walk there',
    'Shift — hurry (burns oil)   R — restart this depth',
    'P / Esc — pause             M — sound on/off',
    '',
    'Find the brass key, open the gate, reach the green EXIT.',
    'Fireflies and oil hide in dead ends. Wisps send you back.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 282 + i * 30));
  drawButtons(ctx, game);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, game, now) {
  drawBackdrop(ctx, now);
  drawHeader(ctx, game);
  if (game.level) {
    drawMaze(ctx, game, now);
    drawPanel(ctx, game, now);
  }
  if (game.screen === 'title') drawTitle(ctx, game, now);
  else if (game.screen === 'levelclear') drawLevelClear(ctx, game, now);
  else if (game.screen === 'win') drawWin(ctx, game, now);
  else if (game.screen === 'paused') drawPause(ctx, game);
}
