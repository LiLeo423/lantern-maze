// main.js — Lantern Maze: screens, the run, and the clock.
//
// A run is three depths of night garden. This module owns the
// screens (title, playing, paused, depth clear, home), the score
// that carries between depths, and the fixed-step loop that keeps
// the keeper's walk smooth on any display. The maze itself lives
// in world.js; the painting in render.js; keys and mouse in
// input.js. Nothing here reaches the network: open index.html and
// play, cable in or out.

import { VIEW, LEVELS, SCORE } from './config.js';
import { buildLevel, updateLevel, walkTo, say, levelClock } from './world.js';
import { drawGame, screenToCell } from './render.js';
import { Input } from './input.js';
import { GardenAudio } from './audio.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas, VIEW);
const audio = new GardenAudio();

const game = {
  screen: 'title',
  level: null,
  buttons: [],
  hoveredId: null,
  run: freshRun(),
  rng: makeRng((Date.now() % 2147483647) || 7),
};

function freshRun() {
  return {
    score: 0,
    totalTime: 0,
    totalSteps: 0,
    totalFireflies: 0,
    rating: '',
    seedBase: Math.floor(Math.random() * 1_000_000_000) + 1,
  };
}

function startDepth(index) {
  game.level = buildLevel(index, game.run.seedBase + index * 7919);
  game.screen = 'playing';
  refreshButtons();
}

function startRun() {
  game.run = freshRun();
  startDepth(0);
}

function refreshButtons() {
  const cx = VIEW.width / 2;
  if (game.screen === 'title') {
    game.buttons = [
      { id: 'start', label: '▶  Start the run', x: cx - 170, y: 584, w: 340, h: 58 },
    ];
  } else if (game.screen === 'paused') {
    game.buttons = [
      { id: 'resume', label: 'Resume', x: cx - 150, y: 486, w: 300, h: 52 },
      { id: 'restart', label: 'Restart this depth', x: cx - 150, y: 552, w: 300, h: 52 },
      { id: 'title', label: 'Back to title', x: cx - 150, y: 618, w: 300, h: 52 },
    ];
  } else if (game.screen === 'levelclear') {
    game.buttons = [
      {
        id: 'next',
        label: `▶  Into depth ${game.level.index + 2}: ${LEVELS[game.level.index + 1].name}`,
        x: cx - 230, y: 548, w: 460, h: 58,
      },
    ];
  } else if (game.screen === 'win') {
    game.buttons = [
      { id: 'again', label: '▶  Another night, another garden', x: cx - 230, y: 580, w: 460, h: 58 },
    ];
  } else {
    game.buttons = [];
  }
  input.setButtons(game.buttons);
}

function keeperRating(run) {
  if (run.totalTime < 300 && run.totalFireflies >= 24) return '★★★  Lantern Keeper';
  if (run.totalTime < 480) return '★★☆  Garden Walker';
  return '★☆☆  Home Safe';
}

function onEvent(name, data = {}) {
  if (data.score) game.run.score += data.score;
  switch (name) {
    case 'step': audio.step(data.sprint); break;
    case 'bump': audio.bump(); break;
    case 'firefly': audio.firefly(data.count); break;
    case 'oil': audio.oil(); break;
    case 'key': audio.key(); break;
    case 'gate': audio.gate(); break;
    case 'locked': audio.locked(); break;
    case 'wisp': audio.wisp(); break;
    case 'exit': finishDepth(); break;
    default: break;
  }
}

function finishDepth() {
  const level = game.level;
  game.run.score += SCORE.levelClear;
  game.run.totalTime += levelClock(level);
  game.run.totalSteps += level.steps;
  game.run.totalFireflies += level.firefliesGot;
  if (level.index >= LEVELS.length - 1) {
    game.run.rating = keeperRating(game.run);
    game.screen = 'win';
    audio.win();
  } else {
    game.screen = 'levelclear';
    audio.clear();
  }
  refreshButtons();
}

function pressButton(id) {
  audio.wake();
  audio.click();
  if (id === 'start' || id === 'again') startRun();
  else if (id === 'next') startDepth(game.level.index + 1);
  else if (id === 'resume') {
    game.screen = 'playing';
    refreshButtons();
  } else if (id === 'restart') startDepth(game.level.index);
  else if (id === 'title') {
    game.screen = 'title';
    game.level = buildLevel(0, game.run.seedBase);
    refreshButtons();
  }
}

