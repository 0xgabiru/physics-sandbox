// TOPPLEWORKS — scenes and goals: what is in the arena, and what counts as won.
// A "scene" is a deterministic build: the same seed always places the same
// tower, bridge or target stack, which is what makes ?shot= reproducible.
import { CONFIG, GOALS } from './config.js';
import { mulberry32, range } from './random.js';
import { addBeam, addParticle, createWorld, makeBeam, makeParticle } from './physics.js';

export function newGame(goalId = 'skyline', seed = 1) {
  const world = createWorld();
  const rng = mulberry32(seed);
  const game = {
    world,
    rng,
    goalId,
    goal: GOALS[goalId],
    running: false,
    score: 0,
    bestHeight: 0,
    ballsUsed: 0,
    wrecksLeft: CONFIG.wreckLimit,
    targets: [], // {x, y, hit} for TOPPLE
    testBall: null,
    testState: 'idle', // idle | rolling | won | lost
    holdTimer: 0,
    won: false,
    winTimer: 0,
    message: '',
    messageTimer: 0,
  };
  buildGoalScene(game);
  world.platforms = game.platforms; // physics reads the ledges from the world
  return game;
}

export { buildGoalScene };

function buildGoalScene(game) {
  const { world } = game;
  game.platforms = [];
  if (game.goalId === 'span') {
    // Two platforms with a gap in the middle; the test ball starts on the left.
    game.platforms = [
      { x0: 60, x1: 520, y: 520 },
      { x0: 760, x1: 1220, y: 520 },
    ];
  } else {
    game.platforms = [];
  }
  if (game.goalId === 'topple') {
    // A stack of red target balls on a wooden pyramid, right side.
    const baseY = CONFIG.floorY;
    const stack = [
      [1080, baseY - 16], [1112, baseY - 16],
      [1096, baseY - 48],
      [1096, baseY - 80],
    ];
    for (const [x, y] of stack) {
      const t = addParticle(world, makeParticle(x, y, 16, 1 / 16, 'ball'));
      t.target = true;
      t.homeX = x;
      t.homeY = y;
      game.targets.push(t);
    }
    // Wooden pyramid under the targets.
    const n1 = addParticle(world, makeParticle(1040, baseY, 4, 0, 'node'));
    const n2 = addParticle(world, makeParticle(1150, baseY, 4, 0, 'node'));
    const n3 = addParticle(world, makeParticle(1095, baseY - 90, 4, 1 / 4, 'node'));
    addBeam(world, makeBeam(n1, n3));
    addBeam(world, makeBeam(n2, n3));
    addBeam(world, makeBeam(n1, n2));
  }
}

// A tall, slightly leaning tower of wooden beams — the cover-scene structure.
// Deterministic: same seed, same tower, same collapse.
export function buildTower(world, rng, baseX = 640, baseY = CONFIG.floorY, levels = 9) {
  const width = 120;
  let prevLeft = addParticle(world, makeParticle(baseX - width / 2, baseY, 4, 0, 'node'));
  let prevRight = addParticle(world, makeParticle(baseX + width / 2, baseY, 4, 0, 'node'));
  const lean = 5.5; // pixels of lean per level: the tower is doomed, slowly.
  for (let level = 0; level < levels; level++) {
    const y = baseY - (level + 1) * 52;
    const cx = baseX + lean * (level + 1);
    const w = width - level * 4;
    const left = addParticle(world, makeParticle(cx - w / 2, y, 4, 1 / 4, 'node'));
    const right = addParticle(world, makeParticle(cx + w / 2, y, 4, 1 / 4, 'node'));
    addBeam(world, makeBeam(prevLeft, left));
    addBeam(world, makeBeam(prevRight, right));
    addBeam(world, makeBeam(left, right));
    // Only the bottom three floors get diagonal bracing: above that the
    // rectangles shear under their own lean, which is the collapse.
    if (level < 3) {
      addBeam(world, makeBeam(prevLeft, right));
      addBeam(world, makeBeam(prevRight, left));
    }
    if (level % 3 === 2) {
      // A steel ball rests on every third floor: weight that hurries the fall.
      const ball = addParticle(world, makeParticle(cx + range(rng, -14, 14), y - 18, 15, 1 / 15, 'ball'));
      void ball;
    }
    prevLeft = left;
    prevRight = right;
  }
  return { topX: baseX + lean * levels, topY: baseY - levels * 52 };
}

