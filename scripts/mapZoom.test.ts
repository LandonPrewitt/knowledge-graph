import assert from "node:assert/strict";
import test from "node:test";
import { zoomAt } from "../src/useMapDrag";

test("zooming out never enlarges a fitted map on a small screen", () => {
  const camera = { x: 120, y: 100, k: 0.04 };
  const point = { x: 50, y: 50 };
  assert.deepEqual(zoomAt(camera, 0.8, point, point, 0.04), camera);
  const larger = zoomAt(camera, 1.28, point, point, 0.04);
  const restored = zoomAt(larger, 1 / 1.28, point, point, 0.04);
  assert.ok(Math.abs(restored.k - camera.k) < 1e-10);
  assert.ok(Math.hypot(restored.x - camera.x, restored.y - camera.y) < 1e-10);
});

test("pinching keeps the same map point between the fingers while moving", () => {
  const camera = { x: 20, y: 35, k: 0.5 };
  const from = { x: 100, y: 80 };
  const to = { x: 140, y: 70 };
  for (const factor of [0.01, 0.5, 2, 10]) {
    const next = zoomAt(camera, factor, from, to, 0.2);
    assert.ok(next.k >= 0.075 && next.k <= 3.5);
    assert.equal(next.x + 160 * next.k, to.x);
    assert.equal(next.y + 90 * next.k, to.y);
  }
});
