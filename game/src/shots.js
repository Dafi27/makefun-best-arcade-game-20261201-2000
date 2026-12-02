// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (look ahead each
// way the lantern could move, keep clear of ash, chase the lowest ember or firefly when that is
// safe), so the frame is what a short game really looks like and the same seed always gives the
// same frame.
import { FIELD, LANTERN, STEP } from './config.js';
import { EVENT_OVER, KIND_ASH, KIND_EMBER, KIND_FIREFLY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 58;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move: the play and wave
 * scenes' pilot looks a short way ahead and re-decides every step, so it keeps catching embers
 * without cowering from distant ash; the end scene's pilot chases the lowest thing on the
 * screen and looks only a moment ahead, so it is caught out once the ash speeds up, as a
 * hurried player is.
 */
const HORIZON_PLAY = 0.35;
const HORIZON_WAVE = 0.35;
const HORIZON_END = 0.2;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the lantern and an ash shard. */
const MARGIN = 12;

/** Seconds until moving in `direction` (-1, 0, 1) runs the lantern into ash; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const lantern = state.lantern;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - lantern.width, Math.max(0, lantern.x + direction * LANTERN.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_ASH) continue;
      const y = item.y + item.speed * t;
      if (y + item.height > lantern.y && y < lantern.y + lantern.height && item.x < x + lantern.width + MARGIN && item.x + item.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the most urgent catchable ember or firefly (or the centre); else the one that is hit last. */
function autopilot(state, horizon, careless) {
  const lantern = state.lantern;
  let targetX;
  if (careless) {
    // A hurried player chases the lowest thing on the screen, even one it cannot reach.
    let lowest = null;
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind === KIND_ASH) continue;
      if (lowest === null || item.y > lowest.y) lowest = item;
    }
    targetX = lowest === null ? FIELD.width / 2 : lowest.x + lowest.width / 2;
  } else {
    // The most urgent target the lantern can still reach before it hits the ground.
    let target_item = null;
    let targetLand = Infinity;
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind === KIND_ASH) continue;
      const tLand = (lantern.y - (item.y + item.height)) / item.speed;
      if (tLand <= 0) continue;
      const dx = Math.abs(item.x + item.width / 2 - (lantern.x + lantern.width / 2));
      if (dx > LANTERN.speed * tLand + lantern.width / 2) continue;
      if (tLand < targetLand) {
        targetLand = tLand;
        target_item = item;
      }
    }
    if (target_item !== null) {
      targetX = target_item.x + target_item.width / 2;
    } else {
      // Nothing reachable: pre-position under the nearest falling good item, else the centre.
      let nearest = null;
      let nearestDx = Infinity;
      for (let index = 0; index < state.items.length; index += 1) {
        const item = state.items[index];
        if (!item.active || item.kind === KIND_ASH) continue;
        const dx = Math.abs(item.x + item.width / 2 - (lantern.x + lantern.width / 2));
        if (dx < nearestDx) {
          nearestDx = dx;
          nearest = item;
        }
      }
      targetX = nearest === null ? FIELD.width / 2 : nearest.x + nearest.width / 2;
    }
  }
  const centre = lantern.x + lantern.width / 2;
  const wanted = targetX > centre + 8 ? 1 : targetX < centre - 8 ? -1 : 0;
  // A careless player never looks for the ash: it just chases the lowest thing.
  if (careless) return wanted;
  // Safety, re-decided every step: keep the ways to move that stay clear of ash for `horizon`
  // seconds; among them take the wanted one, else the one that is hit last. A short horizon
  // keeps the pilot from cowering in a corner at the sight of distant ash.
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  if (bestTime <= horizon) {
    for (let index = 0; index < DIRECTIONS.length; index += 1) {
      const dir = DIRECTIONS[index];
      if (dir === wanted) continue;
      const time = timeToHit(state, dir, horizon);
      if (time > bestTime) {
        bestTime = time;
        best = dir;
      }
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : name === 'wave' ? HORIZON_WAVE : HORIZON_PLAY;
  const careless = name === 'end';
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, horizon, careless), null, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
