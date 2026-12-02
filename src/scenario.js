// The whole manoeuvre as a function of time: where both cars are, where the
// driver is looking, and what the caption says. No three.js in here.

import { ROAD, CAR, PLAYER, TRAFFIC, VIEW } from './config.js';
import { buildPath, line, arc } from './path.js';

const clamp01 = (u) => Math.min(Math.max(u, 0), 1);
const ease = (u) => {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
};

// ── Road geometry ──────────────────────────────────────────────────────────
const laneOffset = ROAD.laneWidth / 2;
const midRadius = (ROAD.islandRadius + ROAD.outerRadius) / 2;
// UK: approach in the left lane, join the left-hand lane, which is the outer one.
export const laneRadius = (midRadius + ROAD.outerRadius) / 2;

// ── The learner's path: north up the south road, left onto the roundabout,
//    round to the right, and off at the second exit (straight ahead). ────────
// The left turn onto the roundabout is an arc that touches both the approach
// lane and the circulating lane.
const rho = PLAYER.entryRadius;
const gamma = Math.asin((laneOffset + rho) / (laneRadius + rho));
const turnStartZ = Math.sqrt((laneRadius + rho) ** 2 - (laneOffset + rho) ** 2);
const entryTurn = Math.PI / 2 - gamma;

export const path = buildPath({ x: -laneOffset, z: PLAYER.startDistance, heading: 0 }, [
  line(PLAYER.startDistance - turnStartZ),
  arc(rho, entryTurn, 'left'),
  arc(laneRadius, Math.PI - 2 * gamma, 'right'),
  arc(rho, entryTurn, 'left'),
  line(PLAYER.exitStraight),
]);
const [, sOnRoundabout, sLeaving, sOffRoundabout] = path.marks;

// Stop with the front bumper just short of the give-way line.
const stopZ = ROAD.giveWayLine + PLAYER.stopGap + CAR.length / 2;
const sStop = (() => {
  let lo = 0;
  let hi = sOnRoundabout;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (path.poseAt(mid).z > stopZ) lo = mid;
    else hi = mid;
  }
  return lo;
})();

// Signal left once past the first exit (the west road).
const sSignal = sOnRoundabout + laneRadius * (Math.PI / 2 - gamma) + 4;

// ── Timeline ───────────────────────────────────────────────────────────────
const tStop = PLAYER.stopTime;
const tPass = TRAFFIC.passTime;
const tGo = tPass + PLAYER.goDelay; // the learner only moves off after the other car has passed
const tAccel = PLAYER.cruise / PLAYER.accel;
const dAccel = 0.5 * PLAYER.accel * tAccel ** 2;

function timeAt(s) {
  const d = s - sStop;
  return tGo + (d < dAccel ? Math.sqrt((2 * d) / PLAYER.accel) : tAccel + (d - dAccel) / PLAYER.cruise);
}

function playerDistance(t) {
  if (t < tStop) {
    const u = t / tStop;
    return sStop * (2 * u - u * u); // steady braking down to a stop
  }
  if (t < tGo) return sStop;
  const tau = t - tGo;
  return sStop + (tau < tAccel ? 0.5 * PLAYER.accel * tau ** 2 : dAccel + PLAYER.cruise * (tau - tAccel));
}

function playerSpeed(t) {
  if (t < tStop) return ((2 * sStop) / tStop) * (1 - t / tStop);
  if (t < tGo) return 0;
  return Math.min(PLAYER.accel * (t - tGo), PLAYER.cruise);
}

// The other car goes round clockwise at a steady speed. conflictAngle is where
// it crosses directly in front of the waiting learner.
const conflictAngle = Math.PI + Math.asin(laneOffset / laneRadius);
const trafficAngle = (t) => conflictAngle + (TRAFFIC.speed / laneRadius) * (t - tPass);

// 0 = looking where the car is going, 1 = head turned fully right.
function lookRightAt(t) {
  const out = ease((t - VIEW.lookStart) / VIEW.lookTurnTime);
  const back = ease((t - (tPass + VIEW.lookHoldAfterPass)) / VIEW.lookBackTime);
  return out * (1 - back);
}

const captions = [
  [0, 'A roundabout ahead. Slow down.'],
  [VIEW.lookStart, 'Look right early: traffic on the roundabout comes from your right.'],
  [tStop, 'A car is coming from the right. Give way: wait behind the dashed line.'],
  [tPass + 0.3, 'It has passed, and nothing else is coming.'],
  [tGo, 'Join the roundabout in the left-hand lane.'],
  [timeAt(sOnRoundabout), 'Follow your lane round.'],
  [timeAt(sSignal), 'Past the first exit: signal left for the next one.'],
  [timeAt(sLeaving), 'Leave the roundabout.'],
];

export const SCENARIO = {
  loop: timeAt(path.length),
  tStop,
  tPass,
  tGo,
  sStop,
  stopZ,
  conflictAngle,
};

export function scenarioAt(t) {
  const s = playerDistance(t);
  const angle = trafficAngle(t);
  let caption = captions[0][1];
  for (const [from, text] of captions) if (t >= from) caption = text;

  return {
    player: {
      ...path.poseAt(s),
      s,
      speed: playerSpeed(t),
      steer: path.curvatureNear(s, -2, 1), // smoothed curvature, left positive
    },
    traffic: {
      x: laneRadius * Math.sin(angle),
      z: -laneRadius * Math.cos(angle),
      heading: angle + Math.PI / 2, // clockwise: at the north point it heads east
      angle,
      travelled: TRAFFIC.speed * t,
    },
    lookRight: lookRightAt(t),
    lookLead: path.curvatureNear(s, -1, 6), // eyes go to where the road bends
    indicatorLeft: s >= sSignal && s < sOffRoundabout,
    caption,
  };
}
