// The car, made in code so there is no third-party model and no licence to check.
//
//   createCarExterior()  the outside: what you see of other cars.
//   createCockpit()      the inside of a right-hand-drive car: what the driver sees.
//
// Car space: forward is -Z, right is +X, up is +Y, origin on the road under the
// middle of the car. Side profiles are drawn as (forward, up) and extruded
// across the width.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR } from './config.js';
import { plateTexture, clusterTexture, CLUSTER } from './textures.js';

const standard = (color, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const merge = (geometries) => mergeGeometries(geometries.map((g) => (g.index ? g.toNonIndexed() : g)));

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function acrossWidth(shape, width, bevel) {
  const depth = width - bevel * 2;
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  })
    .translate(0, 0, -depth / 2)
    .rotateY(Math.PI / 2); // profile "forward" -> -Z, extrusion -> across the car
}

// A straight bar between two points (pillars, roof rails).
function beam(from, to, width, depth) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const direction = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  const middle = a.add(b).multiplyScalar(0.5);
  return new THREE.BoxGeometry(width, direction.length(), depth).applyQuaternion(turn).translate(middle.x, middle.y, middle.z);
}

function quad(a, b, c, d) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  geometry.computeVertexNormals();
  return geometry;
}

function tint(geometry, hex) {
  const colour = new THREE.Color(hex);
  const colours = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colours.length; i += 3) colours.set([colour.r, colour.g, colour.b], i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// ── Exterior ───────────────────────────────────────────────────────────────

const FRONT_AXLE = 1.28;
const REAR_AXLE = -1.22;
const BODY_BEVEL = 0.04;
const CABIN_BEVEL = 0.05;
const CABIN_WIDTH = 1.5;
// The cabin profile, shared by the bodywork and the glass that sits on it.
const SCREEN = { base: [0.86, 0.94], top: [0.22, 1.4] };
const HATCH = { top: [-1.36, 1.4], base: [-1.9, 0.97] };

function lowerBodyShape() {
  const arch = 0.4;
  const sill = 0.22;
  const drop = Math.asin((CAR.wheelRadius - sill) / arch);
  const reach = arch * Math.cos(drop);
  const shape = new THREE.Shape();
  shape.moveTo(-1.98, 0.3); // rear bumper
  shape.lineTo(-2.02, 0.55);
  shape.quadraticCurveTo(-2.03, 0.9, -1.92, 0.98); // tailgate
  shape.lineTo(0.8, 0.96); // waistline
  shape.quadraticCurveTo(1.5, 0.93, 1.88, 0.76); // bonnet
  shape.quadraticCurveTo(2.02, 0.68, 2.02, 0.5); // nose
  shape.lineTo(1.96, 0.28); // front bumper
  shape.lineTo(FRONT_AXLE + reach, sill);
  shape.absarc(FRONT_AXLE, CAR.wheelRadius, arch, -drop, Math.PI + drop, false); // front wheel arch
  shape.lineTo(REAR_AXLE + reach, sill);
  shape.absarc(REAR_AXLE, CAR.wheelRadius, arch, -drop, Math.PI + drop, false); // rear wheel arch
  shape.closePath();
  return shape;
}

function cabinShape() {
  const shape = new THREE.Shape();
  shape.moveTo(...SCREEN.base);
  shape.lineTo(...SCREEN.top); // windscreen
  shape.quadraticCurveTo(-0.55, 1.475, ...HATCH.top); // roof
  shape.lineTo(...HATCH.base); // rear window
  shape.closePath();
  return shape;
}

function sideWindows() {
  const front = new THREE.Shape([[0.62, 1.0], [0.18, 1.33], [-0.42, 1.36], [-0.42, 1.0]].map(([u, v]) => new THREE.Vector2(u, v)));
  const rear = new THREE.Shape(
    [[-0.52, 1.0], [-0.52, 1.36], [-1.18, 1.35], [-1.4, 1.25], [-1.62, 1.03]].map(([u, v]) => new THREE.Vector2(u, v)),
  );
  const pane = () => new THREE.ShapeGeometry([front, rear]).rotateY(Math.PI / 2);
  const offset = CABIN_WIDTH / 2 + 0.006;
  return [pane().translate(offset, 0, 0), pane().translate(-offset, 0, 0)];
}

// A pane lying on a sloping face of the cabin, lifted just clear of the bodywork.
function slopingPane([u1, v1], [u2, v2], inset, halfBottom, halfTop) {
  const length = Math.hypot(u2 - u1, v2 - v1);
  let [nu, nv] = [(v2 - v1) / length, -(u2 - u1) / length];
  if (nv < 0) [nu, nv] = [-nu, -nv]; // outward is the way that points up
  const lift = CABIN_BEVEL + 0.006;
  const point = (f, x) => [x, v1 + (v2 - v1) * f + nv * lift, -(u1 + (u2 - u1) * f + nu * lift)];
  return quad(point(inset, -halfBottom), point(inset, halfBottom), point(1 - inset, halfTop), point(1 - inset, -halfTop));
}

function wheelGeometry() {
  const r = CAR.wheelRadius;
  const onAxle = (geometry) => geometry.rotateZ(Math.PI / 2);
  const parts = [
    tint(onAxle(new THREE.CylinderGeometry(r, r, 0.2, 24)), 0x111214), // tyre
    tint(onAxle(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.205, 20)), 0xb9bec6), // alloy
    tint(onAxle(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.215, 10)), 0x2a2c30), // hub
  ];
  // Dark gaps between five spokes, so you can see the wheel turning.
  for (let i = 0; i < 5; i++) {
    parts.push(tint(box(0.212, 0.1, 0.05, 0, r * 0.42, 0).rotateX((i / 5) * Math.PI * 2), 0x1a1c1f));
  }
  return merge(parts);
}

