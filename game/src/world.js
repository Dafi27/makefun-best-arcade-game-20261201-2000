// The game's rules and state, with no drawing and no browser in it: the keeper's lantern, the
// falling embers, ash and fireflies, spawning, collisions, score, combo, lives and waves.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.

import { ASH, COMBO, EMBER, FIELD, FIREFLY, LANTERN, LIVES, PARTICLE_POOL, POOL_SIZE, WAVE } from './config.js';

export const KIND_EMBER = 0;
export const KIND_ASH = 1;
export const KIND_FIREFLY = 2;

export const EVENT_CATCH = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_FIREFLY = 8;
export const EVENT_WAVE = 16;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const lantern = {
    x: 0, y: FIELD.groundY - LANTERN.height,
    width: LANTERN.width, height: LANTERN.height,
    invulnerable: 0, tilt: 0, speed: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_EMBER, x: 0, y: 0, width: 0, height: 0, speed: 0, drift: 0, spin: 0, angle: 0, phase: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const state = {
    lantern, items, particles,
    score: 0, lives: LIVES, wave: 1, combo: 0, multiplier: 1,
    elapsed: 0, emberTimer: 0, ashTimer: 0, fireflyTimer: 0,
    waveBanner: 0, shake: 0, caught: 0,
  };

  function reset() {
    lantern.x = (FIELD.width - lantern.width) / 2;
    lantern.invulnerable = 0;
    lantern.tilt = 0;
    lantern.speed = 0;
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.multiplier = 1;
    state.elapsed = 0;
    state.emberTimer = EMBER.interval;
    state.ashTimer = ASH.interval;
    state.fireflyTimer = FIREFLY.interval;
    state.waveBanner = 0;
    state.shake = 0;
    state.caught = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnEmber() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_EMBER;
    item.width = EMBER.size;
    item.height = EMBER.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = EMBER.speed + EMBER.speedPerWave * (state.wave - 1) + random() * EMBER.speedJitter;
    item.drift = (random() - 0.5) * 40;
    item.spin = 0;
    item.angle = 0;
    item.phase = random() * Math.PI * 2;
  }

  function spawnAsh() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_ASH;
    const size = ASH.minSize + random() * (ASH.maxSize - ASH.minSize);
    item.width = size;
    item.height = size * 0.7;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = ASH.speed + ASH.speedPerWave * (state.wave - 1) + random() * ASH.speedJitter;
    item.drift = (random() - 0.5) * 60;
    item.spin = (random() - 0.5) * 3;
    item.angle = random() * Math.PI * 2;
    item.phase = random() * Math.PI * 2;
  }

  function spawnFirefly() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_FIREFLY;
    item.width = FIREFLY.size;
    item.height = FIREFLY.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = FIREFLY.speed;
    item.drift = (random() - 0.5) * 90;
    item.spin = 0;
    item.angle = 0;
    item.phase = random() * Math.PI * 2;
  }

  function burst(x, y, color, count, power) {
    let made = 0;
    for (let index = 0; index < particles.length && made < count; index += 1) {
      const p = particles[index];
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      const angle = random() * Math.PI * 2;
      const speed = (0.3 + random() * 0.7) * power;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - power * 0.4;
      p.maxLife = 0.4 + random() * 0.5;
      p.life = p.maxLife;
      p.size = 2 + random() * 4;
      p.color = color;
      made += 1;
    }
  }

  function emberInterval() {
    return Math.max(EMBER.minInterval, EMBER.interval * EMBER.intervalScale ** (state.wave - 1));
  }

  function ashInterval() {
    return Math.max(ASH.minInterval, ASH.interval * ASH.intervalScale ** (state.wave - 1));
  }

  function updateParticles(dt) {
    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.vx *= 1 - 1.5 * dt;
    }
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right) from the keys; `pointerX` is
   * a target x in field coordinates from the mouse, or null when the mouse is not steering (the
   * keys win when they steer). With `harmless` set (the title screen's backdrop) things fall
   * but nothing touches the lantern and nothing scores.
   */
  function step(dt, direction, pointerX, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    if (wave !== state.wave) {
      state.wave = wave;
      state.waveBanner = 2;
      events |= EVENT_WAVE;
    }
    if (state.waveBanner > 0) state.waveBanner = Math.max(0, state.waveBanner - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // The lantern glides: keys steer at full speed, the mouse pulls it toward the pointer.
    const prevX = lantern.x;
    if (typeof pointerX === 'number') {
      const target = Math.min(FIELD.width - lantern.width, Math.max(0, pointerX - lantern.width / 2));
      const delta = target - lantern.x;
      const maxMove = LANTERN.speed * dt;
      lantern.x += Math.max(-maxMove, Math.min(maxMove, delta));
    } else {
      lantern.x = Math.min(FIELD.width - lantern.width, Math.max(0, lantern.x + direction * LANTERN.speed * dt));
    }
    lantern.speed = (lantern.x - prevX) / dt;
    lantern.tilt = Math.max(-0.22, Math.min(0.22, lantern.speed / LANTERN.speed * 0.22));
    if (lantern.invulnerable > 0) lantern.invulnerable = Math.max(0, lantern.invulnerable - dt);

    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      spawnEmber();
      state.emberTimer += emberInterval();
    }
    state.ashTimer -= dt;
    if (state.ashTimer <= 0) {
      spawnAsh();
      state.ashTimer += ashInterval();
    }
    state.fireflyTimer -= dt;
    if (state.fireflyTimer <= 0) {
      spawnFirefly();
      state.fireflyTimer += FIREFLY.interval;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      item.x += item.drift * dt;
      item.angle += item.spin * dt;
      if (item.x < 0) { item.x = 0; item.drift = Math.abs(item.drift); }
      if (item.x + item.width > FIELD.width) { item.x = FIELD.width - item.width; item.drift = -Math.abs(item.drift); }
      if (item.y > FIELD.groundY + 8) {
        item.active = false;
        if (item.kind === KIND_EMBER && !harmless) {
          // A dropped ember breaks the combo.
          state.combo = 0;
          state.multiplier = 1;
        }
        continue;
      }
      if (harmless || !overlaps(item, lantern)) continue;
      if (item.kind === KIND_EMBER) {
        item.active = false;
        state.combo += 1;
        state.multiplier = Math.min(COMBO.maxTier, 1 + Math.floor(state.combo / COMBO.perTier));
        state.score += EMBER.points * state.multiplier;
        state.caught += 1;
        burst(item.x + item.width / 2, item.y + item.height / 2, '#ffcf5e', 10, 160);
        events |= EVENT_CATCH;
      } else if (item.kind === KIND_FIREFLY) {
        item.active = false;
        state.score += FIREFLY.points;
        // A firefly's gust blows every ash shard off the screen.
        for (let other = 0; other < items.length; other += 1) {
          if (items[other].active && items[other].kind === KIND_ASH) {
            burst(items[other].x + items[other].width / 2, items[other].y, '#7ef0d4', 4, 120);
            items[other].active = false;
          }
        }
        burst(item.x + item.width / 2, item.y + item.height / 2, '#7ef0d4', 18, 220);
        events |= EVENT_FIREFLY;
      } else if (lantern.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
        state.combo = 0;
        state.multiplier = 1;
        state.shake = 1;
        lantern.invulnerable = LANTERN.invulnerable;
        burst(item.x + item.width / 2, item.y + item.height / 2, '#e5534b', 16, 240);
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }

    updateParticles(dt);
    return events;
  }

  reset();
  return { state, reset, step };
}
