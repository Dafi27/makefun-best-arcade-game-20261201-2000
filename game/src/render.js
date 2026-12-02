// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A night
// valley: gradient sky, stars, moon, pine hills, a lantern keeper catching embers and dodging ash.

import { FIELD, FONT, LANTERN, LIVES, PALETTE } from './config.js';
import { KIND_ASH, KIND_EMBER, KIND_FIREFLY } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 26;
const LIFE_GAP = 10;

/** Seeded-looking stars and grass, fixed once so the backdrop never shimmers between frames. */
const STARS = [];
{
  let s = 1234567;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 130; i += 1) {
    STARS.push({ x: rnd() * FIELD.width, y: rnd() * 430, r: 0.6 + rnd() * 1.6, tw: rnd() * Math.PI * 2 });
  }
}
const GRASS = [];
{
  let s = 7654321;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 90; i += 1) {
    GRASS.push({ x: rnd() * FIELD.width, h: 6 + rnd() * 16, lean: (rnd() - 0.5) * 10 });
  }
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky(elapsed) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    for (const star of STARS) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(elapsed * 0.9 + star.tw));
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe6ff';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    // Moon with a soft halo, top right.
    const moon = context.createRadialGradient(1120, 96, 8, 1120, 96, 90);
    moon.addColorStop(0, 'rgba(245, 234, 208, 0.55)');
    moon.addColorStop(1, 'rgba(245, 234, 208, 0)');
    context.fillStyle = moon;
    context.fillRect(1010, 0, 220, 200);
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(1120, 96, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(190, 175, 140, 0.7)';
    context.beginPath();
    context.arc(1108, 88, 7, 0, Math.PI * 2);
    context.arc(1132, 106, 5, 0, Math.PI * 2);
    context.fill();

    // Two ridges of pine hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      context.lineTo(x, 560 + Math.sin(x * 0.006 + 1.2) * 46 + Math.sin(x * 0.017) * 18);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      context.lineTo(x, 612 + Math.sin(x * 0.009 + 4.0) * 26 + Math.sin(x * 0.023 + 1.0) * 10);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();

    // Meadow ground with grass tufts.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.strokeStyle = PALETTE.grass;
    context.lineWidth = 2;
    for (const tuft of GRASS) {
      context.beginPath();
      context.moveTo(tuft.x, FIELD.groundY + 34);
      context.quadraticCurveTo(tuft.x + tuft.lean, FIELD.groundY + 34 - tuft.h, tuft.x + tuft.lean * 2, FIELD.groundY + 34 - tuft.h - 4);
      context.stroke();
    }
  }

  function drawLantern(state) {
    const lantern = state.lantern;
    const cx = lantern.x + lantern.width / 2;
    const top = lantern.y;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (lantern.invulnerable !== 0 && Math.floor(lantern.invulnerable * 10) % 2 === 0) return;

    // Warm light pooling on the ground and glowing around the flame.
    const glow = context.createRadialGradient(cx, top + 34, 6, cx, top + 34, 130);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.5)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    context.fillStyle = glow;
    context.fillRect(cx - 130, top - 96, 260, 260);

    context.save();
    context.translate(cx, top + 8);
    context.rotate(lantern.tilt);
    // Hanging hook and chain.
    context.strokeStyle = '#8a6d1f';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, -8);
    context.lineTo(0, 2);
    context.stroke();
    // Brass frame.
    context.fillStyle = PALETTE.lanternBrass;
    context.fillRect(-26, 0, 52, 6);
    context.fillRect(-26, 44, 52, 6);
    context.fillRect(-28, 0, 5, 50);
    context.fillRect(23, 0, 5, 50);
    context.beginPath();
    context.moveTo(-20, 0);
    context.lineTo(0, -10);
    context.lineTo(20, 0);
    context.closePath();
    context.fill();
    // Glass and flame.
    const glass = context.createLinearGradient(0, 6, 0, 44);
    glass.addColorStop(0, 'rgba(255, 224, 138, 0.95)');
    glass.addColorStop(1, 'rgba(255, 157, 46, 0.95)');
    context.fillStyle = glass;
    context.fillRect(-21, 6, 42, 38);
    context.fillStyle = '#fff6d8';
    context.beginPath();
    context.ellipse(0, 26, 7, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3a2a10';
    context.fillRect(-14, 44, 28, 4);
    context.restore();
  }

  function drawItems(state) {
    for (const item of state.items) {
      if (!item.active) continue;
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      if (item.kind === KIND_EMBER) {
        const flicker = 0.85 + 0.15 * Math.sin(state.elapsed * 9 + item.phase);
        const halo = context.createRadialGradient(cx, cy, 2, cx, cy, 30);
        halo.addColorStop(0, `rgba(255, 157, 46, ${0.55 * flicker})`);
        halo.addColorStop(1, 'rgba(255, 157, 46, 0)');
        context.fillStyle = halo;
        context.fillRect(cx - 30, cy - 30, 60, 60);
        context.fillStyle = PALETTE.ember;
        context.beginPath();
        context.moveTo(cx, item.y);
        context.quadraticCurveTo(cx + item.width * 0.62, cy, cx, item.y + item.height);
        context.quadraticCurveTo(cx - item.width * 0.62, cy, cx, item.y);
        context.fill();
        context.fillStyle = PALETTE.emberCore;
        context.beginPath();
        context.arc(cx, cy + 2, 4.5, 0, Math.PI * 2);
        context.fill();
      } else if (item.kind === KIND_ASH) {
        context.save();
        context.translate(cx, cy);
        context.rotate(item.angle);
        context.fillStyle = PALETTE.ash;
        context.beginPath();
        context.moveTo(-item.width / 2, -item.height / 2);
        context.lineTo(item.width / 2, -item.height * 0.28);
        context.lineTo(item.width * 0.34, item.height / 2);
        context.lineTo(-item.width * 0.4, item.height * 0.3);
        context.closePath();
        context.fill();
        context.strokeStyle = PALETTE.ashHot;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(-item.width * 0.22, -item.height * 0.2);
        context.lineTo(0, 0);
        context.lineTo(item.width * 0.2, -item.height * 0.08);
        context.stroke();
        context.restore();
      } else if (item.kind === KIND_FIREFLY) {
        const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 6 + item.phase);
        const halo = context.createRadialGradient(cx, cy, 1, cx, cy, 26);
        halo.addColorStop(0, `rgba(126, 240, 212, ${0.7 * pulse})`);
        halo.addColorStop(1, 'rgba(126, 240, 212, 0)');
        context.fillStyle = halo;
        context.fillRect(cx - 26, cy - 26, 52, 52);
        context.fillStyle = '#d8fff4';
        context.beginPath();
        context.arc(cx, cy, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, best) {
    context.fillStyle = 'rgba(7, 10, 24, 0.55)';
    context.fillRect(0, 0, FIELD.width, 64);
    context.textBaseline = 'top';
    text(waveLabel(state.wave), 24, 18, 26, PALETTE.text, 'left', 'bold');
    text(scoreLabel(state.score), FIELD.width / 2, 10, 30, PALETTE.gold, 'center', 'bold');
    if (state.multiplier > 1) {
      text(`COMBO x${state.multiplier}`, FIELD.width / 2, 42, 18, PALETTE.ember, 'center', 'bold');
    }
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('LANTERNS', firstLife - 12, 20, 20, PALETTE.muted, 'right', 'bold');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstLife + life * (LIFE_SIZE + LIFE_GAP);
      const lit = life < state.lives;
      context.fillStyle = lit ? PALETTE.lanternGlow : 'rgba(120, 120, 120, 0.35)';
      context.beginPath();
      context.arc(x + LIFE_SIZE / 2, 34, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = lit ? PALETTE.lanternBrass : 'rgba(120, 120, 120, 0.35)';
      context.fillRect(x + LIFE_SIZE / 2 - 7, 22, 14, 4);
    }
    if (state.waveBanner > 0) {
      context.globalAlpha = Math.min(1, state.waveBanner);
      text(`WAVE ${state.wave}`, FIELD.width / 2, 300, 64, PALETTE.text, 'center', 'bold');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, accent || PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.gold, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Catch the falling embers. Dodge the burning ash.',
    'A firefly clears the sky — and is worth 50 points.',
    'Move with ← → or A D, or steer with the mouse.',
    'Pause with P.',
    '',
  ];
  const PAUSED_LINES = ['The embers will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the valley, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 14 * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(state.elapsed);
    drawItems(state);
    drawLantern(state);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('EMBERFALL', TITLE_LINES, 'Press Space or click to keep the light alive');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `Embers caught: ${state.caught}  ·  Reached wave ${state.wave}`;
      drawPanel('THE LANTERN FADES', OVER_LINES, 'Press Space or click to light it again', PALETTE.red);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** A pointer's client x in playfield coordinates, for mouse steering. */
    toFieldX(clientX) {
      const ratio = window.devicePixelRatio || 1;
      return (clientX * ratio - view.x) / view.scale;
    },
  };
}
