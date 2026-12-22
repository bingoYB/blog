import { isDark, LOOK, type Rgb } from './store';

/**
 * Dauber ink on paper.
 *
 * One WebGL canvas lies over its host and is blended with the print below it: multiply
 * by day, screen under the lamp-off "UV" theme. Every dab is evaluated per pixel: a
 * wobbly outline, fibres that wick the ink outwards, a darker rim where the ink pools,
 * and the lighter, grainy middle a foam tip leaves behind.
 *
 * While the tip touches the paper the ink spreads with the square root of time, which
 * is what Washburn's equation says about liquids creeping into a porous material.
 */
const MAX = 28;

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `precision highp float;
uniform vec2 uSize; uniform float uDpr; uniform int uCount; uniform bool uDark;
uniform vec4 uA[${MAX}]; uniform vec4 uB[${MAX}]; uniform vec3 uC[${MAX}];
uniform sampler2D uShape;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+17.; a*=.5; } return v; }
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)/uDpr;
  vec3 paper=vec3(1.), light=vec3(0.);
  for(int i=0;i<${MAX};i++){
    if(i>=uCount) break;
    vec4 A=uA[i], B=uB[i];
    float r=A.z, seed=A.w, wet=B.x, strength=B.y, own=B.w;
    vec2 d=p-A.xy;
    if(dot(d,d)>r*r*4.8) continue;
    float s=sin(B.z), c=cos(B.z);
    vec2 q=mat2(c,-s,s,c)*d; q.y*=mix(1.05,1.,own);
    float dist=length(q), angle=atan(q.y,q.x);
    float outline=mix(1.,texture2D(uShape,vec2(angle/6.2831853+.5,.5)).r+.5,own);
    float wobble=(fbm(vec2(cos(angle),sin(angle))*1.3+seed)-.47)*mix(.18,.05,own);
    float fibre=(fbm(p*.10+seed*3.)-.47)*r*.13*wet;
    float fine=(noise(p*.6+seed)-.5)*r*.018;
    float edge=r*outline*(1.+wobble)+fibre+fine;
    float soft=mix(.9,max(1.1,r*.03),wet);
    float body=1.-smoothstep(edge-soft,edge+soft*.7,dist);
    float rim=exp(-pow((dist-(edge-r*.06))/(r*.055),2.));
    float foam=mix(.84,1.,min(1.,fbm(p*.2+seed*7.)*1.3));
    float middle=1.-.16*exp(-pow(dist/(r*.55),2.));
    float a=clamp(body*foam*middle*(.88+.30*rim)*strength,0.,1.);
    paper*=mix(vec3(1.),pow(uC[i],vec3(1.+rim*.35)),a);
    float glow=exp(-max(dist-edge,0.)/(r*.28))*.20*strength;
    light+=uC[i]*(a*(.90+.28*rim)+glow*(1.-body));
  }
  gl_FragColor=vec4(uDark?light:paper,1.);
}`;

export interface Dab {
  x: number;
  y: number;
  /** Radius of a normal, short press. */
  r0: number;
  r: number;
  rgb: Rgb;
  seed: number;
  rot: number;
  wet: number;
  strength: number;
  /** Use the hand-drawn outline instead of a plain round tip. */
  own: boolean;
  phase: 'held' | 'settling' | 'dry' | 'fading';
  since: number;
  from: { r: number; wet: number };
}

type DabInput = Pick<Dab, 'x' | 'y' | 'r0' | 'rgb'> & Partial<Pick<Dab, 'seed' | 'rot' | 'own'>>;
type Box = [left: number, top: number, right: number, bottom: number];

