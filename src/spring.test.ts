import assert from "node:assert/strict";
import { test } from "node:test";
import { Spring } from "./spring.ts";

for (const bounce of [0, 0.2]) {
  const cfg = { response: 0.5, bounce };

  test(`bounce ${bounce}: frame rate does not change the motion`, () => {
    const a = new Spring(0);
    const b = new Spring(0);
    a.step(100, 0.1, cfg);
    for (let i = 0; i < 100; i++) b.step(100, 0.001, cfg);
    assert.ok(Math.abs(a.value - b.value) < 1e-6);
    assert.ok(Math.abs(a.velocity - b.velocity) < 1e-6);
  });

  test(`bounce ${bounce}: retargeting mid-flight keeps the velocity`, () => {
    const s = new Spring(0);
    s.step(100, 0.1, cfg);
    const v = s.velocity;
    s.step(-300, 1e-6, cfg);
    assert.ok(v > 0 && Math.abs(s.velocity - v) < 1);
  });

  test(`bounce ${bounce}: settles on the target`, () => {
    const s = new Spring(0);
    let max = 0;
    for (let i = 0; i < 300; i++) {
      s.step(100, 1 / 60, cfg);
      max = Math.max(max, s.value);
    }
    assert.ok(Math.abs(s.value - 100) < 1e-3);
    assert.equal(max > 100.01, bounce > 0);
  });
}
