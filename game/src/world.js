// world.js — one depth of the garden: its maze, its keeper, its wisps.
//
// A level is built from a seed and then simply simulated: the keeper
// walks (by keys, or along a path the mouse asked for), lantern oil
// burns down, fireflies and flasks wait in the dead ends, a brass
// gate wants its key, and pale wisps drift the corridors. Touching
// a wisp is the price of a wrong turn made carelessly: five seconds
// on the clock, a gulp of oil, and back to the garden gate.

import { LEVELS, PLAYER, SCORE } from './config.js';
import {
  generateMaze, isFloor, floorCells, deadEnds,
  distancesFrom, findPath, farthestCell,
} from './maze.js';
import { makeRng } from './random.js';

const keyOf = (x, y) => x + ',' + y;

function chooseGate(maze, start, exit, onPath, rng) {
  const distStart = distancesFrom(maze, start);
  const total = distStart[exit.y * maze.cols + exit.x];
  // Prefer a gate a little past halfway; widen the net before
  // giving up, so every depth really has its brass gate.
  for (const [lo, hi, minSide] of [[0.3, 0.8, 0.2], [0.18, 0.9, 0.12], [0.05, 0.97, 0]]) {
    const candidates = [];
    for (const cell of floorCells(maze)) {
      if ((cell.x === start.x && cell.y === start.y) ||
          (cell.x === exit.x && cell.y === exit.y)) continue;
      const d = distStart[cell.y * maze.cols + cell.x];
      if (d < total * lo || d > total * hi) continue;
      const blocked = new Set([keyOf(cell.x, cell.y)]);
      const reach = distancesFrom(maze, start, blocked);
      const disconnects = reach[exit.y * maze.cols + exit.x] === -1;
      if (disconnects && onPath && minSide > 0) {
        // The keeper's side of a barring gate must be a real
        // garden to search, not a cupboard by the start.
        let side = 0;
        let floors = 0;
        for (let i = 0; i < reach.length; i++) {
          if (maze.grid[i] === 0) {
            floors++;
            if (reach[i] >= 0) side++;
          }
        }
        if (side / floors < minSide || side / floors > 1 - minSide) continue;
      }
      if (disconnects === onPath) {
        candidates.push({ cell, score: Math.abs(d / total - 0.55) + rng.next() * 0.08 });
      }
    }
    if (candidates.length) {
      candidates.sort((a, b) => a.score - b.score);
      return candidates[0].cell;
    }
  }
  return null;
}

function spreadPicks(cells, count, rng, minGap) {
  const shuffled = rng.shuffle([...cells]);
  const picks = [];
  for (const cell of shuffled) {
    if (picks.length >= count) break;
    if (picks.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= minGap)) {
      picks.push(cell);
    }
  }
  for (const cell of shuffled) {
    if (picks.length >= count) break;
    if (!picks.includes(cell)) picks.push(cell);
  }
  return picks;
}

