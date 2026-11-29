// TOPPLEWORKS — mouse + keyboard: build with drag, spawn with click,
// swing the wrecking ball, pause with Space. All coordinates are canvas
// pixels; the toolbar is DOM, the arena is the canvas.
import { CONFIG } from './config.js';
import { addBeam, addParticle, makeBeam, makeParticle, removeParticle } from './physics.js';

function canvasPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function nearestNode(world, x, y, maxDist = CONFIG.snapRadius) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.particles) {
    if (p.kind !== 'node' || p.dead) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function snap(x, y) {
  const g = CONFIG.snapGrid;
  return { x: Math.round(x / g) * g, y: Math.round(y / g) * g };
}

function beamAt(world, x, y) {
  for (const beam of world.beams) {
    const { a, b } = beam;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (len * len)));
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    if (Math.hypot(x - px, y - py) < 9) return beam;
  }
  return null;
}

export function bindInput(game, canvas, ui) {
  const { world } = game;
  const state = {
    tool: 'beam',
    dragging: false,
    dragStart: null,
    dragNode: null,
    wreckBall: null,
    wreckHeld: false,
    ghost: null,
  };

  function setTool(id) {
    state.tool = id;
    state.dragging = false;
    state.ghost = null;
    ui.setActiveTool(id);
  }

  function placeBeam(x0, y0, x1, y1) {
    const a0 = nearestNode(world, x0, y0) || addParticle(world, makeParticle(x0, y0, 4, 1 / 4, 'node'));
    const a1 = nearestNode(world, x1, y1) || addParticle(world, makeParticle(x1, y1, 4, 1 / 4, 'node'));
    if (a0 === a1) return false;
    if (world.beams.length >= CONFIG.maxBeams) return false;
    const len = Math.hypot(a1.x - a0.x, a1.y - a0.y);
    if (len < 24 || len > 320) return false;
    addBeam(world, makeBeam(a0, a1, 'wood'));
    ui.sfx('snap');
    return true;
  }

  function spawnBall(x, y) {
    const balls = world.particles.filter((p) => p.kind === 'ball').length;
    if (balls >= CONFIG.maxBalls) return;
    const ball = addParticle(world, makeParticle(x, y, 16, 1 / 16, 'ball'));
    ball.px = ball.x;
    ball.py = ball.y;
    game.ballsUsed += 1;
    ui.sfx('drop');
  }

  function spawnWreck(x, y) {
    if (game.wrecksLeft <= 0) {
      ui.flash('No wrecking balls left — press Clear to reset.');
      return;
    }
    game.wrecksLeft -= 1;
    const anchor = addParticle(world, makeParticle(640, 46, 4, 0, 'anchor'));
    const ball = addParticle(world, makeParticle(x, y, 26, 1 / 60, 'wreck'));
    addBeam(world, makeBeam(anchor, ball, 'chain'));
    state.wreckBall = ball;
    ui.sfx('drop');
  }

  canvas.addEventListener('mousedown', (event) => {
    const pos = canvasPos(canvas, event);
    if (state.tool === 'beam') {
      const s = snap(pos.x, pos.y);
      state.dragging = true;
      state.dragStart = s;
    } else if (state.tool === 'ball') {
      spawnBall(pos.x, pos.y);
    } else if (state.tool === 'wreck') {
      // Grab the hanging wrecking ball to drag it, otherwise hang a new one.
      const ball = state.wreckBall;
      if (ball && !ball.dead && Math.hypot(ball.x - pos.x, ball.y - pos.y) < ball.radius + 10) {
        state.wreckHeld = true;
      } else {
        spawnWreck(pos.x, Math.min(pos.y, 320));
      }
    } else if (state.tool === 'erase') {
      const node = nearestNode(world, pos.x, pos.y, 14);
      if (node) {
        removeParticle(world, node);
        ui.sfx('erase');
        return;
      }
      const beam = beamAt(world, pos.x, pos.y);
      if (beam) {
        beam.broken = true;
        ui.sfx('erase');
        return;
      }
      for (const p of world.particles) {
        if ((p.kind === 'ball' || p.kind === 'wreck') && Math.hypot(p.x - pos.x, p.y - pos.y) < p.radius + 4) {
          removeParticle(world, p);
          ui.sfx('erase');
          return;
        }
      }
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const pos = canvasPos(canvas, event);
    if (state.tool === 'beam' && state.dragging && state.dragStart) {
      const s = snap(pos.x, pos.y);
      const len = Math.hypot(s.x - state.dragStart.x, s.y - state.dragStart.y);
      state.ghost = {
        x0: state.dragStart.x, y0: state.dragStart.y,
        x1: s.x, y1: s.y,
        ok: len >= 24 && len <= 320,
      };
    }
    // Drag the wrecking ball by its body while the pointer is down on it:
    // keep the previous position so the release velocity comes from the drag.
    if (state.wreckBall && state.wreckHeld) {
      const ball = state.wreckBall;
      ball.px = ball.x;
      ball.py = ball.y;
      ball.x = pos.x;
      ball.y = pos.y;
    }
  });

  canvas.addEventListener('mouseup', (event) => {
    const pos = canvasPos(canvas, event);
    if (state.tool === 'beam' && state.dragging && state.dragStart) {
      const s = snap(pos.x, pos.y);
      placeBeam(state.dragStart.x, state.dragStart.y, s.x, s.y);
    }
    state.dragging = false;
    state.dragStart = null;
    state.ghost = null;
    state.wreckHeld = false;
  });

  canvas.addEventListener('mouseleave', () => {
    state.dragging = false;
    state.ghost = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === ' ') {
      event.preventDefault();
      ui.togglePlay();
    } else if (event.key === '1') setTool('beam');
    else if (event.key === '2') setTool('ball');
    else if (event.key === '3') setTool('wreck');
    else if (event.key === '4') setTool('erase');
    else if (event.key === 'c' || event.key === 'C') ui.clearArena();
    else if (event.key === 'g' || event.key === 'G') ui.nextGoal();
    else if (event.key === 't' || event.key === 'T') ui.testBridge();
  });

  return {
    state,
    setTool,
    get ghost() {
      return state.ghost;
    },
  };
}
