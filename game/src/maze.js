// maze.js — growing the hedge maze and finding ways through it.
//
// The maze is a grid of wall and floor cells with odd dimensions, so
// corridors live on odd coordinates and hedges between them. It is
// carved by a randomised depth-first walk, then a few extra hedges
// are knocked through so the garden has loops: a wrong turn should
// cost time and lantern oil, not end the run in a dead end with no
// way back but the way you came.

export const WALL = 1;
export const FLOOR = 0;

const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function generateMaze(cols, rows, loops, rng) {
  const grid = new Uint8Array(cols * rows).fill(WALL);
  const at = (x, y) => y * cols + x;
  const stack = [{ x: 1, y: 1 }];
  grid[at(1, 1)] = FLOOR;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.x * 2, y: cell.y + d.y * 2, dx: d.x, dy: d.y }))
      .filter(
        (c) =>
          c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 &&
          grid[at(c.x, c.y)] === WALL,
      );
    if (!options.length) {
      stack.pop();
      continue;
    }
    const next = rng.pick(options);
    grid[at(cell.x + next.dx, cell.y + next.dy)] = FLOOR;
    grid[at(next.x, next.y)] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
  // Knock through a few hedges to make loops and shortcuts.
  let knocked = 0;
  let guard = loops * 40;
  while (knocked < loops && guard-- > 0) {
    const x = rng.int(1, cols - 2);
    const y = rng.int(1, rows - 2);
    if (grid[at(x, y)] !== WALL) continue;
    const horizontal = grid[at(x - 1, y)] === FLOOR && grid[at(x + 1, y)] === FLOOR;
    const vertical = grid[at(x, y - 1)] === FLOOR && grid[at(x, y + 1)] === FLOOR;
    if (horizontal !== vertical) {
      grid[at(x, y)] = FLOOR;
      knocked++;
    }
  }
  return { cols, rows, grid };
}

export function isFloor(maze, x, y) {
  return (
    x >= 0 && y >= 0 && x < maze.cols && y < maze.rows &&
    maze.grid[y * maze.cols + x] === FLOOR
  );
}

export function floorCells(maze) {
  const cells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (isFloor(maze, x, y)) cells.push({ x, y });
    }
  }
  return cells;
}

// Breadth-first distances from a cell. `blocked` is an optional Set of
// "x,y" keys treated as walls (the closed brass gate).
export function distancesFrom(maze, start, blocked) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[start.y * maze.cols + start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const d = dist[cell.y * maze.cols + cell.x];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      if (!isFloor(maze, nx, ny)) continue;
      if (blocked && blocked.has(nx + ',' + ny)) continue;
      if (dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = d + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// The shortest corridor path between two cells, start excluded and
// goal included, or null when there is no way through.
export function findPath(maze, start, goal, blocked) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [start];
  prev[start.y * maze.cols + start.x] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === goal.x && cell.y === goal.y) break;
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      if (!isFloor(maze, nx, ny)) continue;
      if (blocked && blocked.has(nx + ',' + ny)) continue;
      if (prev[ny * maze.cols + nx] !== -2) continue;
      prev[ny * maze.cols + nx] = cell.y * maze.cols + cell.x;
      queue.push({ x: nx, y: ny });
    }
  }
  const goalIndex = goal.y * maze.cols + goal.x;
  if (prev[goalIndex] === -2) return null;
  const path = [];
  for (let i = goalIndex; i !== -1; i = prev[i]) {
    path.push({ x: i % maze.cols, y: Math.floor(i / maze.cols) });
  }
  path.reverse();
  path.shift();
  return path;
}

// Dead ends make the best hiding places: fireflies and oil flasks
// reward the player who checks the corridor that goes nowhere.
export function deadEnds(maze) {
  return floorCells(maze).filter((cell) => {
    let open = 0;
    for (const dir of DIRS) {
      if (isFloor(maze, cell.x + dir.x, cell.y + dir.y)) open++;
    }
    return open === 1;
  });
}

export function farthestCell(maze, start, blocked) {
  const dist = distancesFrom(maze, start, blocked);
  let best = start;
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[y * maze.cols + x];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return { cell: best, distance: bestDist, dist };
}