export function createCarExterior(paintColour, plate = 'RB26 UKD') {
  const car = new THREE.Group();
  const half = CAR.width / 2;

  const paint = standard(paintColour, 0.32, 0.55);
  const body = new THREE.Mesh(
    merge([
      acrossWidth(lowerBodyShape(), CAR.width, BODY_BEVEL),
      acrossWidth(cabinShape(), CABIN_WIDTH, CABIN_BEVEL),
      box(0.2, 0.12, 0.08, half + 0.08, 0.99, -0.62), // door mirrors
      box(0.2, 0.12, 0.08, -half - 0.08, 0.99, -0.62),
    ]),
    paint,
  );
  body.castShadow = true;

  const glassMaterial = standard(0x0c1218, 0.08, 0.9);
  glassMaterial.side = THREE.DoubleSide;
  const glass = new THREE.Mesh(
    merge([
      ...sideWindows(),
      slopingPane(SCREEN.base, SCREEN.top, 0.08, 0.66, 0.62), // windscreen
      slopingPane(HATCH.base, HATCH.top, 0.1, 0.64, 0.6), // rear window
    ]),
    glassMaterial,
  );

  // Small dark details that make it read as a car: grille, door lines, handles.
  const details = [box(0.7, 0.09, 0.04, 0, 0.56, -2.045), box(1.1, 0.1, 0.04, 0, 0.34, -2.005)];
  for (const side of [1, -1]) {
    const x = side * (half - 0.002);
    details.push(
      box(0.01, 0.66, 0.012, x, 0.63, -0.72), // front edge of the front door
      box(0.01, 0.66, 0.012, x, 0.63, 0.47), // between the doors
      box(0.01, 0.36, 0.012, x, 0.79, 1.02), // rear edge of the back door, above the wheel arch
      box(0.016, 0.025, 0.11, x, 0.88, 0.33), // handles
      box(0.016, 0.025, 0.11, x, 0.88, 0.89),
    );
  }
  const trim = new THREE.Mesh(merge(details), standard(0x101214, 0.6));

  const lamp = (color, emissive) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.7, roughness: 0.25 });
  const headlights = new THREE.Mesh(
    merge([box(0.36, 0.11, 0.12, 0.6, 0.67, -1.98), box(0.36, 0.11, 0.12, -0.6, 0.67, -1.98)]),
    lamp(0xffffff, 0xfff1cc),
  );
  const tailLights = new THREE.Mesh(
    merge([box(0.32, 0.13, 0.1, 0.66, 0.84, 2.0), box(0.32, 0.13, 0.1, -0.66, 0.84, 2.0)]),
    lamp(0xb01010, 0x8a0000),
  );

  const plateGeometry = new THREE.PlaneGeometry(0.52, 0.11);
  const frontPlate = new THREE.Mesh(plateGeometry, new THREE.MeshStandardMaterial({ map: plateTexture(plate, '#f4f4f0'), roughness: 0.6 }));
  frontPlate.position.set(0, 0.42, -2.055);
  frontPlate.rotation.y = Math.PI;
  const rearPlate = new THREE.Mesh(plateGeometry, new THREE.MeshStandardMaterial({ map: plateTexture(plate, '#f2c200'), roughness: 0.6 }));
  rearPlate.position.set(0, 0.62, 2.072);

  const wheelMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
  const wheelShape = wheelGeometry();
  const wheels = [];
  for (const x of [half - 0.13, -half + 0.13]) {
    for (const z of [-FRONT_AXLE, -REAR_AXLE]) {
      const wheel = new THREE.Mesh(wheelShape, wheelMaterial);
      wheel.position.set(x, CAR.wheelRadius, z);
      wheels.push(wheel);
    }
  }

  car.add(body, glass, trim, headlights, tailLights, frontPlate, rearPlate, ...wheels);
  car.userData.wheels = wheels;
  return car;
}

