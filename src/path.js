// A path is a chain of straight lines and circular arcs.
// No three.js in here, so it can be checked from Node (see scripts/check.mjs).
//
// Curvature is positive for a left turn. Turning left makes the compass
// heading smaller.

export const line = (length) => ({ length, curvature: 0 });

export const arc = (radius, angle, turn) => ({
  length: radius * angle,
  curvature: (turn === 'left' ? 1 : -1) / radius,
});

function advance({ x, z, heading, curvature: k }, d) {
  if (k === 0) {
    return { x: x + Math.sin(heading) * d, z: z - Math.cos(heading) * d, heading };
  }
  const h = heading - k * d;
  return {
    x: x + (Math.cos(h) - Math.cos(heading)) / k,
    z: z + (Math.sin(h) - Math.sin(heading)) / k,
    heading: h,
  };
}

export function buildPath(start, segments) {
  const pieces = [];
  let at = { ...start };
  let s0 = 0;
  for (const segment of segments) {
    const piece = { ...segment, ...at, s0 };
    pieces.push(piece);
    at = advance(piece, segment.length);
    s0 += segment.length;
  }
  const length = s0;

  function pieceAt(s) {
    let found = pieces[0];
    for (const piece of pieces) if (piece.s0 <= s) found = piece;
    return found;
  }

  function poseAt(s) {
    const clamped = Math.min(Math.max(s, 0), length);
    const piece = pieceAt(clamped);
    return { ...advance(piece, clamped - piece.s0), curvature: piece.curvature };
  }

  // Average curvature over a stretch of the path, so steering and gaze change smoothly.
  function curvatureNear(s, behind, ahead, samples = 8) {
    let sum = 0;
    for (let i = 0; i < samples; i++) {
      sum += poseAt(s + behind + ((ahead - behind) * i) / (samples - 1)).curvature;
    }
    return sum / samples;
  }

  return {
    length,
    marks: pieces.map((piece) => piece.s0 + piece.length), // where each segment ends
    poseAt,
    curvatureNear,
  };
}