export function buildLevel(levelIndex, seed) {
  const config = LEVELS[levelIndex];
  const start = { x: 1, y: config.rows - 2 };
  // Grow gardens until one offers a proper place for the brass
  // gate; the seed still decides everything, so a run replays.
  let rng = makeRng(seed);
  let maze = null;
  let exit = null;
  let gateCell = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    rng = makeRng(seed + attempt * 104729);
    maze = generateMaze(config.cols, config.rows, config.loops, rng);
    exit = farthestCell(maze, start).cell;
    gateCell = chooseGate(maze, start, exit, config.gateOnPath, rng);
    if (gateCell) break;
  }
  const gate = gateCell ? { x: gateCell.x, y: gateCell.y, open: false } : null;
  const blocked = gate ? new Set([keyOf(gate.x, gate.y)]) : null;

  // The key waits on the keeper's side of the gate, in a dead end if
  // the garden offers one far enough from the start to be a detour.
  const reach = distancesFrom(maze, start, blocked);
  const reachable = (c) => reach[c.y * maze.cols + c.x] > 6;
  const keySpots = deadEnds(maze).filter(
    (c) => reachable(c) && !(c.x === exit.x && c.y === exit.y));
  const keyCell = keySpots.length
    ? keySpots.sort((a, b) =>
        reach[b.y * maze.cols + b.x] - reach[a.y * maze.cols + a.x])[
        rng.int(0, Math.min(2, keySpots.length - 1))]
    : farthestCell(maze, start, blocked).cell;

  const reserved = new Set([
    keyOf(start.x, start.y), keyOf(exit.x, exit.y), keyOf(keyCell.x, keyCell.y),
    ...(gate ? [keyOf(gate.x, gate.y)] : []),
  ]);
  const hiding = deadEnds(maze).filter((c) => !reserved.has(keyOf(c.x, c.y)));
  const open = floorCells(maze).filter(
    (c) => !reserved.has(keyOf(c.x, c.y)) &&
      Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > 5);
  const fireflyCells = spreadPicks(
    [...hiding, ...open], config.fireflies, rng, 4);
  fireflyCells.forEach((c) => reserved.add(keyOf(c.x, c.y)));
  const flaskCells = spreadPicks(
    [...hiding, ...open].filter((c) => !reserved.has(keyOf(c.x, c.y))),
    config.oilFlasks, rng, 6);

  const distStart = distancesFrom(maze, start);
  const wispHomes = spreadPicks(
    floorCells(maze).filter(
      (c) => distStart[c.y * maze.cols + c.x] > config.cols * 0.55 &&
        !reserved.has(keyOf(c.x, c.y))),
    config.wisps, rng, 8);

  return {
    index: levelIndex,
    config,
    seed,
    maze,
    start,
    exit,
    gate,
    key: { x: keyCell.x, y: keyCell.y, taken: false },
    fireflies: fireflyCells.map((c, i) => ({ ...c, taken: false, phase: i * 1.37 })),
    flasks: flaskCells.map((c) => ({ ...c, taken: false })),
    wisps: wispHomes.map((c, i) => ({
      x: c.x + 0.5, y: c.y + 0.5, home: c, path: [], wait: i * 0.7,
      speed: 1.55 + levelIndex * 0.22 + i * 0.12, phase: i * 2.1,
    })),
    player: {
      x: start.x + 0.5, y: start.y + 0.5, facing: -Math.PI / 2,
      moving: false, sprinting: false, path: [], cellX: start.x, cellY: start.y,
      stepAcc: 0, invulnerable: 0, walkPhase: 0,
    },
    explored: new Set(
      Array.from({ length: config.cols * config.rows }, (_, i) => ({
        x: i % config.cols,
        y: Math.floor(i / config.cols),
      }))
        .filter((c) => Math.hypot(c.x - start.x, c.y - start.y) <= 4.4)
        .map((c) => keyOf(c.x, c.y)),
    ),
    visited: new Set([keyOf(start.x, start.y)]),
    floorCount: floorCells(maze).length,
    time: 0,
    penalty: 0,
    steps: 0,
    oil: config.oilSeconds,
    oilMax: config.oilSeconds,
    hasKey: false,
    firefliesGot: 0,
    message: config.blurb,
    messageT: 6,
    particles: [],
    finished: false,
  };
}

export function blockedCells(level) {
  return level.gate && !level.gate.open
    ? new Set([keyOf(level.gate.x, level.gate.y)])
    : null;
}

function solidAt(level, x, y) {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (!isFloor(level.maze, cx, cy)) return true;
  return Boolean(
    level.gate && !level.gate.open && level.gate.x === cx && level.gate.y === cy);
}

function moveAxis(level, dx, dy) {
  const p = level.player;
  const r = PLAYER.radius;
  p.x += dx;
  if (dx !== 0) {
    const edge = dx > 0 ? p.x + r : p.x - r;
    if (solidAt(level, edge, p.y - r + 0.02) || solidAt(level, edge, p.y + r - 0.02)) {
      p.x = dx > 0 ? Math.floor(edge) - r - 0.001 : Math.floor(edge) + 1 + r + 0.001;
    }
  }
  p.y += dy;
  if (dy !== 0) {
    const edge = dy > 0 ? p.y + r : p.y - r;
    if (solidAt(level, p.x - r + 0.02, edge) || solidAt(level, p.x + r - 0.02, edge)) {
      p.y = dy > 0 ? Math.floor(edge) - r - 0.001 : Math.floor(edge) + 1 + r + 0.001;
    }
  }
}