// ── Cockpit ────────────────────────────────────────────────────────────────

export function createCockpit(paintColour) {
  const cockpit = new THREE.Group();
  const [eyeX] = CAR.eye; // the driver sits on the right: this is a UK car
  const plastic = standard(0x1c1e22, 0.85);
  const lining = standard(0x565a61, 1);

  // Dashboard, door panels, instrument hood, wipers, mirror shells.
  const dash = new THREE.Shape();
  dash.moveTo(0.38, 0.45);
  dash.lineTo(0.36, 0.86);
  dash.quadraticCurveTo(0.36, 0.955, 0.47, 0.962);
  dash.lineTo(0.87, 0.945);
  dash.lineTo(0.87, 0.45);
  dash.closePath();

  const hood = new THREE.CylinderGeometry(0.19, 0.19, 0.24, 16, 1, false, Math.PI / 2, Math.PI)
    .rotateX(Math.PI / 2)
    .scale(1, 0.42, 1)
    .translate(eyeX, 0.955, -0.47);
  const instrumentPod = new THREE.BoxGeometry(0.34, 0.14, 0.05).rotateX(-0.3).translate(eyeX, 0.9, -0.365);

  const trim = new THREE.Mesh(
    merge([
      acrossWidth(dash, 1.5, 0.015),
      hood,
      instrumentPod,
      box(0.12, 0.67, 1.75, 0.8, 0.635, 0.03), // right door
      box(0.12, 0.67, 1.75, -0.8, 0.635, 0.03), // left door
      box(0.07, 0.05, 0.5, 0.71, 0.74, 0.0), // armrests
      box(0.07, 0.05, 0.5, -0.71, 0.74, 0.0),
      box(0.2, 0.13, 0.08, 0.98, 0.99, -0.66), // right door mirror
      box(0.2, 0.13, 0.08, -0.98, 0.99, -0.66), // left door mirror
      box(0.6, 0.012, 0.03, -0.32, 0.962, -0.93).rotateY(0.03), // wipers
      box(0.6, 0.012, 0.03, 0.34, 0.962, -0.93).rotateY(0.03),
      box(0.03, 0.1, 0.03, 0, 1.43, -0.3), // stalk of the interior mirror
    ]),
    plastic,
  );

  // Windscreen pillars, roof rails and roof lining.
  const frame = new THREE.Mesh(
    merge([
      beam([0.75, 0.96, -0.84], [0.61, 1.47, -0.22], 0.065, 0.1), // right A-pillar
      beam([-0.75, 0.96, -0.84], [-0.61, 1.47, -0.22], 0.065, 0.1), // left A-pillar
      beam([0.61, 1.47, -0.22], [0.61, 1.47, 0.75], 0.07, 0.07),
      beam([-0.61, 1.47, -0.22], [-0.61, 1.47, 0.75], 0.07, 0.07),
      box(1.3, 0.05, 1.05, 0, 1.495, 0.27),
    ]),
    lining,
  );

  // Bonnet, seen over the dashboard.
  const bonnetShape = new THREE.Shape();
  bonnetShape.moveTo(0.84, 0.6);
  bonnetShape.lineTo(0.84, 0.93);
  bonnetShape.quadraticCurveTo(1.45, 0.905, 1.9, 0.78);
  bonnetShape.quadraticCurveTo(2.02, 0.72, 2.02, 0.6);
  bonnetShape.closePath();
  const bonnet = new THREE.Mesh(acrossWidth(bonnetShape, 1.7, 0.02), standard(paintColour, 0.32, 0.55));

  // Mirrors: polished metal that reflects the sky, which reads as glass.
  const mirrorMaterial = standard(0xaab4c0, 0.04, 1);
  const mirrorGlass = (w, h, x, y, z, turn) => {
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mirrorMaterial);
    mirror.position.set(x, y, z);
    mirror.rotation.y = turn; // angled towards the driver
    return mirror;
  };
  const interiorMirror = new THREE.Group();
  interiorMirror.position.set(0, 1.375, -0.3);
  interiorMirror.rotation.y = 0.35;
  interiorMirror.add(new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.062, 0.03), plastic), mirrorGlass(0.19, 0.046, 0, 0, 0.017, 0));

  // Steering wheel, on the right. It tilts back towards the driver and turns with the road.
  const column = new THREE.Group();
  column.position.set(eyeX, 0.87, -0.16);
  column.rotation.x = -0.42;
  const wheel = new THREE.Mesh(
    merge([
      new THREE.TorusGeometry(0.185, 0.017, 10, 40),
      new THREE.CylinderGeometry(0.06, 0.06, 0.04, 20).rotateX(Math.PI / 2),
      box(0.14, 0.03, 0.018, 0.115, -0.02, 0),
      box(0.14, 0.03, 0.018, -0.115, -0.02, 0),
      box(0.03, 0.14, 0.018, 0, -0.115, 0),
    ]),
    standard(0x26282c, 0.6),
  );
  const columnParts = new THREE.Mesh(
    merge([
      new THREE.CylinderGeometry(0.04, 0.04, 0.3, 12).rotateX(Math.PI / 2).translate(0, 0, -0.16),
      box(0.13, 0.014, 0.014, 0.11, 0, -0.06), // stalks
      box(0.13, 0.014, 0.014, -0.11, 0, -0.06),
    ]),
    plastic,
  );
  column.add(wheel, columnParts);

  // Instruments, seen through the top half of the steering wheel.
  const cluster = new THREE.Group();
  cluster.position.set(eyeX, 0.9, -0.335);
  cluster.rotation.x = -0.3;
  const clusterWidth = 0.31;
  const clusterHeight = clusterWidth * (CLUSTER.height / CLUSTER.width);
  cluster.add(new THREE.Mesh(new THREE.PlaneGeometry(clusterWidth, clusterHeight), new THREE.MeshBasicMaterial({ map: clusterTexture() })));
  const needleMaterial = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
  const needleShape = new THREE.BoxGeometry(0.036, 0.0035, 0.0005).translate(0.018, 0, 0);
  const needle = ([px, py]) => {
    const mesh = new THREE.Mesh(needleShape, needleMaterial);
    mesh.position.set((px / CLUSTER.width - 0.5) * clusterWidth, (0.5 - py / CLUSTER.height) * clusterHeight, 0.001);
    cluster.add(mesh);
    return mesh;
  };
  const speedNeedle = needle(CLUSTER.speed);
  const revNeedle = needle(CLUSTER.revs);
  const indicator = new THREE.Mesh(new THREE.CircleGeometry(0.009, 3).rotateZ(Math.PI), new THREE.MeshBasicMaterial({ color: 0x2bff6a }));
  indicator.position.set(-0.014, clusterHeight * 0.36, 0.001);
  cluster.add(indicator);

  // Touchscreen in the middle of the dashboard.
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.15, 0.012), standard(0x07090c, 0.12, 0.3));
  screen.position.set(0, 1.0, -0.4);
  screen.rotation.x = -0.25;

  cockpit.add(
    trim,
    frame,
    bonnet,
    interiorMirror,
    mirrorGlass(0.17, 0.105, 0.98, 0.99, -0.6, -0.2),
    mirrorGlass(0.17, 0.105, -0.98, 0.99, -0.58, 0.45),
    column,
    cluster,
    screen,
  );
  return { cockpit, wheel, speedNeedle, revNeedle, indicator };
}