const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export class InkLayer {
  readonly canvas = document.createElement('canvas');
  /** Called after the host changed size, to put dabs back over their squares. */
  onresize?: () => void;

  private dabs: Dab[] = [];
  private hover?: Dab;
  private gl: WebGLRenderingContext | null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private dpr = 1;
  private dirty?: Box;
  private frame = 0;
  private ready = false;

  constructor(
    private host: HTMLElement,
    private bleed = 0,
  ) {
    this.canvas.className = 'ink';
    this.canvas.setAttribute('aria-hidden', 'true');
    if (bleed) this.canvas.style.cssText = `inset:-${bleed}px;width:calc(100% + ${bleed * 2}px);height:calc(100% + ${bleed * 2}px)`;
    host.append(this.canvas);
    this.gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (this.gl) this.setup(this.gl);
    else this.canvas.hidden = true;

    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.setup(this.gl!);
      this.repaint();
    });
    new ResizeObserver(() => this.fit()).observe(host);
    document.documentElement.addEventListener(LOOK, () => this.repaint());
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.repaint());
    this.fit();
  }

  get size() {
    return this.dabs.length;
  }

  /** Coordinates of a client point inside the host. */
  locate(clientX: number, clientY: number): [number, number] {
    const box = this.host.getBoundingClientRect();
    return [clientX - box.left, clientY - box.top];
  }

  /** The tip touches the paper. Ink keeps spreading until `lift`. */
  press(input: DabInput): Dab {
    const dab = this.make(input, 'held');
    this.push(dab);
    this.animate();
    return dab;
  }

  lift(dab: Dab) {
    if (dab.phase !== 'held') return;
    this.change(dab, 'settling');
  }

  /** A mark that was made earlier and has long dried. `k` is its stored size. */
  add(input: DabInput & { k?: number }): Dab {
    const dab = this.make(input, 'dry');
    dab.r = dab.r0 * (input.k ?? 1);
    dab.wet = 1;
    dab.strength = 1;
    this.push(dab);
    this.touch(dab);
    this.animate();
    return dab;
  }

  fade(dab: Dab) {
    if (this.dabs.includes(dab)) this.change(dab, 'fading');
  }

  clear() {
    this.dabs = [];
    this.repaint();
  }

  /** The hovering tip: a faint preview of where ink would land. */
  tip(input: DabInput | null) {
    if (this.hover) this.touch(this.hover);
    this.hover = undefined;
    if (input) {
      this.hover = { ...this.make({ seed: 3, rot: 0, ...input }, 'dry'), r: input.r0 * 0.9, wet: 0.1, strength: 0.34 };
      this.touch(this.hover);
    }
    this.animate();
  }

  /** Replace the outline used by dabs with `own: true`. */
  shape(radii?: number[]) {
    const gl = this.gl;
    if (!gl) return;
    const data = new Uint8Array(64).map((_, i) => Math.round(Math.min(1, Math.max(0, (radii?.[i] ?? 1) - 0.5)) * 255));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 64, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
    this.repaint();
  }

  repaint() {
    this.dirty = [0, 0, Infinity, Infinity];
    this.animate();
  }

  private make(input: DabInput, phase: Dab['phase']): Dab {
    return {
      seed: Math.random() * 60,
      // A stamp with a shape of its own is held roughly the same way every time.
      rot: input.own ? (Math.random() - 0.5) * 0.5 : Math.random() * 6.28,
      own: false,
      ...input,
      r: input.r0 * 0.78,
      wet: 0.2,
      strength: 0,
      phase,
      since: performance.now(),
      from: { r: 0, wet: 0 },
    };
  }

  private push(dab: Dab) {
    this.dabs.push(dab);
    if (this.dabs.length > MAX - 1) this.touch(this.dabs.shift()!);
  }

  private change(dab: Dab, phase: Dab['phase']) {
    dab.phase = phase;
    dab.since = performance.now();
    dab.from = { r: dab.r, wet: dab.wet };
    this.animate();
  }

  /** Advance one dab. Returns false once it has stopped moving. */
  private step(dab: Dab, now: number): boolean {
    const t = (now - dab.since) / 1000;
    if (dab.phase === 'held') {
      dab.r = dab.r0 * Math.min(1.65, 0.8 + 0.3 * Math.sqrt(t));
      dab.wet = Math.min(1, 0.2 + 0.8 * Math.sqrt(t / 1.2));
      dab.strength = Math.min(1, 0.35 + t / 0.09);
      return true;
    }
    if (dab.phase === 'settling') {
      const e = easeOut(t / 0.9);
      dab.r = dab.from.r * (1 + 0.06 * e);
      dab.wet = dab.from.wet + (1 - dab.from.wet) * e;
      dab.strength = 1;
      if (t >= 0.9) dab.phase = 'dry';
      return true;
    }
    if (dab.phase === 'fading') {
      dab.strength = 1 - easeOut(t / 0.7);
      if (t >= 0.7) this.dabs = this.dabs.filter((d) => d !== dab);
      return true;
    }
    return false;
  }

  private touch(dab: Dab) {
    const reach = dab.r * 2.2 + 2;
    const [x, y] = [dab.x + this.bleed, dab.y + this.bleed];
    const box: Box = [x - reach, y - reach, x + reach, y + reach];
    const old = this.dirty;
    this.dirty = old ? [Math.min(old[0], box[0]), Math.min(old[1], box[1]), Math.max(old[2], box[2]), Math.max(old[3], box[3])] : box;
  }

  private animate() {
    this.frame ||= requestAnimationFrame((now) => {
      this.frame = 0;
      let moving = false;
      for (const dab of [...this.dabs]) {
        const before = dab.r;
        if (!this.step(dab, now)) continue;
        moving = true;
        this.touch({ ...dab, r: Math.max(before, dab.r) });
      }
      this.draw();
      if (moving) this.animate();
    });
  }

  private setup(gl: WebGLRenderingContext) {
    this.ready = false;
    // Asking a program anything while it is still compiling stalls the page, which is
    // noticeable on phones. With this extension we can wait for it instead.
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.shape();

    const start = () => {
      if (gl.isContextLost()) return;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        setTimeout(start, 20);
        return;
      }
      gl.useProgram(program);
      for (const name of ['uSize', 'uDpr', 'uCount', 'uDark', 'uA', 'uB', 'uC']) this.uniforms[name] = gl.getUniformLocation(program, name);
      this.ready = true;
      this.repaint();
    };
    start();
  }

  private fit() {
    const { width, height } = this.host.getBoundingClientRect();
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round((width + this.bleed * 2) * this.dpr);
    const h = Math.round((height + this.bleed * 2) * this.dpr);
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.onresize?.();
    this.repaint();
  }

  private draw() {
    const { gl, dirty, canvas, dpr } = this;
    if (!gl || !this.ready || !dirty) return;
    this.dirty = undefined;
    const x0 = Math.max(0, Math.floor(dirty[0] * dpr));
    const y0 = Math.max(0, Math.floor(dirty[1] * dpr));
    const x1 = Math.min(canvas.width, Math.ceil(dirty[2] * dpr));
    const y1 = Math.min(canvas.height, Math.ceil(dirty[3] * dpr));
    if (x1 <= x0 || y1 <= y0) return;

    const all = this.hover ? [...this.dabs, this.hover] : this.dabs;
    const a = new Float32Array(MAX * 4);
    const b = new Float32Array(MAX * 4);
    const c = new Float32Array(MAX * 3);
    all.forEach((dab, i) => {
      a.set([dab.x + this.bleed, dab.y + this.bleed, dab.r, dab.seed], i * 4);
      b.set([dab.wet, dab.strength, dab.rot, dab.own ? 1 : 0], i * 4);
      c.set(dab.rgb, i * 3);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, canvas.height - y1, x1 - x0, y1 - y0);
    gl.uniform2f(this.uniforms.uSize!, canvas.width, canvas.height);
    gl.uniform1f(this.uniforms.uDpr!, dpr);
    gl.uniform1i(this.uniforms.uCount!, all.length);
    gl.uniform1i(this.uniforms.uDark!, isDark() ? 1 : 0);
    gl.uniform4fv(this.uniforms.uA!, a);
    gl.uniform4fv(this.uniforms.uB!, b);
    gl.uniform3fv(this.uniforms.uC!, c);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