function burst(level, x, y, colour, count = 16) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const v = 0.7 + Math.random() * 1.6;
    level.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.5, age: 0, colour,
      size: 0.035 + Math.random() * 0.05,
    });
  }
}

export function say(level, text, seconds = 4) {
  level.message = text;
  level.messageT = seconds;
}

// Ask the keeper to walk to a cell (the mouse). The keeper only
// plans routes through corridors the lantern has already revealed:
// clicking a known cell walks there, clicking into the dark walks
// to the edge of the known map nearest the click, and the rest is
// exploration. That keeps the mouse a planner, not a solver.
// Returns a short outcome word for sound and message.
export function walkTo(level, goal) {
  const p = level.player;
  const from = { x: Math.floor(p.x), y: Math.floor(p.y) };
  if (!isFloor(level.maze, goal.x, goal.y)) return 'wall';
  const gate = level.gate && !level.gate.open ? level.gate : null;
  const gateGoal = gate && goal.x === gate.x && goal.y === gate.y;
  const known = (c) =>
    level.explored.has(keyOf(c.x, c.y)) ||
    (c.x === from.x && c.y === from.y);
  const unknown = new Set();
  for (const cell of floorCells(level.maze)) {
    if (!known(cell)) unknown.add(keyOf(cell.x, cell.y));
  }
  if (gate) unknown.add(keyOf(gate.x, gate.y));
  const knownPath = (target) => findPath(level.maze, from, target, unknown);

  if (!gateGoal && known(goal)) {
    const path = knownPath(goal);
    if (path) {
      p.path = path;
      level.pendingGoal = null;
      return 'walking';
    }
  }

  // Into the dark: the frontier cell (known floor beside unknown
  // floor) that looks most promising for this click.
  const reach = distancesFrom(level.maze, from, unknown);
  let best = null;
  let bestScore = Infinity;
  for (const cell of floorCells(level.maze)) {
    if (!known(cell) || (cell.x === from.x && cell.y === from.y)) continue;
    const d = reach[cell.y * level.maze.cols + cell.x];
    if (d < 0) continue;
    const touchesDark = [
      { x: cell.x + 1, y: cell.y }, { x: cell.x - 1, y: cell.y },
      { x: cell.x, y: cell.y + 1 }, { x: cell.x, y: cell.y - 1 },
    ].some((c) => isFloor(level.maze, c.x, c.y) && !known(c) &&
      !(gate && c.x === gate.x && c.y === gate.y));
    if (!touchesDark) continue;
    const score =
      Math.abs(cell.x - goal.x) + Math.abs(cell.y - goal.y) + d * 0.22;
    if (score < bestScore) {
      bestScore = score;
      best = cell;
    }
  }

  // The gate, once seen: walk up to it when it is the click, when
  // the key is in hand (it opens on arrival and the keeper carries
  // on beyond), or when there is no frontier left to explore.
  // Without the key and with dark corridors still to try, exploring
  // around a shortcut gate beats rattling its bars.
  if (gate && known(gate) && (gateGoal || level.hasKey || !best)) {
    const full = findPath(level.maze, from, goal, null);
    const gateBars = gateGoal ||
      (full && full.some((c) => c.x === gate.x && c.y === gate.y));
    if (gateBars) {
      const neighbours = [
        { x: gate.x + 1, y: gate.y }, { x: gate.x - 1, y: gate.y },
        { x: gate.x, y: gate.y + 1 }, { x: gate.x, y: gate.y - 1 },
      ].filter((c) => isFloor(level.maze, c.x, c.y) && known(c));
      const routes = neighbours
        .map((c) => knownPath(c))
        .filter(Boolean)
        .sort((a, b) => a.length - b.length);
      if (routes.length) {
        p.path = routes[0];
        level.pendingGoal = level.hasKey && !gateGoal ? { ...goal } : null;
        return level.hasKey ? 'gate-with-key' : 'gate-locked';
      }
    }
  }

  if (best) {
    p.path = knownPath(best) || [];
    level.pendingGoal = null;
    return 'frontier';
  }
  return gate ? 'gate-locked' : 'unreachable';
}

