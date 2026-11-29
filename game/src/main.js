// TOPPLEWORKS — entry point: wire the canvas, toolbar, loop and goals.
// Play mode runs a fixed-step loop; ?shot= mode renders one settled frame
// for the screenshot script and stops.
import { CONFIG, GOALS, TOOLS } from './config.js';
import { checkGoals, newGame, spawnTestBall, buildGoalScene } from './world.js';
import { drawScene } from './render.js';
import { bindInput } from './input.js';
import { sfx, unlockAudio } from './audio.js';
import { runShot } from './shots.js';
import { stepWorld } from './physics.js';

const DT = 1 / 60;

function buildToolbar(game, input) {
  const bar = document.getElementById('toolbar');
  const buttons = {};
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.id = `tool-${tool.id}`;
    btn.className = 'tool';
    btn.textContent = `${tool.label} [${tool.key === ' ' ? 'Space' : tool.key}]`;
    btn.title = tool.hint;
    btn.addEventListener('click', () => {
      unlockAudio();
      if (tool.id === 'play') togglePlay(game);
      else if (tool.id === 'clear') clearArena(game);
      else if (tool.id === 'goal') nextGoal(game);
      else input.setTool(tool.id);
    });
    bar.appendChild(btn);
    buttons[tool.id] = btn;
  }
  return buttons;
}

function setActiveTool(buttons, id) {
  for (const [key, btn] of Object.entries(buttons)) {
    btn.classList.toggle('active', key === id);
  }
}

function togglePlay(game) {
  game.running = !game.running;
  const btn = document.getElementById('tool-play');
  if (btn) btn.textContent = game.running ? 'Pause [Space]' : 'Play [Space]';
}

function clearArena(game) {
  const { world } = game;
  world.particles = [];
  world.beams = [];
  world.debris = [];
  game.targets = [];
  game.testBall = null;
  game.testState = 'idle';
  game.won = false;
  game.message = '';
  game.score = 0;
  game.bestHeight = 0;
  game.wrecksLeft = CONFIG.wreckLimit;
  game.ballsUsed = 0;
}

function nextGoal(game) {
  const ids = Object.keys(GOALS);
  const next = ids[(ids.indexOf(game.goalId) + 1) % ids.length];
  game.goalId = next;
  game.goal = GOALS[next];
  // A new goal needs its own arena: clear, then build that goal's scene
  // (platforms for SPAN, target stack for TOPPLE) into THIS world.
  clearArena(game);
  buildGoalScene(game);
  game.world.platforms = game.platforms;
  game.message = `${game.goal.name}: ${game.goal.blurb}`;
  game.messageTimer = 4;
  updateGoalLabel(game);
}

function updateGoalLabel(game) {
  const el = document.getElementById('goal-label');
  if (el) el.textContent = `${game.goal.name} — ${game.goal.blurb}`;
  const testBtn = document.getElementById('test-btn');
  if (testBtn) testBtn.style.display = game.goalId === 'span' ? '' : 'none';
}

function updateHud(game) {
  const score = document.getElementById('score');
  if (score) score.textContent = `Score ${game.score} · Parts ${game.world.beams.length + game.world.particles.filter((p) => p.kind === 'ball').length} · Wrecks ${game.wrecksLeft}`;
}

// ---- boot: canvas, game, toolbar, loop ----

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = CONFIG.width;
  canvas.height = CONFIG.height;

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const game = newGame('skyline', 1);
  game.world.onBreak = (x, y) => sfx('break');

  const ui = {
    setActiveTool: (id) => setActiveTool(buttons, id),
    togglePlay: () => togglePlay(game),
    clearArena: () => clearArena(game),
    nextGoal: () => nextGoal(game),
    testBridge: () => {
      if (game.goalId === 'span' && game.testState === 'idle') spawnTestBall(game);
    },
    sfx,
    flash: (text) => {
      game.message = text;
      game.messageTimer = 3;
    },
  };
  const buttons = buildToolbar(game, { setTool: (id) => input.setTool(id) });
  const input = bindInput(game, canvas, ui);
  // Rebuild the toolbar's Play button handler now that input exists.
  updateGoalLabel(game);
  setActiveTool(buttons, 'beam');

  // TEST button lives in the status bar for the SPAN goal.
  const testBtn = document.getElementById('test-btn');
  if (testBtn) {
    testBtn.addEventListener('click', () => {
      if (game.goalId === 'span' && game.testState === 'idle') {
        spawnTestBall(game);
        game.running = true;
      }
    });
  }

  if (shot) {
    runShot(ctx, game);
    updateHud(game);
    return; // one settled frame; the shot script captures it.
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.running) {
      acc += elapsed;
      while (acc >= DT) {
        stepWorld(game.world, DT);
        checkGoals(game, DT);
        acc -= DT;
      }
      if (game.won && !game.winChimed) {
        game.winChimed = true;
        sfx('win');
      }
    }
    drawScene(ctx, game, input.ghost);
    updateHud(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', boot);
