export const WORLD_BOUNDS = 18;
export const CUT_RANGE = 2.8;

export function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function distance2D(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function distanceToSegment(point, start, end) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) {
    return distance2D(point, start);
  }
  const projection = clamp(
    ((point.x - start.x) * dx + (point.z - start.z) * dz) / lengthSquared,
    0,
    1,
  );
  const closest = {
    x: start.x + projection * dx,
    z: start.z + projection * dz,
  };
  return distance2D(point, closest);
}

export function nearestCuttableWire(wires, point, maxDistance = CUT_RANGE) {
  let nearest = null;
  let nearestDistance = maxDistance;
  for (const wire of wires) {
    if (wire.cut) continue;
    const distance = distanceToSegment(point, wire.a, wire.b);
    if (distance <= nearestDistance) {
      nearest = wire;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function movePlayer(position, input, delta, speed = 8, bounds = WORLD_BOUNDS) {
  const magnitude = Math.hypot(input.x, input.z);
  if (magnitude === 0 || delta <= 0) {
    return { x: position.x, z: position.z };
  }
  const distance = speed * delta;
  return {
    x: clamp(position.x + (input.x / magnitude) * distance, -bounds, bounds),
    z: clamp(position.z + (input.z / magnitude) * distance, -bounds, bounds),
  };
}

export function updateDetection(current, detected, delta, fillRate = 42, decayRate = 18) {
  const change = detected ? fillRate * delta : -decayRate * delta;
  return clamp(current + change, 0, 100);
}

export function updateBattery(current, moving, charging, delta) {
  const charge = charging ? 22 * delta : 0;
  const drain = moving ? 3 * delta : 0;
  return clamp(current + charge - drain, 0, 100);
}

export function createWireLayout() {
  const wires = [];
  let id = 1;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const x = -12 + col * 8;
      const z = -9 + row * 6;
      wires.push({
        id: `W${id}`,
        a: { x, z },
        b: { x: x + 4, z },
        cut: false,
      });
      id += 1;
    }
  }
  return wires;
}