function updateWisps(level, dt, rng) {
  for (const wisp of level.wisps) {
    if (wisp.wait > 0) {
      wisp.wait -= dt;
      continue;
    }
    if (!wisp.path.length) {
      const here = { x: Math.floor(wisp.x), y: Math.floor(wisp.y) };
      const spots = floorCells(level.maze).filter(
        (c) => Math.abs(c.x - here.x) + Math.abs(c.y - here.y) > 7);
      const target = spots[Math.floor(rng.next() * spots.length)];
      wisp.path = findPath(level.maze, here, target, blockedCells(level)) || [];
      if (!wisp.path.length) wisp.wait = 1;
      continue;
    }
    const next = wisp.path[0];
    const tx = next.x + 0.5;
    const ty = next.y + 0.5;
    const dx = tx - wisp.x;
    const dy = ty - wisp.y;
    const dist = Math.hypot(dx, dy);
    const step = wisp.speed * dt;
    if (dist <= step) {
      wisp.x = tx;
      wisp.y = ty;
      wisp.path.shift();
      if (!wisp.path.length) wisp.wait = 0.6 + rng.next() * 1.2;
    } else {
      wisp.x += (dx / dist) * step;
      wisp.y += (dy / dist) * step;
    }
  }
}

// Advance the level. `input` is {x, y, sprint} from the keys;
// `emit(name, data)` reports events for sound and score.
export function updateLevel(level, dt, input, emit, rng) {
  const p = level.player;
  level.time += dt;
  if (level.messageT > 0) level.messageT -= dt;
  if (p.invulnerable > 0) p.invulnerable -= dt;

  // --- movement: keys win over a mouse path -------------------------
  let mx = input.x;
  let my = input.y;
  if (mx !== 0 || my !== 0) {
    p.path = [];
    level.pendingGoal = null;
  }
  if (mx === 0 && my === 0 && p.path.length) {
    const next = p.path[0];
    const dx = next.x + 0.5 - p.x;
    const dy = next.y + 0.5 - p.y;
    if (Math.hypot(dx, dy) < 0.08) {
      p.path.shift();
    } else {
      mx = dx;
      my = dy;
    }
  }
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  p.sprinting = p.moving && input.sprint && level.oil > 0;
  if (p.moving) {
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
    let speed = p.sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
    if (level.oil <= 0) speed *= 0.72;
    const beforeX = p.x;
    const beforeY = p.y;
    moveAxis(level, mx * speed * dt, my * speed * dt);
    const travelled = Math.hypot(p.x - beforeX, p.y - beforeY);
    p.walkPhase += travelled * 6;
    p.stepAcc += travelled;
    if (p.stepAcc > 0.5) {
      p.stepAcc = 0;
      emit('step', { sprint: p.sprinting });
    }
    if (travelled < speed * dt * 0.25 && (input.x !== 0 || input.y !== 0)) {
      if (!level.bumpCool || level.bumpCool <= 0) {
        emit('bump');
        level.bumpCool = 0.35;
      }
    }
  }
  if (level.bumpCool > 0) level.bumpCool -= dt;

  // --- counting: steps, explored map, oil ---------------------------
  const cellX = Math.floor(p.x);
  const cellY = Math.floor(p.y);
  if (cellX !== p.cellX || cellY !== p.cellY) {
    p.cellX = cellX;
    p.cellY = cellY;
    level.steps++;
    level.visited.add(keyOf(cellX, cellY));
  }
  const reveal = level.oil > 0 ? 4.4 : 2.7;
  for (let y = Math.floor(p.y - reveal); y <= p.y + reveal; y++) {
    for (let x = Math.floor(p.x - reveal); x <= p.x + reveal; x++) {
      if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= reveal &&
          x >= 0 && y >= 0 && x < level.maze.cols && y < level.maze.rows) {
        level.explored.add(keyOf(x, y));
      }
    }
  }
  level.oil = Math.max(0, level.oil - dt * (p.sprinting ? 2.1 : 1));

  // --- pickups -------------------------------------------------------
  const near = (c) => Math.hypot(c.x + 0.5 - p.x, c.y + 0.5 - p.y) < 0.62;
  for (const fly of level.fireflies) {
    if (!fly.taken && near(fly)) {
      fly.taken = true;
      level.firefliesGot++;
      burst(level, fly.x + 0.5, fly.y + 0.5, '#ffd98a');
      say(level, `Firefly ${level.firefliesGot} of ${level.fireflies.length} joins the lantern.`);
      emit('firefly', { count: level.firefliesGot, score: SCORE.firefly });
    }
  }
  for (const flask of level.flasks) {
    if (!flask.taken && near(flask)) {
      flask.taken = true;
      level.oil = Math.min(level.oilMax + 40, level.oil + 40);
      burst(level, flask.x + 0.5, flask.y + 0.5, '#ffb84d');
      say(level, 'Lantern oil topped up. The garden brightens.');
      emit('oil', { score: SCORE.oilFlask });
    }
  }
  if (!level.key.taken && near(level.key)) {
    level.key.taken = true;
    level.hasKey = true;
    burst(level, level.key.x + 0.5, level.key.y + 0.5, '#ffd166', 22);
    say(level, 'The brass key! Now find the gate it fits.', 5);
    emit('key', { score: SCORE.key });
  }
  if (level.gate && !level.gate.open &&
      Math.hypot(level.gate.x + 0.5 - p.x, level.gate.y + 0.5 - p.y) < 1.15) {
    if (level.hasKey) {
      level.gate.open = true;
      level.hasKey = false;
      burst(level, level.gate.x + 0.5, level.gate.y + 0.5, '#ffd166', 26);
      say(level, 'The brass gate swings open.', 5);
      emit('gate', { score: SCORE.gate });
      if (level.pendingGoal) {
        const goal = level.pendingGoal;
        level.pendingGoal = null;
        walkTo(level, goal);
      }
    } else if (!level.lockedCool || level.lockedCool <= 0) {
      say(level, 'Locked. A brass keyhole waits for its key.', 3.5);
      emit('locked');
      level.lockedCool = 2.5;
    }
  }
  if (level.lockedCool > 0) level.lockedCool -= dt;

  // --- wisps ---------------------------------------------------------
  updateWisps(level, dt, rng);
  if (p.invulnerable <= 0) {
    for (const wisp of level.wisps) {
      if (Math.hypot(wisp.x - p.x, wisp.y - p.y) < 0.58) {
        level.penalty += SCORE.wispPenaltySeconds;
        level.oil = Math.max(0, level.oil - 12);
        p.x = level.start.x + 0.5;
        p.y = level.start.y + 0.5;
        p.path = [];
        p.invulnerable = 2.5;
        burst(level, p.x, p.y, '#b9c6ff', 24);
        say(level, `A wisp brushes the lantern! +${SCORE.wispPenaltySeconds}s, back to the gate.`, 5);
        emit('wisp');
        break;
      }
    }
  }

  // --- particles -----------------------------------------------------
  for (const particle of level.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.92;
    particle.vy *= 0.92;
  }
  level.particles = level.particles.filter((pt) => pt.age < pt.life);

  // --- the way out ---------------------------------------------------
  if (!level.finished &&
      Math.hypot(level.exit.x + 0.5 - p.x, level.exit.y + 0.5 - p.y) < 0.55) {
    level.finished = true;
    burst(level, p.x, p.y, '#7cfc9b', 40);
    emit('exit');
  }
}

export function exploredPercent(level) {
  let seen = 0;
  for (const key of level.explored) {
    const [x, y] = key.split(',').map(Number);
    if (isFloor(level.maze, x, y)) seen++;
  }
  return Math.min(100, Math.round((seen / level.floorCount) * 100));
}

export function levelClock(level) {
  return level.time + level.penalty;
}
