// TOPPLEWORKS — verlet physics: particles, beams, balls, breaking, collisions.
// No engine is vendored; this file IS the engine. A beam is a distance
// constraint between two particles; it snaps when stretched past its limit,
// which is what makes towers collapse instead of bending forever.
import { CONFIG } from './config.js';

export function makeParticle(x, y, radius, invMass, kind = 'node') {
  return {
    x, y, px: x, py: y,
    radius,
    invMass,
    fixed: invMass === 0,
    kind, // 'node' | 'ball' | 'wreck' | 'anchor'
    dead: false,
  };
}

export function makeBeam(a, b, kind = 'wood') {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b,
    rest: Math.hypot(dx, dy),
    kind, // 'wood' | 'chain' | 'steel'
    broken: false,
    strain: 0,
    breakAt: kind === 'chain' ? CONFIG.chainBreakStrain : CONFIG.beamBreakStrain,
  };
}

export function createWorld() {
  return {
    particles: [],
    beams: [],
    debris: [], // {x, y, vx, vy, life, size, color}
    platforms: [], // {x0, x1, y} static ledges the SPAN goal stands on
    gravity: CONFIG.gravity,
    floorY: CONFIG.floorY,
    width: CONFIG.width,
    time: 0,
    breaks: 0,
  };
}

export function addParticle(world, particle) {
  world.particles.push(particle);
  return particle;
}

export function addBeam(world, beam) {
  world.beams.push(beam);
  return beam;
}

export function removeParticle(world, particle) {
  particle.dead = true;
  for (const beam of world.beams) {
    if (beam.a === particle || beam.b === particle) beam.broken = true;
  }
}

export function spawnDebris(world, x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    world.debris.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.5 + Math.random() * 0.5,
      size: 2 + Math.random() * 4,
      color,
    });
  }
}

// ---- stepping: verlet integrate, satisfy beams, collide, break ----

function integrate(world, dt) {
  const g = world.gravity * dt * dt;
  for (const p of world.particles) {
    if (p.fixed || p.dead) continue;
    const vx = (p.x - p.px) * CONFIG.damping;
    const vy = (p.y - p.py) * CONFIG.damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + g;
  }
}

function satisfyBeams(world) {
  for (const beam of world.beams) {
    if (beam.broken) continue;
    const { a, b } = beam;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const strain = beam.rest < 0.5 ? 0 : Math.abs(dist - beam.rest) / beam.rest;
    beam.strain = strain;
    if (strain > beam.breakAt) {
      beam.broken = true;
      world.breaks += 1;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      spawnDebris(world, mx, my, 10, '#c9a06a');
      if (world.onBreak) world.onBreak(mx, my);
      continue;
    }
    const diff = (dist - beam.rest) / dist;
    const wSum = a.invMass + b.invMass;
    if (wSum === 0) continue;
    const wa = a.invMass / wSum;
    const wb = b.invMass / wSum;
    a.x += dx * diff * wa;
    a.y += dy * diff * wa;
    b.x -= dx * diff * wb;
    b.y -= dy * diff * wb;
  }
}

function collide(world) {
  const parts = world.particles;
  for (const p of parts) {
    if (p.fixed || p.dead) continue;
    // Floor.
    if (p.y + p.radius > world.floorY) {
      p.y = world.floorY - p.radius;
      p.px = p.x - (p.x - p.px) * 0.995; // light rolling friction
    }
    // Platforms: ledges a ball or node can rest on (SPAN goal).
    for (const plat of world.platforms) {
      if (p.x > plat.x0 - p.radius && p.x < plat.x1 + p.radius
        && p.y + p.radius > plat.y && p.py + p.radius <= plat.y + 2) {
        p.y = plat.y - p.radius;
        p.px = p.x - (p.x - p.px) * 0.995;
      }
    }
    // Walls.
    if (p.x - p.radius < 0) p.x = p.radius;
    if (p.x + p.radius > world.width) p.x = world.width - p.radius;
    // Ceiling (soft).
    if (p.y - p.radius < 0) p.y = p.radius;
  }
  // Balls rest and roll on beams: without this a test ball would fall straight
  // through a player-built bridge. Beams are treated as static in this pass;
  // the constraint solver moves their endpoints, the ball just rides on top.
  for (const p of parts) {
    if (p.dead || p.kind === 'node' || p.kind === 'anchor') continue;
    for (const beam of world.beams) {
      if (beam.broken) continue;
      const { a, b } = beam;
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const len2 = abx * abx + aby * aby || 1;
      let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = a.x + abx * t;
      const cy = a.y + aby * t;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const min = p.radius + 5; // beam half-thickness
      if (dist < min) {
        const push = (min - dist) / dist;
        p.x += dx * push;
        p.y += dy * push;
      }
    }
  }
  // Ball-to-ball circles.
  for (let i = 0; i < parts.length; i++) {
    const a = parts[i];
    if (a.dead || a.kind === 'node') continue;
    for (let j = i + 1; j < parts.length; j++) {
      const b = parts[j];
      if (b.dead || b.kind === 'node') continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      const push = (min - dist) / dist;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const wa = a.invMass / wSum;
      const wb = b.invMass / wSum;
      a.x -= dx * push * wa;
      a.y -= dy * push * wa;
      b.x += dx * push * wb;
      b.y += dy * push * wb;
    }
  }
}

function stepDebris(world, dt) {
  for (const d of world.debris) {
    d.vy += 900 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.life -= dt;
    if (d.y > world.floorY) d.y = world.floorY;
  }
  world.debris = world.debris.filter((d) => d.life > 0);
}

export function stepWorld(world, dt) {
  integrate(world, dt);
  for (let i = 0; i < CONFIG.constraintIterations; i++) satisfyBeams(world);
  collide(world);
  stepDebris(world, dt);
  world.beams = world.beams.filter((b) => !b.broken);
  world.particles = world.particles.filter((p) => !p.dead);
  world.time += dt;
}

export function worldStats(world) {
  let top = world.floorY;
  for (const p of world.particles) {
    if (p.kind === 'node' && p.y < top) top = p.y;
  }
  return {
    beams: world.beams.length,
    balls: world.particles.filter((p) => p.kind === 'ball' || p.kind === 'wreck').length,
    topY: top,
    height: Math.max(0, world.floorY - top),
    breaks: world.breaks,
  };
}
