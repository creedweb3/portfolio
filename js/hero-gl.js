// Hero background: WebGL grid cells that glow red near the cursor, twinkle, and ripple on click.
// It lines up with the CSS grid on <body>, so the page looks the same if WebGL is missing.
(() => {
  const canvas = document.querySelector(".hero-gl");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const CELL = 40;
  const MAX_RIPPLES = 4;

  const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
  const fs = `
precision mediump float;
uniform vec2 uRes;      // canvas size, device px
uniform float uDpr;
uniform float uTime;
uniform vec2 uMouse;    // css px, top-left origin
uniform float uHover;   // 0..1
uniform vec3 uRip[${MAX_RIPPLES}]; // x, y (css px), start time
uniform float uTw;      // twinkle strength, fades to 0 when the page is idle
const float CELL = ${CELL.toFixed(1)};
const vec3 RED = vec3(1.0, 0.231, 0.306);

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

void main(){
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 cell = floor(css / CELL);
  vec2 local = fract(css / CELL);
  vec2 centre = (cell + 0.5) * CELL;

  float d = length(centre - uMouse);
  float glow = smoothstep(150.0, 0.0, d) * uHover;

  float h = hash(cell);
  float tw = uTw * step(0.86, h) * pow(max(0.0, sin(uTime * (0.35 + h * 0.5) + h * 40.0)), 24.0);

  float ring = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    float age = uTime - uRip[i].z;
    if (age > 0.0 && age < 2.4) {
      float r = age * 520.0;
      float dd = length(centre - uRip[i].xy);
      ring = max(ring, exp(-pow((dd - r) / 46.0, 2.0)) * (1.0 - age / 2.4));
    }
  }

  float fill = max(max(glow * glow * 0.1, tw * 0.1), ring * 0.18);
  float inset = step(0.08, local.x) * step(local.x, 0.92) * step(0.08, local.y) * step(local.y, 0.92);
  float px = 1.0 / CELL;
  float onLine = 1.0 - step(px, local.x) * step(px, local.y);
  float lineGlow = onLine * max(glow * 0.35, ring * 0.3);

  float fade = 1.0 - smoothstep(uRes.y / uDpr - 220.0, uRes.y / uDpr, css.y);
  float a = clamp(fill * inset + lineGlow, 0.0, 1.0) * fade;
  gl_FragColor = vec4(RED * a, a);
}`;

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn("hero-gl disabled:", err);
    return;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = (n) => gl.getUniformLocation(prog, n);
  const uRes = u("uRes"), uDpr = u("uDpr"), uTime = u("uTime"), uMouse = u("uMouse"), uHover = u("uHover"), uRip = u("uRip"), uTw = u("uTw");
  gl.clearColor(0, 0, 0, 0);

  const hero = canvas.parentElement;
  let dpr = 1, w = 0, h = 0;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw(performance.now());
  };

  // The grid rests after IDLE ms without pointer activity: the twinkle fades out and drawing stops until the next move or tap.
  const IDLE = 8000;
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, hover: 0, active: false, last: performance.now() };
  let tw = 1;
  const ripples = new Float32Array(MAX_RIPPLES * 3).fill(-99);
  let ri = 0;
  const t0 = performance.now();

  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    [mouse.tx, mouse.ty] = local(e);
    if (mouse.x < -999) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.active = true; mouse.last = performance.now();
    wake();
  });
  hero.addEventListener("pointerleave", () => { mouse.active = false; wake(); });
  hero.addEventListener("pointerdown", (e) => {
    mouse.last = performance.now();
    if (e.target.closest("a, button")) { wake(); return; }
    const [x, y] = local(e);
    ripples.set([x, y, (performance.now() - t0) / 1000], ri * 3);
    ri = (ri + 1) % MAX_RIPPLES;
    wake();
  });

  function draw(now) {
    const t = (now - t0) / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.12;
    mouse.y += (mouse.ty - mouse.y) * 0.12;
    mouse.hover += ((mouse.active ? 1 : 0) - mouse.hover) * 0.06;
    tw += ((now - mouse.last < IDLE ? 1 : 0) - tw) * 0.08;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uDpr, dpr);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uHover, mouse.hover);
    gl.uniform3fv(uRip, ripples);
    gl.uniform1f(uTw, tw);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let raf = 0, visible = true;
  const busy = (now) => {
    if (now - mouse.last < IDLE || tw > 0.01 || mouse.hover > 0.01) return true;
    const t = (now - t0) / 1000;
    for (let i = 0; i < MAX_RIPPLES; i++) if (t - ripples[i * 3 + 2] < 2.4) return true;
    return false;
  };
  const loop = (now) => {
    draw(now);
    raf = visible && !document.hidden && !reduce.matches && busy(now) ? requestAnimationFrame(loop) : 0;
  };
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(hero);
  document.addEventListener("visibilitychange", wake);
  reduce.addEventListener("change", wake);
  new ResizeObserver(resize).observe(hero);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; visible = false; });

  resize();
  wake();
})();
