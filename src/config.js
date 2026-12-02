// Every number worth tuning lives here. Units: metres, seconds, degrees.
//
// World axes: +X is east, -Z is north, +Y is up.
// Cars are modelled facing -Z, so +X is the car's right-hand side,
// exactly like a three.js camera. Headings are compass bearings
// (0 = north, 90 = east), stored in radians.

export const ROAD = {
  laneWidth: 3.5,
  islandRadius: 8,
  outerRadius: 18, // two lanes go round between the island and here
  armLength: 62,
  cornerRadius: 6, // kerb radius where a road meets the roundabout
  giveWayLine: 18.2, // distance of the dashed line from the centre
};

export const CAR = {
  length: 4.1,
  width: 1.76,
  wheelbase: 2.5,
  wheelRadius: 0.31,
  steeringRatio: 14,
  eye: [0.37, 1.24, 0.25], // driver's eyes: right of centre, because the car is right-hand drive
};

export const PLAYER = {
  paint: 0xdfe3e8,
  startDistance: 44, // from the centre of the roundabout
  stopTime: 4.6, // brakes smoothly and is at rest by this time
  stopGap: 0.6, // front bumper to the give-way line
  goDelay: 1.1, // waits this long after the other car has crossed in front
  accel: 2,
  cruise: 7,
  entryRadius: 6, // radius of the left turn onto (and off) the roundabout
  exitStraight: 14,
};

export const TRAFFIC = {
  paint: 0x1d4ed8,
  speed: 7,
  passTime: 7.6, // the moment it crosses directly in front of the waiting car
};

export const VIEW = {
  hfov: 100, // horizontal field of view we aim for on any screen
  minVfov: 50,
  maxVfov: 80,
  pitch: -3,
  lookRight: 46, // how far the head turns...
  keepAheadInFrame: 10, // ...but never so far that the road ahead leaves the picture
  lookStart: 3.0,
  lookTurnTime: 1.3,
  lookHoldAfterPass: 0.3,
  lookBackTime: 0.8,
  curveLead: 2.5, // how strongly the eyes lead into a bend
};

export const SKY = { zenith: 0x2a6fd0, horizon: 0xcfe3f2, ground: 0x5b6b4a };
