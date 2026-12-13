// config.js — Lantern Maze tuning: levels, palette, and pacing.
//
// The whole game is tuned from here so the other modules stay about
// mechanism, not numbers. A run is three hand-shaped depths of the
// same night garden: each maze is bigger, darker, and patrolled by
// more wisps, and the brass gate moves from a shortcut to a necessity.

export const VIEW = {
  width: 1280,
  height: 800,
  mazeX: 28,
  mazeY: 108,
  mazeW: 872,
  mazeH: 640,
  panelX: 928,
  panelW: 324,
};

export const PALETTE = {
  night: '#0b1026',
  nightDeep: '#070a1a',
  panel: '#121936',
  panelEdge: '#2a3565',
  ink: '#eef1ff',
  inkDim: '#a7b0d8',
  amber: '#ffb84d',
  amberSoft: '#ffd98a',
  ember: '#ff7a45',
  teal: '#2dd4bf',
  moss: '#3f7d5a',
  wallTop: '#5d6fc0',
  wallFace: '#35447f',
  wallDark: '#1b2450',
  floorA: '#2b3768',
  floorB: '#26315e',
  floorSeenA: '#4a5da3',
  floorSeenB: '#425491',
  exit: '#7CFC9B',
  danger: '#ff5d73',
  key: '#ffd166',
};

export const LEVELS = [
  {
    name: 'First Garden',
    cols: 25,
    rows: 17,
    loops: 14,
    fireflies: 8,
    oilFlasks: 3,
    wisps: 1,
    gateOnPath: false,
    oilSeconds: 150,
    blurb: 'Learn the lantern. The gate guards a shortcut.',
  },
  {
    name: 'Hedge Rows',
    cols: 31,
    rows: 21,
    loops: 18,
    fireflies: 12,
    oilFlasks: 4,
    wisps: 2,
    gateOnPath: true,
    oilSeconds: 165,
    blurb: 'The brass gate bars the way out. Find the key.',
  },
  {
    name: 'The Deep Garden',
    cols: 37,
    rows: 25,
    loops: 22,
    fireflies: 16,
    oilFlasks: 5,
    wisps: 3,
    gateOnPath: true,
    oilSeconds: 180,
    blurb: 'Three wisps, one key, and a long way home.',
  },
];

export const PLAYER = {
  speed: 4.6, // cells per second
  sprintSpeed: 6.8,
  radius: 0.32, // in cells, for wall collision
  lanternCells: 5.2,
  dimLanternCells: 2.6,
};

export const SCORE = {
  firefly: 100,
  oilFlask: 25,
  key: 150,
  gate: 150,
  levelClear: 500,
  wispPenaltySeconds: 5,
};
