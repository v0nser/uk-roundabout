// The roundabout and its surroundings: ground, tarmac, paint, island, trees, sky, light.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD, SKY } from './config.js';
import { speckleTexture, chevronTexture } from './textures.js';

const R = ROAD.outerRadius;
const HALF_ROAD = ROAD.laneWidth; // each road has one lane in each direction
const MID_RADIUS = (ROAD.islandRadius + ROAD.outerRadius) / 2;
const QUARTER = Math.PI / 2;

// Everything is described once for the south road, then turned a quarter at a
// time: south -> west -> north -> east. A proper rotation, so left stays left.
const turned = ([x, z], quarters) => {
  for (let i = 0; i < quarters; i++) [x, z] = [-z, x];
  return [x, z];
};

// Texture coordinates straight from world position, so every ground piece lines up.
function worldUV(geometry, metresPerTile) {
  const position = geometry.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / metresPerTile;
    uv[i * 2 + 1] = position.getZ(i) / metresPerTile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

const flat = (geometry) => geometry.rotateX(-QUARTER); // XY plane -> lying on the ground

// ── Tarmac: the ring, four roads, and the curved corners where they meet ────
function tarmacGeometry() {
  const parts = [flat(new THREE.RingGeometry(ROAD.islandRadius, R, 96))];

  for (let k = 0; k < 4; k++) {
    const length = ROAD.armLength + 0.5;
    parts.push(
      flat(new THREE.PlaneGeometry(HALF_ROAD * 2, length))
        .translate(0, 0, R - 0.5 + length / 2)
        .rotateY(-k * QUARTER),
    );
  }

  // Corner on the west side of the south road: a kerb arc that touches both the
  // road edge and the outside of the roundabout.
  const c = ROAD.cornerRadius;
  const cornerZ = Math.sqrt((R + c) ** 2 - (HALF_ROAD + c) ** 2);
  const sweep = Math.acos((HALF_ROAD + c) / (R + c));
  const outline = [];
  for (let i = 0; i <= 12; i++) {
    const phi = (sweep * i) / 12;
    outline.push([-(HALF_ROAD + c) + c * Math.cos(phi), cornerZ - c * Math.sin(phi)]);
  }
  const [endX, endZ] = outline[outline.length - 1];
  const inner = R - 0.3; // tuck the patch slightly under the ring and the road
  const from = Math.atan2(-endX, endZ);
  const to = Math.asin((HALF_ROAD - 0.2) / inner);
  for (let i = 0; i <= 6; i++) {
    const psi = from + ((to - from) * i) / 6;
    outline.push([-inner * Math.sin(psi), inner * Math.cos(psi)]);
  }
  outline.push([-(HALF_ROAD - 0.2), cornerZ]);

  const corners = [];
  for (const mirror of [1, -1]) {
    for (let k = 0; k < 4; k++) {
      const points = outline.map(([x, z]) => turned([mirror * x, z], k));
      corners.push(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))));
    }
  }
  parts.push(flat(new THREE.ShapeGeometry(corners)));

  return worldUV(mergeGeometries(parts).translate(0, 0.02, 0), 3);
}

// ── White paint: every marking is a thin rectangle in one shared geometry ───
class Paint {
  constructor(height) {
    this.height = height;
    this.positions = [];
  }

  line([x1, z1], [x2, z2], width) {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const nx = (-(z2 - z1) / length) * (width / 2);
    const nz = ((x2 - x1) / length) * (width / 2);
    const a = [x1 + nx, z1 + nz];
    const b = [x1 - nx, z1 - nz];
    const c = [x2 - nx, z2 - nz];
    const d = [x2 + nx, z2 + nz];
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  triangle(a, b, c) {
    // Wind it so the face points up.
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    for (const [x, z] of up > 0 ? [a, b, c] : [a, c, b]) this.positions.push(x, this.height, z);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

function paintGeometry() {
  const paint = new Paint(0.035);
  const line = ROAD.giveWayLine;

  for (let k = 0; k < 4; k++) {
    const at = (x, z) => turned([x, z], k);

    // Centre line of the road.
    for (let z = line + 0.6; z < R + ROAD.armLength - 4; z += 6) paint.line(at(0, z), at(0, z + 4), 0.12);

    // Give-way line: dashes across the entry lane only. For a driver coming in,
    // that is the left half of the road.
    for (let x = -0.2; x - 0.6 > -(HALF_ROAD + 1.3); x -= 0.9) paint.line(at(x, line), at(x - 0.6, line), 0.3);

    // Give-way triangle painted in the entry lane, pointing at the driver.
    const centre = -HALF_ROAD / 2;
    const base = line + 1.4;
    const tip = base + 3.75;
    paint.line(at(centre - 0.62, base), at(centre + 0.62, base), 0.15);
    paint.line(at(centre - 0.62, base), at(centre, tip), 0.15);
    paint.line(at(centre + 0.62, base), at(centre, tip), 0.15);
  }

  // Dashed line between the two lanes of the roundabout.
  const around = (radius, angle) => [radius * Math.sin(angle), -radius * Math.cos(angle)];
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    paint.line(around(MID_RADIUS, angle), around(MID_RADIUS, angle + 2 / MID_RADIUS), 0.12);
  }

  // Solid edge line round the island.
  const edge = ROAD.islandRadius + 0.4;
  for (let i = 0; i < 72; i++) {
    paint.line(around(edge, (i / 72) * Math.PI * 2), around(edge, ((i + 1) / 72) * Math.PI * 2), 0.15);
  }
  return paint.geometry();
}

// ── Island: kerb, grass mound, and a chevron board facing each entry ────────
function buildIsland(grass) {
  const island = new THREE.Group();
  const r = ROAD.islandRadius;

  const kerb = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r + 0.05, 0.16, 64).translate(0, 0.08, 0),
    new THREE.MeshLambertMaterial({ color: 0xb8b8b0 }),
  );
  kerb.receiveShadow = true;