export function buildBridge(world, rng) {
  // A ready-made truss bridge across the gap: two chords, tied by verticals.
  // End nodes are created once and shared; a duplicated end node once made a
  // zero-length beam whose strain divided by zero and snapped instantly.
  const topStart = addParticle(world, makeParticle(520, 520, 4, 0, 'node'));
  const topEnd = addParticle(world, makeParticle(760, 520, 4, 0, 'node'));
  const botStart = addParticle(world, makeParticle(520, 548, 4, 0, 'node'));
  const botEnd = addParticle(world, makeParticle(760, 548, 4, 0, 'node'));
  const topNodes = [topStart];
  const botNodes = [botStart];
  for (let i = 1; i <= 5; i++) {
    const x = 520 + i * 40;
    topNodes.push(addParticle(world, makeParticle(x, 520 + Math.sin(i * 0.9) * 4, 4, 1 / 4, 'node')));
    botNodes.push(addParticle(world, makeParticle(x, 548, 4, 1 / 4, 'node')));
  }
  topNodes.push(topEnd);
  botNodes.push(botEnd);
  for (let i = 0; i < topNodes.length - 1; i++) {
    addBeam(world, makeBeam(topNodes[i], topNodes[i + 1]));
    addBeam(world, makeBeam(botNodes[i], botNodes[i + 1]));
  }
  for (let i = 1; i <= 5; i++) {
    addBeam(world, makeBeam(topNodes[i], botNodes[i])); // truss verticals
  }
}

export function spawnTestBall(game) {
  const { world } = game;
  const ball = addParticle(world, makeParticle(140, 480, 16, 1 / 16, 'ball'));
  ball.px = ball.x - 420 * (1 / 60); // rolling start to the right
  game.testBall = ball;
  game.testState = 'rolling';
  return ball;
}

export function checkGoals(game, dt) {
  const { world } = game;
  if (game.won) return;
  if (game.goalId === 'skyline') {
    let top = CONFIG.floorY;
    for (const p of world.particles) {
      if (p.kind === 'node' && p.y < top) top = p.y;
    }
    const height = CONFIG.floorY - top;
    if (height > game.bestHeight) game.bestHeight = height;
    game.score = Math.round(game.bestHeight);
    if (top <= CONFIG.skyLineY) {
      game.holdTimer += dt;
      if (game.holdTimer >= CONFIG.goalHoldSeconds) {
        game.won = true;
        game.message = 'SKYLINE REACHED!';
      }
    } else {
      game.holdTimer = 0;
    }
  } else if (game.goalId === 'span') {
    const ball = game.testBall;
    if (game.testState === 'rolling' && ball) {
      if (ball.x > 760 && ball.y < 560) {
        game.testState = 'won';
        game.won = true;
        game.message = 'BRIDGE HOLDS — BALL CROSSED!';
        game.score += 500;
      } else if (ball.y > 620 || ball.x > 1240) {
        game.testState = 'lost';
        game.message = 'The ball fell. Strengthen the bridge and TEST again.';
        game.messageTimer = 4;
      }
    }
  } else if (game.goalId === 'topple') {
    let down = 0;
    for (const t of game.targets) {
      const moved = Math.hypot(t.x - t.homeX, t.y - t.homeY);
      if (moved > 60 || t.y > CONFIG.floorY - 10) down += 1;
    }
    game.score = down * 100;
    if (down === game.targets.length && game.targets.length > 0) {
      game.won = true;
      game.message = 'ALL TARGETS DOWN!';
    }
  }
  if (game.messageTimer > 0) {
    game.messageTimer -= dt;
    if (game.messageTimer <= 0 && !game.won) game.message = '';
  }
}
