// Checks the UK rules of the manoeuvre with numbers, not by eye.
// Run with: npm run check

import assert from 'node:assert/strict';
import { ROAD, CAR } from '../src/config.js';
import { scenarioAt, SCENARIO, path, laneRadius } from '../src/scenario.js';

const deg = (rad) => (rad * 180) / Math.PI;
// For a compass heading: forward and right-hand unit vectors in (x, z).
const forward = (h) => [Math.sin(h), -Math.cos(h)];
const right = (h) => [Math.cos(h), Math.sin(h)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
// Bearing of a point as seen from a pose: positive = to the right.
const bearing = (pose, x, z) => {
  const to = [x - pose.x, z - pose.z];
  return deg(Math.atan2(dot(to, right(pose.heading)), dot(to, forward(pose.heading))));
};

const times = [];
for (let t = 0; t < SCENARIO.loop; t += 0.02) times.push(t);

// 1. Drives on the left: on the approach the centre of the road is on the driver's right.
{
  const p = path.poseAt(5);
  assert.ok(dot([0 - p.x, 0], right(p.heading)) > 0, 'approach lane is left of the centre line');
  assert.ok(Math.abs(deg(p.heading)) < 1e-9, 'approach heads north');
}

// 2. Traffic goes round clockwise seen from above (map axes: east = x, north = -z).
{
  const a = scenarioAt(1).traffic;
  const b = scenarioAt(1.05).traffic;
  const cross = a.x * -(b.z - a.z) - -a.z * (b.x - a.x);
  assert.ok(cross < 0, 'traffic circulates clockwise');
  assert.ok(Math.abs(Math.hypot(a.x, a.z) - laneRadius) < 1e-9, 'traffic keeps to its lane');
}

// 3. While the learner waits, the other car comes from the right and ends up in front.
{
  const waiting = scenarioAt(SCENARIO.tStop);
  const early = bearing(waiting.player, waiting.traffic.x, waiting.traffic.z);
  assert.ok(early > 20 && early < 90, `car approaches from the right (bearing ${early.toFixed(1)})`);
  const crossing = scenarioAt(SCENARIO.tPass);
  const front = bearing(crossing.player, crossing.traffic.x, crossing.traffic.z);
  assert.ok(Math.abs(front) < 8, `car crosses in front (bearing ${front.toFixed(1)})`);
}

// 4. Gives way: stopped behind the line until the other car has gone past.
{
  assert.ok(SCENARIO.tGo > SCENARIO.tPass, 'moves off only after the car has passed');
  for (const t of times) {
    const sc = scenarioAt(t);
    if (t >= SCENARIO.tStop && t <= SCENARIO.tGo) assert.equal(sc.player.speed, 0, `at rest at t=${t}`);
    if (t <= SCENARIO.tGo) {
      const bumper = sc.player.z - CAR.length / 2;
      assert.ok(bumper > ROAD.giveWayLine, `behind the give-way line at t=${t.toFixed(2)}`);
    }
  }
  const stopped = scenarioAt(SCENARIO.tStop).player;
  const gap = stopped.z - CAR.length / 2 - ROAD.giveWayLine;
  assert.ok(gap > 0.3 && gap < 1.2, `stops just short of the line (${gap.toFixed(2)} m)`);
  const atGo = scenarioAt(SCENARIO.tGo).traffic.angle - SCENARIO.conflictAngle;
  assert.ok(deg(atGo) > 15, 'other car is well clear when the learner moves off');
}

// 5. The two cars never get close.
{
  let closest = Infinity;
  for (const t of times) {
    const sc = scenarioAt(t);
    closest = Math.min(closest, Math.hypot(sc.player.x - sc.traffic.x, sc.player.z - sc.traffic.z));
  }
  assert.ok(closest > 5, `closest approach ${closest.toFixed(1)} m`);
  console.log(`closest the two cars get: ${closest.toFixed(1)} m`);
}

// 6. The path is smooth, stays on tarmac, uses the left-hand lane, and leaves on the left.
{
  let prev = path.poseAt(0);
  for (let s = 0.05; s <= path.length; s += 0.05) {
    const p = path.poseAt(s);
    assert.ok(Math.hypot(p.x - prev.x, p.z - prev.z) < 0.051, `no jump at s=${s.toFixed(2)}`);
    const r = Math.hypot(p.x, p.z);
    const onRing = r > ROAD.islandRadius + CAR.width / 2 && r < ROAD.outerRadius;
    const onArm = Math.abs(p.x) < ROAD.laneWidth && r >= ROAD.outerRadius - 1;
    assert.ok(onRing || onArm, `on the road at s=${s.toFixed(2)}`);
    prev = p;
  }
  const mid = path.poseAt((path.marks[1] + path.marks[2]) / 2);
  assert.ok(Math.abs(Math.hypot(mid.x, mid.z) - laneRadius) < 1e-6, 'circulates in the left-hand (outer) lane');
  const end = path.poseAt(path.length);
  assert.ok(Math.abs(end.x + ROAD.laneWidth / 2) < 1e-6, 'leaves in the left lane of the exit road');
  assert.ok(Math.abs(Math.sin(end.heading)) < 1e-6 && Math.cos(end.heading) > 0, 'leaves heading north');
  assert.ok(end.z < -ROAD.outerRadius, 'ends north of the roundabout');
}

// 7. Joining means steering left; going round means steering right.
{
  assert.ok(path.poseAt((path.marks[0] + path.marks[1]) / 2).curvature > 0, 'turns left to join');
  assert.ok(path.poseAt((path.marks[1] + path.marks[2]) / 2).curvature < 0, 'curves right going round');
}

console.log(`loop ${SCENARIO.loop.toFixed(1)} s: stop ${SCENARIO.tStop} s, car passes ${SCENARIO.tPass} s, go ${SCENARIO.tGo} s`);
console.log('All checks passed.');