  const mound = new THREE.Mesh(
    worldUV(new THREE.SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, QUARTER).scale(r - 0.25, 0.9, r - 0.25).translate(0, 0.15, 0), 6),
    grass,
  );
  mound.receiveShadow = true;
  island.add(kerb, mound);

  const grey = new THREE.MeshLambertMaterial({ color: 0x70757a });
  const face = new THREE.MeshLambertMaterial({ map: chevronTexture() });
  const boardGeometry = new THREE.BoxGeometry(3.6, 0.9, 0.06);
  const postGeometry = mergeGeometries([
    new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8).translate(-1.4, -0.75, -0.06),
    new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8).translate(1.4, -0.75, -0.06),
  ]);
  for (let k = 0; k < 4; k++) {
    const board = new THREE.Mesh(boardGeometry, [grey, grey, grey, grey, face, grey]); // picture on the front only
    const [x, z] = turned([0, r - 1.1], k);
    board.position.set(x, 1.3, z);
    board.rotation.y = -k * QUARTER; // face the road it belongs to
    board.castShadow = true;
    board.add(new THREE.Mesh(postGeometry, grey));
    island.add(board);
  }
  return island;
}

// ── Trees, kept clear of the roads and of the learner's view to the right ───
function buildTrees() {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots = [];
  for (let tries = 0; spots.length < 34 && tries < 4000; tries++) {
    const x = (random() - 0.5) * 220;
    const z = (random() - 0.5) * 220;
    if (Math.hypot(x, z) < 30) continue;
    if (Math.abs(x) < 11 || Math.abs(z) < 11) continue;
    if (x > 0 && z > 0 && z < 30) continue; // nothing between the give-way line and the road from the right
    spots.push([x, z, 0.8 + random() * 0.7]);
  }

  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.26, 2.4, 6).translate(0, 1.2, 0),
    new THREE.MeshLambertMaterial({ color: 0x5b4632 }),
    spots.length,
  );
  const crowns = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.9, 1).translate(0, 3.7, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    spots.length,
  );
  const matrix = new THREE.Matrix4();
  const colour = new THREE.Color();
  spots.forEach(([x, z, scale], i) => {
    matrix.makeScale(scale, scale, scale).setPosition(x, 0, z);
    trunks.setMatrixAt(i, matrix);
    crowns.setMatrixAt(i, matrix);
    crowns.setColorAt(i, colour.setHSL(0.27 + random() * 0.06, 0.5, 0.13 + random() * 0.06));
  });
  trunks.castShadow = crowns.castShadow = true;
  const trees = new THREE.Group();
  trees.add(trunks, crowns);
  return trees;
}

// ── Sky: a big sphere with a gradient. Also used for reflections on the cars ─
export function buildSky() {
  const radius = 450;
  const geometry = new THREE.SphereGeometry(radius, 32, 16);
  const position = geometry.attributes.position;
  const colours = new Float32Array(position.count * 3);
  const zenith = new THREE.Color(SKY.zenith);
  const horizon = new THREE.Color(SKY.horizon);
  const ground = new THREE.Color(SKY.ground);
  const colour = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i) / radius;
    if (height >= 0) colour.lerpColors(horizon, zenith, Math.pow(height, 0.45));
    else colour.lerpColors(horizon, ground, Math.min(1, -height * 8));
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const sky = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -1;
  return sky;
}

export function buildWorld(scene, { smallScreen }) {
  scene.fog = new THREE.Fog(SKY.horizon, 90, 260);
  scene.add(buildSky());

  const grass = new THREE.MeshLambertMaterial({ map: speckleTexture([84, 124, 60], 26, 8) });
  const ground = new THREE.Mesh(worldUV(flat(new THREE.PlaneGeometry(600, 600)), 7), grass);
  ground.receiveShadow = true;

  const tarmac = new THREE.Mesh(
    tarmacGeometry(),
    new THREE.MeshLambertMaterial({ map: speckleTexture([70, 72, 76], 30, 10) }),
  );
  tarmac.receiveShadow = true;

  const paint = new THREE.Mesh(
    paintGeometry(),
    new THREE.MeshLambertMaterial({ color: 0xe6e6e0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  );
  paint.receiveShadow = true;

  // A dark band of distant trees, so the ground does not end in a hard line.
  const treeline = new THREE.Mesh(
    new THREE.CylinderGeometry(175, 175, 9, 64, 1, true).translate(0, 4.5, 0),
    new THREE.MeshLambertMaterial({ color: 0x2f4a2a, side: THREE.BackSide }),
  );

  scene.add(ground, tarmac, paint, buildIsland(grass), buildTrees(), treeline);

  // Sun from above and to the right of the approaching driver, plus soft sky light.
  scene.add(new THREE.HemisphereLight(0xdcebff, 0x4d5a3c, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
  sun.position.set(34, 60, 30);
  sun.target.position.set(0, 0, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(smallScreen ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 10, far: 170 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  return { sun };
}
