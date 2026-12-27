export interface SpringConfig {
  /** Seconds the motion takes to feel done. */
  response: number;
  /** 0 = no overshoot, towards 1 = bouncier. */
  bounce: number;
}

/** Closed-form damped spring: exact for any dt, and retargeting keeps the velocity. */
export class Spring {
  value: number;
  velocity = 0;

  constructor(value = 0) {
    this.value = value;
  }

  step(target: number, dt: number, { response, bounce }: SpringConfig): void {
    const w = (2 * Math.PI) / response;
    const z = 1 - bounce;
    const x = this.value - target;
    const v = this.velocity;
    const e = Math.exp(-z * w * dt);
    if (z >= 1) {
      const b = v + w * x;
      this.value = target + (x + b * dt) * e;
      this.velocity = (b - w * (x + b * dt)) * e;
      return;
    }
    const wd = w * Math.sqrt(1 - z * z);
    const b = (v + z * w * x) / wd;
    const c = Math.cos(wd * dt);
    const s = Math.sin(wd * dt);
    this.value = target + e * (x * c + b * s);
    this.velocity = e * ((b * wd - z * w * x) * c - (x * wd + z * w * b) * s);
  }
}
