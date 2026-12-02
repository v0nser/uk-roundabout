// Puts it together: renderer, the two cars, the driver's-seat camera, the loop.
//
// URL options, handy when showing or debugging:
//   ?t=6.5      freeze the scene at that second
//   ?view=top   look down from above instead of from the driver's seat
//   ?debug      expose the scene as window.__demo

import * as THREE from 'three';
import { CAR, PLAYER, TRAFFIC, VIEW } from './config.js';
import { buildWorld, buildSky } from './world.js';
import { createCarExterior, createCockpit } from './car.js';
import { scenarioAt, SCENARIO } from './scenario.js';

const rad = THREE.MathUtils.degToRad;
const params = new URLSearchParams(location.search);
const topView = params.get('view') === 'top';
let frozenAt = params.has('t') ? Number(params.get('t')) : null;
const smallScreen = matchMedia('(pointer: coarse)').matches;

const view = document.getElementById('view');
const captionElement = document.getElementById('caption');
const fadeElement = document.getElementById('fade');

// ── Renderer ───────────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(window.devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
view.prepend(renderer.domElement);

const scene = new THREE.Scene();
const { sun } = buildWorld(scene, { smallScreen });

// Reflections for paint, glass and mirrors, baked once from the sky.
{
  const skyOnly = new THREE.Scene();
  skyOnly.add(buildSky());
  const baker = new THREE.PMREMGenerator(renderer);
  scene.environment = baker.fromScene(skyOnly, 0, 1, 1000).texture;
  baker.dispose();
}

// ── Cars ───────────────────────────────────────────────────────────────────
const traffic = createCarExterior(TRAFFIC.paint);
scene.add(traffic);

// The learner's car: a cockpit to sit in, and a body that is only shown from above.
const player = new THREE.Group();
const { cockpit, wheel, speedNeedle, revNeedle, indicator } = createCockpit(PLAYER.paint);
const playerBody = createCarExterior(PLAYER.paint, 'L26 RNR');
cockpit.visible = !topView;
playerBody.visible = topView;
player.add(cockpit, playerBody);
scene.add(player);

function place(car, pose) {
  car.position.set(pose.x, 0, pose.z);
  car.rotation.y = -pose.heading; // compass heading -> three.js rotation
}

// ── Cameras ────────────────────────────────────────────────────────────────
// The driver's eyes ride inside the car, so the view moves and turns with it.
const driverCamera = new THREE.PerspectiveCamera(70, 1, 0.15, 1000);
driverCamera.position.set(...CAR.eye);
driverCamera.rotation.order = 'YXZ';
cockpit.add(driverCamera);

const topCamera = new THREE.PerspectiveCamera(40, 1, 1, 1000);
topCamera.position.set(0, 120, 8);
topCamera.up.set(0, 0, -1); // north at the top of the screen
topCamera.lookAt(0, 0, 8);

const camera = topView ? topCamera : driverCamera;
let lookRightAngle = rad(VIEW.lookRight);

function resize() {
  const width = view.clientWidth;
  const height = view.clientHeight;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;

  if (!topView) {
    // Keep the same wide horizontal view on every screen shape...
    const wanted = 2 * Math.atan(Math.tan(rad(VIEW.hfov) / 2) / camera.aspect);
    const vfov = THREE.MathUtils.clamp(wanted, rad(VIEW.minVfov), rad(VIEW.maxVfov));
    camera.fov = THREE.MathUtils.radToDeg(vfov);
    // ...and never turn the head so far that the road ahead leaves the picture.
    const halfWidth = Math.atan(Math.tan(vfov / 2) * camera.aspect);
    lookRightAngle = Math.min(rad(VIEW.lookRight), halfWidth - rad(VIEW.keepAheadInFrame));
  }
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);
resize();

// ── Pause: tap, click or space ─────────────────────────────────────────────
let paused = false;
function togglePause() {
  paused = !paused;
  view.classList.toggle('paused', paused);
}
view.addEventListener('click', togglePause);
addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    togglePause();
  }
});

