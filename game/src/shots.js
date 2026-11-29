// TOPPLEWORKS — screenshot scenes: deterministic setups for ?shot=.
// Each scene builds the same arena from a fixed seed, runs a fixed number of
// physics steps, then draws one frame. The Playwright shot script waits for
// window.__shotReady before capturing, so the picture is always settled.
//   ?shot=cover  — tower mid-collapse, wrecking ball swinging (the cover)
//   ?shot=flight — test ball rolling across a bridge over the gap
//   ?shot=build  — build mode: ghost beam preview, toolbar on Beam
//   ?shot=tower  — tower standing at the sky line, GOAL! banner
import { CONFIG, GOALS } from './config.js';
import { buildBridge, buildTower, newGame, spawnTestBall } from './world.js';
import { addBeam, addParticle, makeBeam, makeParticle, stepWorld } from './physics.js';
import { drawScene } from './render.js';

const DT = 1 / 60;

function runSteps(game, count) {
  for (let i = 0; i < count; i++) stepWorld(game.world, DT);
}

function hangWreckingBall(game, ballX, ballY) {
  const { world } = game;
  const anchor = addParticle(world, makeParticle(640, 46, 4, 0, 'anchor'));
  const ball = addParticle(world, makeParticle(ballX, ballY, 26, 1 / 60, 'wreck'));
  ball.px = ball.x - 320 * DT; // swinging in from the left
  addBeam(world, makeBeam(anchor, ball, 'chain'));
  return ball;
}

export function runShot(ctx, game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || 'cover';
  const { world, rng } = game;

  // Keep the goal text (canvas hint + status bar) in sync with the scene:
  // the flight shot is the SPAN goal, not SKYLINE.
  function syncGoal() {
    game.goal = GOALS[game.goalId];
    const label = document.getElementById('goal-label');
    if (label) label.textContent = `${game.goal.name} — ${game.goal.blurb}`;
    const testBtn = document.getElementById('test-btn');
    if (testBtn) testBtn.style.display = game.goalId === 'span' ? '' : 'none';
  }

  if (shot === 'cover') {
    game.goalId = 'skyline';
    syncGoal();
    buildTower(world, rng, 640, CONFIG.floorY, 9);
    // A few steel balls dropped on the tower's left shoulder: extra weight.
    addParticle(world, makeParticle(560, 300, 15, 1 / 15, 'ball'));
    addParticle(world, makeParticle(700, 260, 15, 1 / 15, 'ball'));
    hangWreckingBall(game, 430, 300);
    game.running = true;
    runSteps(game, 160); // mid-collapse: tall, leaning hard, beams snapping
    game.message = '';
  } else if (shot === 'flight') {
    game.goalId = 'span';
    syncGoal();
    game.platforms = [
      { x0: 60, x1: 520, y: 520 },
      { x0: 760, x1: 1220, y: 520 },
    ];
    world.platforms = game.platforms;
    buildBridge(world, rng);
    const ball = spawnTestBall(game);
    ball.x = 620; // mid-span, on the bridge, rolling right
    ball.y = 496;
    ball.px = ball.x - 240 * DT;
    ball.py = ball.y;
    game.running = true;
    runSteps(game, 40);
    game.message = '';
  } else if (shot === 'build') {
    game.goalId = 'skyline';
    syncGoal();
    // A half-built tower base, and the player's next beam as a ghost preview.
    buildTower(world, rng, 640, CONFIG.floorY, 3);
    game.running = false;
    game.ghostPreview = { x0: 560, y0: 480, x1: 700, y1: 400, ok: true };
    runSteps(game, 2);
    game.message = '';
  } else if (shot === 'tower') {
    game.goalId = 'skyline';
    syncGoal();
    // A straight, stable tower: no lean, cross-braced, reaching the sky line.
    let prevLeft = addParticle(world, makeParticle(580, CONFIG.floorY, 4, 0, 'node'));
    let prevRight = addParticle(world, makeParticle(700, CONFIG.floorY, 4, 0, 'node'));
    for (let level = 0; level < 9; level++) {
      const y = CONFIG.floorY - (level + 1) * 52;
      const left = addParticle(world, makeParticle(580, y, 4, 1 / 4, 'node'));
      const right = addParticle(world, makeParticle(700, y, 4, 1 / 4, 'node'));
      addBeam(world, makeBeam(prevLeft, left));
      addBeam(world, makeBeam(prevRight, right));
      addBeam(world, makeBeam(left, right));
      addBeam(world, makeBeam(prevLeft, right));
      addBeam(world, makeBeam(prevRight, left));
      prevLeft = left;
      prevRight = right;
    }
    // A star ball crowns the tower.
    const crown = addParticle(world, makeParticle(640, 140, 16, 1 / 16, 'ball'));
    crown.target = false;
    game.running = true;
    runSteps(game, 200);
    game.won = true;
    game.message = 'SKYLINE REACHED!';
  }

  drawScene(ctx, game, game.ghostPreview || null);
  window.__shotReady = true;
  return shot;
}
