import { hexOf, orbShape, toneOf, type Tone } from '../../lib/day';
import { person } from '../../lib/person';
import { LIGHT, light } from '../sky';
import { calm, read, write } from '../store';

/**
 * <toy-circle>: draw a circle in the sky, get told how human it is, keep it as your sun.
 * Used by /odds/draw-a-circle/.
 */
interface Point {
  x: number;
  y: number;
  t: number;
}
interface Circle {
  x: number;
  y: number;
  r: number;
}

const zh = document.documentElement.lang.startsWith('zh');
const T = zh
  ? {
      sky: '画圈用的一块天空',
      prompt: '在这里画一个圈',
      label: '活人含量 %',
      open: '还没画成一圈，再来一次。',
      tiny: '太小了，画大一点。',
      idle: '画一笔，别抬手，首尾接上就算。',
      off: '离正圆平均差',
      speed: '快慢起伏',
      machine: '让机器画一个',
      again: '重画',
      hang: '挂到天上去',
      hung: '挂上去了。往后你在这个站看到的太阳和月亮，都长这样。',
      reset: '换回圆的',
      wasReset: '换回来了，又是圆圆的一个。',
      verdicts: [
        [4, '机器。圆得没有一点破绽。'],
        [24, '手很稳，稳得有点可疑。'],
        [59, '是人。'],
        [84, '是人，手里还有点事。'],
        [100, '不能更活了。'],
      ] as [number, string][],
    }
  : {
      sky: 'A patch of sky to draw on',
      prompt: 'Draw a circle here',
      label: 'Human content, %',
      open: 'That is not a full circle yet. Try again.',
      tiny: 'Too small. Draw a bigger one.',
      idle: 'One stroke, no lifting, and join the ends.',
      off: 'Average distance from a true circle',
      speed: 'Unevenness of speed',
      machine: 'Let the machine draw',
      again: 'Start over',
      hang: 'Hang it in the sky',
      hung: 'There it is. From now on, this is what the sun and the moon look like to you here.',
      reset: 'Back to a round one',
      wasReset: 'Back to a plain round one.',
      verdicts: [
        [4, 'Machine. There is not one flaw in it.'],
        [24, 'A steady hand. Suspiciously steady.'],
        [59, 'Human.'],
        [84, 'Human, and a little distracted.'],
        [100, 'It does not get more alive than this.'],
      ] as [number, string][],
    };

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Points at equal distances along the stroke, so that slow parts do not count double. */
function resample(points: Point[], count: number): Point[] {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y));
  const total = at.at(-1)!;
  let i = 1;
  return Array.from({ length: count }, (_, k) => {
    const goal = (total * k) / (count - 1);
    while (i < points.length - 1 && at[i]! < goal) i++;
    const [a, b] = [points[i - 1]!, points[i]!];
    const f = (goal - at[i - 1]!) / (at[i]! - at[i - 1]! || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: a.t + (b.t - a.t) * f };
  });
}

/** Kåsa's least-squares circle (1976). Centring the points first leaves a 2×2 system. */
function fit(points: Point[]): Circle {
  const mx = mean(points.map((p) => p.x));
  const my = mean(points.map((p) => p.y));
  let [uu, vv, uv, a, b] = [0, 0, 0, 0, 0];
  for (const p of points) {
    const [u, v] = [p.x - mx, p.y - my];
    uu += u * u;
    vv += v * v;
    uv += u * v;
    a += (u * (u * u + v * v)) / 2;
    b += (v * (u * u + v * v)) / 2;
  }
  const det = uu * vv - uv * uv || 1;
  const cu = (a * vv - b * uv) / det;
  const cv = (b * uu - a * uv) / det;
  return { x: mx + cu, y: my + cv, r: Math.sqrt(cu * cu + cv * cv + (uu + vv) / points.length) };
}

/** How far the stroke travels around the centre, in turns. */
function turns(points: Point[], c: Circle) {
  let sum = 0;
  for (let i = 1; i < points.length; i++) {
    let d = Math.atan2(points[i]!.y - c.y, points[i]!.x - c.x) - Math.atan2(points[i - 1]!.y - c.y, points[i - 1]!.x - c.x);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    sum += d;
  }
  return Math.abs(sum) / (2 * Math.PI);
}

/** Wobble carries most of the score. Uneven speed adds up to 30 points. */
function judge(points: Point[]) {
  const line = resample(points, 180);
  const circle = fit(line);
  const off = mean(line.map((p) => Math.abs(Math.hypot(p.x - circle.x, p.y - circle.y) - circle.r))) / circle.r;
  const steps = resample(points, 25);
  const times = steps.slice(1).map((p, i) => p.t - steps[i]!.t);
  const speed = Math.sqrt(mean(times.map((t) => (t - mean(times)) ** 2))) / (mean(times) || 1);
  return { line, circle, off, speed, closed: turns(line, circle) >= 0.86, score: Math.min(100, Math.round(off * 1400 + Math.min(30, speed * 45))) };
}

