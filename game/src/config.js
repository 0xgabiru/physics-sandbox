// TOPPLEWORKS — configuration: every tunable number of the game in one place.
// Gravity is in pixels per second squared; the world runs at a fixed 1/60 step.
export const CONFIG = {
  width: 1280,
  height: 720,
  floorY: 640,
  gravity: 1500,
  damping: 0.999,
  constraintIterations: 4,
  snapGrid: 20,
  snapRadius: 26,
  beamBreakStrain: 0.30,
  chainBreakStrain: 2.0,
  maxBeams: 220,
  maxBalls: 40,
  skyLineY: 220,
  goalHoldSeconds: 3,
  wreckLimit: 3,
  colors: {
    skyTop: '#7ec8f7',
    skyBottom: '#dcefff',
    sun: '#ffd94d',
    hillFar: '#9ccb8f',
    hillNear: '#79b56b',
    grass: '#5da24a',
    dirt: '#8a6a45',
    wood: '#b07a3f',
    woodDark: '#8a5a28',
    woodLight: '#d9a55e',
    steel: '#9aa7b5',
    steelDark: '#5d6b7a',
    wreck: '#3a3f46',
    chain: '#6b7280',
    target: '#e23b3b',
    star: '#ffd94d',
    ghost: 'rgba(70, 130, 220, 0.55)',
    ghostBad: 'rgba(220, 60, 60, 0.55)',
  },
};

export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', hint: 'Drag to place a wooden beam' },
  { id: 'ball', label: 'Ball', key: '2', hint: 'Click to drop a steel ball' },
  { id: 'wreck', label: 'Wreck', key: '3', hint: 'Drag the wrecking ball, release to swing' },
  { id: 'erase', label: 'Erase', key: '4', hint: 'Click a beam or ball to remove it' },
  { id: 'play', label: 'Pause', key: ' ', hint: 'Space: pause / resume the simulation' },
  { id: 'clear', label: 'Clear', key: 'c', hint: 'Remove every part' },
  { id: 'goal', label: 'Goal', key: 'g', hint: 'Switch challenge: Skyline / Span / Topple' },
];

export const GOALS = {
  skyline: {
    id: 'skyline',
    name: 'SKYLINE',
    blurb: 'Build a tower that reaches the sky line and holds for 3 seconds.',
  },
  span: {
    id: 'span',
    name: 'SPAN',
    blurb: 'Bridge the gap, then press TEST: roll the test ball across.',
  },
  topple: {
    id: 'topple',
    name: 'TOPPLE',
    blurb: 'Knock every red target down with 3 wrecking balls.',
  },
};