// ── Keep it smooth: if frames are slow, render fewer pixels ────────────────
// A step down is kept only if it helps. A phone in low-power mode is capped at
// 30 fps whatever we draw, and should keep its sharp picture.
const levels = [
  { pixelRatio, shadows: true },
  { pixelRatio: Math.min(pixelRatio, 1.5), shadows: true },
  { pixelRatio: 1, shadows: true },
  { pixelRatio: 1, shadows: false },
];
const meter = { level: 0, seconds: 0, frames: 0, skip: 2, before: null, settled: false };

function applyLevel() {
  pixelRatio = levels[meter.level].pixelRatio;
  renderer.setPixelRatio(pixelRatio);
  sun.castShadow = levels[meter.level].shadows;
  resize();
}

function watchFrameRate(dt) {
  if (meter.settled) return;
  if (meter.skip > 0) {
    meter.skip -= dt; // let things settle after start-up or a change
    return;
  }
  meter.seconds += dt;
  meter.frames += 1;
  if (meter.seconds < 1) return;
  const fps = meter.frames / meter.seconds;
  meter.seconds = meter.frames = 0;

  if (meter.before !== null && fps < meter.before * 1.15) {
    meter.level -= 1; // the last step did not help: undo it and stop trying
    meter.settled = true;
    applyLevel();
  } else if (fps > 50 || meter.level === levels.length - 1) {
    meter.before = null;
  } else {
    meter.before = fps;
    meter.level += 1;
    meter.skip = 0.5;
    applyLevel();
  }
}

// ── Loop ───────────────────────────────────────────────────────────────────
const clock = new THREE.Clock();
const FADE = 0.6;
let time = 0;
let caption = '';

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!paused) time = (time + dt) % SCENARIO.loop;
  const t = frozenAt ?? time;
  const now = scenarioAt(t);

  place(player, now.player);
  place(traffic, now.traffic);
  for (const w of traffic.userData.wheels) w.rotation.x = -now.traffic.travelled / CAR.wheelRadius;
  for (const w of playerBody.userData.wheels) w.rotation.x = -now.player.s / CAR.wheelRadius;

  // Steering wheel: anticlockwise for a left turn, as the driver sees it.
  wheel.rotation.z = Math.atan(CAR.wheelbase * now.player.steer) * CAR.steeringRatio;
  const mph = now.player.speed * 2.237;
  speedNeedle.rotation.z = rad(225 - (mph / 120) * 270);
  revNeedle.rotation.z = rad(225 - (0.12 + mph / 60) * 270);
  indicator.visible = now.indicatorLeft && (t * 2.6) % 1 < 0.5;

  // Head: turned right to check for traffic, otherwise looking into the bend.
  const lead = THREE.MathUtils.clamp(now.lookLead * VIEW.curveLead, -0.35, 0.35);
  const yawRight = now.lookRight * lookRightAngle - (1 - now.lookRight) * lead;
  driverCamera.rotation.set(rad(VIEW.pitch), -yawRight, 0);

  if (now.caption !== caption) {
    caption = now.caption;
    captionElement.textContent = caption;
  }
  const fade = frozenAt === null ? Math.max(1 - t / FADE, (t - (SCENARIO.loop - FADE)) / FADE, 0) : 0;
  fadeElement.style.opacity = fade.toFixed(2);

  renderer.render(scene, camera);
  if (!paused && frozenAt === null && !document.hidden) watchFrameRate(dt);
}
frame();

if (params.has('debug')) {
  window.__demo = {
    Vector3: THREE.Vector3,
    scene,
    renderer,
    camera,
    player,
    traffic,
    wheel,
    scenarioAt,
    SCENARIO,
    freeze(seconds) {
      frozenAt = seconds;
    },
    get lookRightAngle() {
      return lookRightAngle;
    },
    get pixelRatio() {
      return pixelRatio;
    },
  };
}
