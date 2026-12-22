import { toneOf, toRgb } from '../lib/day';
import { LIGHT, light } from './sky';
import { animate, easeOut } from './store';

/**
 * Shadows of lettering that stands upright on flat ground, seen against the light.
 *
 * Every glyph is painted into a texture once. Its shadow is the same picture laid on the
 * ground: whatever stands h above the foot of the letter lands at foot + h × cast. The
 * higher it stood, the softer its edge, because the sun is a disc and not a point.
 */
const VERTEX = `#version 300 es
in vec2 corner;
uniform vec4 box;    // left, foot, width, height of the glyph, in CSS pixels
uniform vec2 lean, view;
uniform float lift, pad;
out vec2 at;         // where this point was while the glyph stood: from the left, above the foot
void main() {
  at = mix(vec2(-pad, lift > 0. ? -pad : 0.), box.zw + pad, corner);
  vec2 ground = box.xy + vec2(at.x, 0.) + (at.y + lift) * lean;
  gl_Position = vec4((ground / view * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D glyphs;
uniform vec3 color;
uniform vec2 origin, texel;   // the glyph's left foot in the texture, and one CSS pixel
uniform float lift, soft, reach, detail;
out vec4 result;
void main() {
  float h = at.y + lift;
  float radius = soft * h + .6;
  float level = max(0., log2(radius * detail * .55));
  float sum = 0.;
  // 24 points of a sunflower: an even spread over a disc without a visible pattern.
  for (int i = 0; i < 24; i++) {
    float turn = float(i) * 2.39996;
    vec2 p = at + radius * sqrt((float(i) + .5) / 24.) * vec2(cos(turn), sin(turn));
    sum += textureLod(glyphs, origin + p * vec2(1., -1.) * texel, level).r;
  }
  float alpha = sum / 24. * mix(1., .78, smoothstep(0., reach, h));
  result = vec4(color, 1.) * alpha;
}`;

const uniforms = ['box', 'lean', 'view', 'lift', 'pad', 'color', 'origin', 'texel', 'soft', 'reach', 'detail'] as const;

interface Lab {
  gl: WebGL2RenderingContext;
  at: Record<(typeof uniforms)[number], WebGLUniformLocation | null>;
}

/** Browsers only hand out a few WebGL contexts, so all stages share this one. */
let lab: Lab | undefined;
let failed = false;

function openLab(): Lab | undefined {
  if (lab || failed) return lab;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) {
    failed = true;
    return;
  }
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    failed = true;
    console.warn('No soft shadows:', gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  // Two shadows on the same spot are no darker than one.
  gl.blendEquation(gl.MAX);
  canvas.addEventListener('webglcontextlost', () => (lab = undefined));
  return (lab = { gl, at: Object.fromEntries(uniforms.map((name) => [name, gl.getUniformLocation(program, name)])) as Lab['at'] });
}

/** Whether shadows can be drawn at all; site.css has a plainer version for when they cannot. */
export const canCast = () => Boolean(openLab());

/** One glyph with its shadow. */
export interface Letter {
  /** The element that holds the glyph. */
  el: HTMLElement;
  x: number;
  foot: number;
  width: number;
  height: number;
  /** Length of its shadow relative to the rest of the stage. */
  k: number;
  /** How far off the ground it is, in pixels. */
  lift: number;
}
interface Placed extends Letter {
  origin: [number, number];
}

const ruler = document.createElement('canvas').getContext('2d')!;

