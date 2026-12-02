// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 668 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const LANTERN = {
  width: 84,
  height: 62,
  speed: 640,
  invulnerable: 1.6,
};

export const LIVES = 3;

export const EMBER = {
  size: 22,
  speed: 210,
  speedPerWave: 26,
  speedJitter: 70,
  interval: 0.5,
  intervalScale: 0.9,
  minInterval: 0.16,
  points: 10,
};

export const ASH = {
  minSize: 26,
  maxSize: 52,
  speed: 250,
  speedPerWave: 30,
  speedJitter: 80,
  interval: 0.95,
  intervalScale: 0.88,
  minInterval: 0.34,
};

export const FIREFLY = {
  size: 20,
  speed: 130,
  interval: 14,
  points: 50,
};

/** Seconds of play per wave, and the last wave: speeds and spawn rates stop growing there. */
export const WAVE = { seconds: 18, max: 10 };

/** Combo: every 5 catches in a row raises the multiplier, up to x5. */
export const COMBO = { perTier: 5, maxTier: 5 };

/** How many falling things and particles can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 96;
export const PARTICLE_POOL = 240;

export const PALETTE = {
  backdrop: '#070a18',
  skyTop: '#0b1030',
  skyMid: '#1a2350',
  skyLow: '#3a2a55',
  moon: '#f5ead0',
  hillFar: '#1c2340',
  hillNear: '#121830',
  ground: '#0d1a12',
  grass: '#1d3a24',
  lanternBrass: '#c9a227',
  lanternGlow: '#ffb347',
  ember: '#ff9d2e',
  emberCore: '#ffe08a',
  ash: '#3a3f4a',
  ashHot: '#e5534b',
  firefly: '#7ef0d4',
  panel: 'rgba(12, 16, 36, 0.88)',
  panelEdge: '#4a5a8a',
  text: '#f4efe2',
  muted: '#a8b0c8',
  gold: '#f2c94c',
  red: '#ff6b5e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
