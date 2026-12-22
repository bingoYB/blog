import { person } from '../lib/person';
import { calm } from './store';

/** A small person who walks wherever they are sent. Drawn by Person.astro. */
export class Walker {
  x = 0;
  y = 0;
  #goal: [number, number] = [0, 0];
  #stride = 0;
  #frame = 0;
  #last = 0;
  #arrived?: () => void;
  #height: number;
  #paths: SVGPathElement[];

  /** The position is that of the feet, in the coordinates of the element's container. */
  constructor(readonly el: SVGElement) {
    this.#height = el.getBoundingClientRect().height;
    this.#paths = [...el.querySelectorAll('path')];
  }

  put(x: number, y: number) {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    [this.x, this.y] = this.#goal = [x, y];
    this.#pose();
  }

  go(x: number, y: number, arrived?: () => void) {
    this.#goal = [x, y];
    this.#arrived = arrived;
    if (calm()) {
      this.put(x, y);
      return arrived?.();
    }
    if (this.#frame) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(this.#walk);
  }

  #walk = () => {
    const now = performance.now();
    const seconds = Math.min(0.05, (now - this.#last) / 1000);
    this.#last = now;
    const [dx, dy] = [this.#goal[0] - this.x, this.#goal[1] - this.y];
    const far = Math.hypot(dx, dy);
    // Unhurried nearby, running when there is ground to cover.
    const step = Math.min(far, Math.max(this.#height * 1.6, far * 6) * seconds);
    if (far > 0.5) {
      this.x += (dx / far) * step;
      this.y += (dy / far) * step;
      // No more than five strides a second, or the legs become a blur.
      this.#stride += Math.min(step / (this.#height * 0.5), seconds * 10) * Math.PI;
      this.#pose();
      this.#frame = requestAnimationFrame(this.#walk);
      return;
    }
    // Put the feet down before standing still.
    const rest = Math.round(this.#stride / Math.PI) * Math.PI;
    this.#stride += (rest - this.#stride) * Math.min(1, seconds * 18);
    [this.x, this.y] = this.#goal;
    this.#pose();
    if (Math.abs(rest - this.#stride) > 0.03) {
      this.#frame = requestAnimationFrame(this.#walk);
      return;
    }
    this.#stride = 0;
    this.#frame = 0;
    this.#pose();
    const done = this.#arrived;
    this.#arrived = undefined;
    done?.();
  };

  #pose() {
    const swing = Math.sin(this.#stride);
    const shape = person(Math.cos(this.#stride), [Math.max(0, swing) * 9, Math.max(0, -swing) * 9]);
    for (const path of this.#paths) path.setAttribute('d', shape);
    this.el.style.transform = `translate(${this.x.toFixed(1)}px, ${(this.y - Math.abs(swing) * this.#height * 0.04).toFixed(1)}px)`;
  }
}