/** 64 radii around the centre, 1 being the mean: the shape orbShape() cuts out. */
function outline(line: Point[], c: Circle): number[] {
  const bins = Array.from({ length: 64 }, () => [] as number[]);
  for (const p of resample(line, 720)) {
    const turn = Math.atan2(p.y - c.y, p.x - c.x) / (2 * Math.PI) + 0.5;
    bins[Math.min(63, Math.floor(turn * 64))]!.push(Math.hypot(p.x - c.x, p.y - c.y) / c.r);
  }
  const known = bins.map((bin) => (bin.length ? mean(bin) : NaN));
  const filled = known.map((value, i) => {
    if (!Number.isNaN(value)) return value;
    let [back, ahead] = [1, 1];
    while (back < 64 && Number.isNaN(known[(i - back + 64) % 64]!)) back++;
    while (ahead < 64 && Number.isNaN(known[(i + ahead) % 64]!)) ahead++;
    const [from, to] = [known[(i - back + 64) % 64]!, known[(i + ahead) % 64]!];
    return from + ((to - from) * back) / (back + ahead);
  });
  return filled.map((value) => Number(Math.min(1.45, Math.max(0.55, value)).toFixed(3)));
}

const tone = (name: Tone) => hexOf(toneOf(light(), name));

customElements.define(
  'toy-circle',
  class extends HTMLElement {
    #points: Point[] = [];
    #result?: ReturnType<typeof judge>;
    #run = 0;

    connectedCallback() {
      this.innerHTML = `
        <div class="circle-sky">
          <svg class="person" viewBox="0 0 100 100" aria-hidden="true"><path class="person-cast" d="${person()}"/><path d="${person()}"/></svg>
          <p>${T.prompt}</p>
          <canvas role="img" aria-label="${T.sky}"></canvas>
        </div>
        <div class="circle-panel">
          <div role="status">
            <p class="circle-score"><span>${T.label}</span><b>?</b></p>
            <p class="circle-verdict">${T.idle}</p>
          </div>
          <dl hidden><div><dt>${T.off}</dt><dd></dd></div><div><dt>${T.speed}</dt><dd></dd></div></dl>
          <div class="circle-actions">
            <button type="button" data-do="hang" hidden>${T.hang}</button>
            <button type="button" data-do="machine">${T.machine}</button>
            <button type="button" data-do="again" hidden>${T.again}</button>
            <button type="button" data-do="reset" hidden>${T.reset}</button>
          </div>
        </div>`;
      const canvas = this.querySelector('canvas')!;
      const place = (e: PointerEvent): Point => {
        const box = canvas.getBoundingClientRect();
        return { x: e.clientX - box.left, y: e.clientY - box.top, t: e.timeStamp };
      };

      canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        this.#clear();
        this.#points = [place(e)];
        this.#sky.classList.add('is-used');
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!canvas.hasPointerCapture(e.pointerId) || !this.#points.length) return;
        const steps = e.getCoalescedEvents?.() ?? [];
        for (const step of steps.length ? steps : [e]) {
          const p = place(step);
          const last = this.#points.at(-1)!;
          if (Math.hypot(p.x - last.x, p.y - last.y) >= 1.5) this.#points.push(p);
        }
        this.#paint();
      });
      const done = () => this.#finish();
      canvas.addEventListener('pointerup', done);
      canvas.addEventListener('pointercancel', done);

      const actions: Record<string, () => void> = {
        machine: () => this.#machine(),
        again: () => this.#clear(true),
        hang: () => this.#hang(),
        reset: () => {
          write({ orb: undefined });
          document.documentElement.style.removeProperty('--orb-shape');
          this.#clear(true);
          this.#say(T.wasReset);
        },
      };
      this.addEventListener('click', (e) => actions[(e.target as HTMLElement).dataset.do ?? '']?.());
      new ResizeObserver(() => this.#paint()).observe(canvas);
      document.documentElement.addEventListener(LIGHT, () => this.#paint());
      this.#buttons();
    }

    get #sky() {
      return this.querySelector<HTMLElement>('.circle-sky')!;
    }

    #button = (name: string) => this.querySelector<HTMLButtonElement>(`[data-do="${name}"]`)!;

    #buttons() {
      this.#button('hang').hidden = !this.#result || this.#result.score < 5;
      this.#button('again').hidden = !this.#points.length;
      this.#button('reset').hidden = !read().orb;
    }

    #say(text: string, score = '?') {
      this.querySelector('.circle-score b')!.textContent = score;
      this.querySelector('.circle-verdict')!.textContent = text;
    }

    #clear(all = false) {
      this.#run++;
      this.#points = [];
      this.#result = undefined;
      this.querySelector('dl')!.hidden = true;
      if (all) this.#sky.classList.remove('is-used');
      this.#say(T.idle);
      this.#paint();
      this.#buttons();
    }

    #finish() {
      const points = this.#points;
      if (!points.length || this.#result) return;
      const result = points.length > 8 ? judge(points) : undefined;
      if (!result?.closed || result.circle.r < 34) {
        const text = result?.closed ? T.tiny : T.open;
        this.#clear(true);
        return this.#say(text);
      }
      this.#result = result;
      const verdict = T.verdicts.find(([limit]) => result.score <= limit)![1];
      this.#say(verdict, String(result.score));
      const facts = this.querySelectorAll('dd');
      facts[0]!.textContent = `${(result.off * 100).toFixed(1)}%`;
      facts[1]!.textContent = `${Math.round(result.speed * 100)}%`;
      this.querySelector('dl')!.hidden = false;
      this.#paint();
      this.#buttons();
    }

    /** A perfect circle at a perfectly even speed. */
    async #machine() {
      this.#clear();
      const run = this.#run;
      const sky = this.#sky;
      sky.classList.add('is-used');
      const [w, h] = [sky.clientWidth, sky.clientHeight * 0.88];
      const at = (k: number): Point => {
        const angle = k * 2 * Math.PI - Math.PI / 2;
        return { x: w / 2 + Math.cos(angle) * h * 0.38, y: h / 2 + Math.sin(angle) * h * 0.38, t: k * 1000 };
      };
      const start = performance.now();
      for (let drawn = 0; drawn <= 240; ) {
        const now = calm() ? 1 : Math.min(1, (performance.now() - start) / 1000);
        while (drawn <= now * 240) this.#points.push(at(drawn++ / 240));
        this.#paint();
        if (drawn <= 240) await new Promise(requestAnimationFrame);
        if (run !== this.#run) return;
      }
      this.#finish();
    }

    /** The drawing leaves the page and takes the place of the sun. */
    async #hang() {
      if (!this.#result) return;
      const { line, circle, score } = this.#result;
      const orb = outline(line, circle);
      const shape = orbShape(orb);
      const from = this.#sky.getBoundingClientRect();
      write({ orb });
      this.#clear(true);
      this.#say(T.hung, String(score));
      if (!calm()) {
        const goal = document.querySelector('[data-sun]')!.getBoundingClientRect();
        const size = circle.r * 3;
        const [x, y] = [from.left + circle.x, from.top + circle.y];
        const kite = document.createElement('div');
        kite.className = 'kite';
        Object.assign(kite.style, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px`, clipPath: shape });
        document.body.append(kite);
        const [dx, dy] = [goal.left + goal.width / 2 - x, goal.top + goal.height / 2 - y];
        const flight = kite.animate({ transform: ['none', `translate(${dx}px, ${dy}px) scale(${(goal.width * 1.5) / size})`] }, { duration: 900, easing: 'cubic-bezier(0.5, -0.15, 0.25, 1)' });
        await flight.finished;
        kite.remove();
      }
      document.documentElement.style.setProperty('--orb-shape', shape);
    }

    #paint() {
      const canvas = this.querySelector('canvas')!;
      const { clientWidth: w, clientHeight: h } = canvas;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const g = canvas.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.lineCap = g.lineJoin = 'round';
      const p = this.#points;
      if (!p.length) return;
      if (!this.#result) {
        // Fast strokes are thin, as with a real brush.
        g.strokeStyle = tone('ink');
        for (let i = 1; i < p.length; i++) {
          const speed = Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y) / Math.max(1, p[i]!.t - p[i - 1]!.t);
          g.lineWidth = 13 - Math.min(6, speed * 3);
          g.beginPath();
          g.moveTo(p[i - 1]!.x, p[i - 1]!.y);
          g.lineTo(p[i]!.x, p[i]!.y);
          g.stroke();
        }
        return;
      }
      // Once the line is closed, it is a sun.
      const { circle: c, line } = this.#result;
      g.fillStyle = tone('orb');
      g.beginPath();
      line.forEach((q) => g.lineTo(q.x, q.y));
      g.fill();
      // The ideal circle, and a tick for every place the hand left it.
      g.strokeStyle = tone('ink');
      g.lineWidth = 2;
      g.beginPath();
      g.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      for (const q of line) {
        const angle = Math.atan2(q.y - c.y, q.x - c.x);
        g.moveTo(c.x + Math.cos(angle) * c.r, c.y + Math.sin(angle) * c.r);
        g.lineTo(q.x, q.y);
      }
      g.moveTo(c.x + 5, c.y);
      g.arc(c.x, c.y, 5, 0, Math.PI * 2);
      g.stroke();
    }
  },
);