/** Every visible glyph of an element, measured where the browser put it. */
function lettersOf(text: HTMLElement) {
  const found: (Letter & { char: string; font: string; up: number; size: number })[] = [];
  const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
    const el = node.parentElement!;
    const style = getComputedStyle(el);
    const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ruler.font = font;
    for (let i = 0; i < node.data.length; i++) {
      const char = node.data[i]!;
      if (!char.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getClientRects()[0];
      if (!box?.width) continue;
      const { fontBoundingBoxAscent: ascent, actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = ruler.measureText(char);
      // A comma stands on the ground with its tail, a quotation mark hangs in the air.
      const below = Math.max(0, down);
      found.push({ el, char, font, up, size: parseFloat(style.fontSize), x: box.left, foot: box.top + ascent + below, width: box.width, height: up + below, k: 1, lift: 0 });
    }
  }
  return found;
}

/** A canvas behind some text, on which the text casts its shadow. */
export class Stage {
  /** Length of the shadows: 0 is none, 1 is as long as the sun makes them. */
  k = 0;
  letters: Letter[] = [];
  #canvas = document.createElement('canvas');
  #pen = this.#canvas.getContext('2d')!;
  #lab?: Lab;
  #texture?: WebGLTexture;
  #sheet: [number, number] = [1, 1];
  #detail = 1;
  #pad = 0;
  #reach = 1;
  #size: [number, number] = [0, 0];
  #seen = false;
  #stale = true;
  #queued = false;
  #stop?: () => void;

  /**
   * @param host  a positioned element that isolates its stacking order
   * @param text  the letters, somewhere inside the host
   * @param room  how far the canvas may stick out of the host, in heights of the text's line
   */
  constructor(
    readonly host: HTMLElement,
    readonly text: HTMLElement,
    readonly room = 0,
  ) {
    this.#canvas.className = 'cast';
    this.#canvas.setAttribute('aria-hidden', 'true');
    new ResizeObserver(() => this.#queue(true)).observe(text);
    new IntersectionObserver(
      ([entry]) => {
        this.#seen = entry!.isIntersecting;
        if (this.#seen && this.#stale) this.draw();
      },
      { rootMargin: '30%' },
    ).observe(host);
    document.documentElement.addEventListener(LIGHT, () => this.#queue());
  }

  #queue(measure = false) {
    if (measure) this.#lab = undefined;
    this.#stale = true;
    if (this.#queued || !this.#seen) return;
    this.#queued = true;
    requestAnimationFrame(() => {
      this.#queued = false;
      this.draw();
    });
  }

  /** Moves the shadow to another length. */
  to(k: number, ms = 500) {
    this.#stop?.();
    const from = this.k;
    this.#stop = animate(ms, (part) => {
      this.k = from + (k - from) * easeOut(part);
      this.draw();
    });
  }

  measure() {
    const { gl } = (this.#lab = openLab()!);
    const letters = lettersOf(this.text);
    const before = this.letters;
    const largest = Math.max(1, ...letters.map((l) => l.size));
    this.#reach = Math.max(1, ...letters.map((l) => l.height));
    this.#pad = Math.ceil(largest * 0.12 + 3);
    // Shadows are soft, so even giant letters do with a small picture.
    this.#detail = Math.min(devicePixelRatio, 2, 360 / largest);

    const room = this.room * largest;
    const host = this.host.getBoundingClientRect();
    const text = this.text.getBoundingClientRect();
    const box = this.room
      ? { left: text.left - room * 1.9, top: text.top, width: text.width + room * 3.8, height: text.height + room * 0.7 }
      : // The shadow of a letter that hops lands further away.
        { left: host.left, top: host.top, width: host.width, height: host.height + this.#reach * 0.4 };
    this.#size = [box.width, box.height];
    const density = Math.min(devicePixelRatio, 2, Math.sqrt(6e6 / (box.width * box.height)));
    this.#canvas.width = Math.round(box.width * density);
    this.#canvas.height = Math.round(box.height * density);
    Object.assign(this.#canvas.style, { left: `${box.left - host.left}px`, top: `${box.top - host.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    // Only now, or moving it into place would count as a jump of the page.
    if (!this.#canvas.isConnected) this.host.prepend(this.#canvas);

    // Pack the glyphs into rows of one picture.
    const side = 2048;
    let [x, y, row] = [0, 0, 0];
    const cells = letters.map((letter) => {
      const [w, h] = [letter.width, letter.height].map((v) => Math.ceil((v + this.#pad * 2) * this.#detail)) as [number, number];
      if (x + w > side) [x, y, row] = [0, y + row, 0];
      const cell = { letter, x, y };
      x += w;
      row = Math.max(row, h);
      return cell;
    });
    const picture = document.createElement('canvas');
    picture.width = side;
    picture.height = Math.max(1, y + row);
    const pen = picture.getContext('2d')!;
    pen.fillRect(0, 0, side, picture.height);
    pen.fillStyle = '#fff';
    for (const { letter, x, y } of cells) {
      pen.setTransform(this.#detail, 0, 0, this.#detail, x, y);
      pen.font = letter.font;
      pen.fillText(letter.char, this.#pad, this.#pad + letter.up);
    }
    this.#sheet = [side, picture.height];
    this.letters = cells.map(({ letter: { el, x, foot, width, height }, x: left, y: top }, i): Placed => ({
      el,
      x: x - box.left,
      foot: foot - box.top,
      width,
      height,
      k: before[i]?.k ?? 1,
      lift: 0,
      origin: [(left + this.#pad * this.#detail) / side, (top + (this.#pad + height) * this.#detail) / picture.height],
    }));

    gl.deleteTexture(this.#texture ?? null);
    this.#texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.#texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  draw() {
    this.#stale = !this.#seen;
    if (!this.#seen || !openLab()) return;
    if (this.#lab !== lab) this.measure();
    const { gl, at } = this.#lab!;
    const { width, height } = this.#canvas;
    this.#pen.clearRect(0, 0, width, height);
    if (this.k < 0.01) return;
    if (gl.canvas.width < width) gl.canvas.width = width;
    if (gl.canvas.height < height) gl.canvas.height = height;
    const now = light();
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, this.#texture!);
    gl.uniform2f(at.view, ...this.#size);
    gl.uniform3f(at.color, ...toRgb(toneOf(now, 'shade')));
    gl.uniform2f(at.texel, this.#detail / this.#sheet[0], this.#detail / this.#sheet[1]);
    gl.uniform1f(at.detail, this.#detail);
    gl.uniform1f(at.pad, this.#pad);
    gl.uniform1f(at.reach, this.#reach);
    for (const letter of this.letters as Placed[]) {
      const k = this.k * letter.k;
      if (k < 0.01) continue;
      gl.uniform4f(at.box, letter.x, letter.foot, letter.width, letter.height);
      gl.uniform2f(at.lean, now.cast[0] * k, now.cast[1] * k);
      gl.uniform2f(at.origin, ...letter.origin);
      gl.uniform1f(at.lift, letter.lift);
      gl.uniform1f(at.soft, 0.02 + 0.035 * k);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    this.#pen.drawImage(gl.canvas, 0, gl.canvas.height - height, width, height, 0, 0, width, height);
  }
}