function handlePresses() {
  for (const code of input.takePresses()) {
    audio.wake();
    if (code === 'KeyM') {
      const muted = audio.toggleMute();
      if (game.level) say(game.level, muted ? 'Sound off.' : 'Sound on.', 2);
      continue;
    }
    if (game.screen === 'playing') {
      if (code === 'KeyP' || code === 'Escape') {
        game.screen = 'paused';
        refreshButtons();
      } else if (code === 'KeyR') {
        startDepth(game.level.index);
      }
    } else if (game.screen === 'paused') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') {
        game.screen = 'playing';
        refreshButtons();
      }
    } else if (code === 'Enter' || code === 'Space') {
      if (game.screen === 'title' || game.screen === 'win') startRun();
      else if (game.screen === 'levelclear') startDepth(game.level.index + 1);
    }
  }
}

function handleClicks() {
  for (const click of input.takeClicks()) {
    audio.wake();
    const button = input.buttonAt(click);
    if (button) {
      pressButton(button.id);
      continue;
    }
    if (game.screen !== 'playing' || !game.level) continue;
    const inMaze =
      click.x >= VIEW.mazeX && click.x <= VIEW.mazeX + VIEW.mazeW &&
      click.y >= VIEW.mazeY && click.y <= VIEW.mazeY + VIEW.mazeH;
    if (!inMaze) continue;
    const goal = screenToCell(game.level, click);
    const outcome = walkTo(game.level, goal);
    if (outcome === 'walking') {
      audio.click();
    } else if (outcome === 'frontier') {
      say(game.level, 'Into the dark — the keeper plans only through explored corridors.', 3.5);
      audio.click();
    } else if (outcome === 'gate-locked') {
      say(game.level, 'The brass gate bars that way — find its key first.', 4);
      audio.locked();
    } else if (outcome === 'gate-with-key') {
      say(game.level, 'You hold the key. Walk up to the gate.', 4);
      audio.click();
    } else if (outcome === 'wall') {
      say(game.level, 'That is hedge, not corridor. Click a path.', 3);
    } else {
      say(game.level, 'No way through from here.', 3);
    }
  }
}

// A preview garden behind the title, so the first thing seen is
// the maze itself, lantern lit, exit glowing.
game.level = buildLevel(0, game.run.seedBase);
refreshButtons();

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(nowMs) {
  const now = nowMs / 1000;
  let dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  handlePresses();
  handleClicks();
  const hovered = input.hoveredButton();
  game.hoveredId = hovered ? hovered.id : null;
  canvas.style.cursor = hovered ? 'pointer' : 'default';

  if (game.screen === 'playing') {
    accumulator += dt;
    const direction = input.direction();
    while (accumulator >= STEP) {
      updateLevel(game.level, STEP, direction, onEvent, game.rng);
      accumulator -= STEP;
      if (game.screen !== 'playing') {
        accumulator = 0;
        break;
      }
    }
  } else if (game.screen === 'title') {
    // Let the preview garden breathe: wisps drift, fireflies pulse,
    // but the clock does not run until the keeper sets out.
    const level = game.level;
    level.messageT = 0;
    for (const particle of level.particles) particle.age += dt;
    level.particles = level.particles.filter((pt) => pt.age < pt.life);
  }
  drawGame(ctx, game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small window for play-testing: the state a screenshot script
// needs to drive the keeper with real keys and clicks.
window.LanternMaze = {
  state() {
    const level = game.level;
    return {
      screen: game.screen,
      score: game.run.score,
      levelIndex: level ? level.index : -1,
      time: level ? levelClock(level) : 0,
      steps: level ? level.steps : 0,
      oil: level ? level.oil : 0,
      hasKey: level ? level.hasKey : false,
      gateOpen: level && level.gate ? level.gate.open : false,
      fireflies: level ? level.firefliesGot : 0,
      explored: level ? level.explored.size : 0,
      player: level ? { x: level.player.x, y: level.player.y } : null,
      exit: level ? { ...level.exit } : null,
      key: level ? { x: level.key.x, y: level.key.y, taken: level.key.taken } : null,
      gate: level && level.gate ? { x: level.gate.x, y: level.gate.y } : null,
      pathLength: level ? level.player.path.length : 0,
    };
  },
};
