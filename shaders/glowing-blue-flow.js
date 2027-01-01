/**
 * Celestia Particles — Deck 01: Glowing Blue Particle Flow
 * Procedural billowing 3D silk-sheet particle field (pure WebGL, zero dependencies).
 * Apache-2.0 License
 */

export const VERT_SRC = `
precision highp float;

attribute float a_id;

uniform float u_time;
uniform float u_count;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform float u_dpr;
uniform float u_pass; // 0.0 = soft ambient bloom, 1.0 = crisp stardust sand

uniform float u_amplitude;
uniform float u_fold;
uniform float u_pointSize;
uniform float u_glow;
uniform float u_mouseStrength;
uniform float u_scatter;
uniform float u_tealMix;

uniform vec3 u_colorPrimary;
uniform vec3 u_colorSecondary;
uniform vec3 u_colorHighlight;

varying vec3 v_color;
varying float v_alpha;
varying float v_sparkle;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

vec3 hash31(float p) {
  vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

// Smooth 3D value noise
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float n = i.x + i.y * 57.0 + 113.0 * i.z;
  float n000 = hash11(n);
  float n100 = hash11(n + 1.0);
  float n010 = hash11(n + 57.0);
  float n110 = hash11(n + 58.0);
  float n001 = hash11(n + 113.0);
  float n101 = hash11(n + 114.0);
  float n011 = hash11(n + 170.0);
  float n111 = hash11(n + 171.0);

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);

  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * (noise3(p) * 2.0 - 1.0);
    p = p * 2.02 + vec3(13.7, 29.3, 19.1);
    a *= 0.5;
  }
  return v;
}

mat2 rot(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  // Two billowing overlapping silk sheets (primary 72%, background veil 28%)
  float sheet = step(0.72, fract(a_id * 0.38196601125));
  float sheetCount = max(u_count * (sheet < 0.5 ? 0.72 : 0.28), 1.0);

  // Stratified uniform 2D grid + per-cell jitter => crisp sand texture with zero banding
  float cols = floor(sqrt(u_count * 1.45));
  float rows = max(ceil(u_count / max(cols, 1.0)), 1.0);
  float colIdx = mod(a_id, cols);
  float rowIdx = floor(a_id / cols);

  vec3 rnd = hash31(a_id * 1.19 + u_pass * 47.3);
  float rnd4 = hash11(a_id * 3.17 + 11.4);

  float u = ((colIdx + rnd.x) / max(cols, 1.0)) * 2.0 - 1.0; // [-1, 1] left -> right
  float v = ((rowIdx + rnd.y) / max(rows, 1.0)) * 2.0 - 1.0; // [-1, 1] far -> near

  // Soft edge feathering so the sheet dissolves organically into black void
  float edgeX = 1.0 - smoothstep(0.86, 1.0, abs(u));
  float edgeZ = 1.0 - smoothstep(0.78, 1.0, abs(v));
  float edgeMask = edgeX * edgeZ;

  float t = u_time * 0.14;
  float sheetPhase = sheet * 4.35;

  // Broad 3D silk sheet coordinates
  float bx = u * 3.15;
  float bz = v * 2.45;

  // Multi-scale domain-warped billowing silk surface
  vec3 p0 = vec3(bx * 0.56 - t * 0.42 + sheetPhase, bz * 0.58 + t * 0.18, t * 0.24 + sheet * 1.7);
  float n1 = fbm(p0);
  float n2 = fbm(vec3(bx * 1.12 + n1 * 1.05 * u_fold + t * 0.20, bz * 1.08 - n1 * 0.85 * u_fold, t * 0.28 + 5.1 + sheetPhase));
  float n3 = noise3(vec3(bx * 2.3 - t * 0.35, bz * 2.3, t * 0.4 + sheetPhase)) * 2.0 - 1.0;

  // Macro diagonal swell: calm lower-left rising dramatically toward upper-right
  float diagRise = bx * 0.22 + smoothstep(-0.1, 2.2, bx) * 0.48 - 0.18;
  float macroWave = sin(bx * 0.95 - bz * 0.72 - t * 0.65 + sheet * 2.2) * 0.38
                  + cos(bx * 0.58 + bz * 1.35 + t * 0.45 + sheet * 1.5) * 0.30;

  // Lateral curl/fold displacement so crests overhang and turn tangent to camera rays
  float foldAmt = 0.68 * u_fold;
  vec3 pos;
  pos.x = bx + n2 * foldAmt + sin(bz * 1.55 + n1 * 2.4 + t * 0.35) * 0.28 * u_fold;
  pos.z = bz + n1 * foldAmt * 1.25 - sheet * 0.55;
  pos.y = diagRise
        + (macroWave + n1 * 0.92 + n2 * 0.36 + n3 * 0.08) * u_amplitude
        + sheet * 0.22;

  // Subtle scattered cosmic dust drifting off the main silk folds
  float isDust = step(0.91, rnd.z) * u_pass;
  pos += (hash31(a_id * 6.71) - 0.5) * mix(0.015, 0.24 * u_scatter, isDust);

  // Interactive mouse response: gentle local wave lift + smooth 3D camera parallax
  vec2 m = u_mouse * u_mouseStrength;
  vec2 mouseWorld = vec2(m.x * 2.1, m.y * 1.15);
  float distM = length(pos.xy - mouseWorld);
  float mouseLift = exp(-distM * distM * 0.55);
  pos.y += mouseLift * (0.28 * u_mouseStrength) * (0.35 + 0.65 * abs(m.y));
  pos.z += mouseLift * (0.30 * u_mouseStrength);

  // Oblique low-angle camera view (key to razor-sharp caustic silk ridges!)
  pos.xz = rot(m.x * 0.32) * pos.xz;
  pos.yz = rot(-0.26 - m.y * 0.24) * pos.yz;
  pos.xy += vec2(-m.x * 0.20, -m.y * 0.14);

  // Perspective projection
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec3 camPos = pos - vec3(0.0, 0.04, 3.55);
  float fov = 1.85;
  float invZ = 1.0 / max(-camPos.z, 0.25);

  vec2 clip = vec2(camPos.x / aspect, camPos.y) * fov * invZ;
  gl_Position = vec4(clip, clamp((-camPos.z - 0.5) / 10.0, -1.0, 1.0), 1.0);

  // Localized muted aquamarine/teal patches + rich electric cobalt/sapphire
  float tealField = smoothstep(0.24, 0.66, noise3(vec3(pos.x * 0.68 - t * 0.15, pos.z * 0.68 + 1.9, 2.7 + sheet * 0.4)));
  float rightBlueBoost = smoothstep(0.20, 1.85, pos.x);
  tealField *= (1.0 - rightBlueBoost * 0.72) * u_tealMix;

  float crestHeight = smoothstep(-0.55, 0.85, pos.y + n1 * 0.42);
  vec3 deepBase = u_colorPrimary * 0.72;
  vec3 col = mix(deepBase, u_colorPrimary * 1.65, clamp(0.35 + crestHeight * 0.85, 0.0, 1.0));
  col = mix(col, u_colorSecondary * 1.65, tealField * 0.85);
  col = mix(col, u_colorHighlight * 1.55, smoothstep(0.48, 0.98, crestHeight) * 0.58);

  // Depth attenuation: foreground & mid-waves stay vivid, far-back hills fade smoothly into black
  float depthFade = smoothstep(-6.6, -3.5, camPos.z);
  float sheetAlpha = sheet < 0.5 ? 1.0 : 0.72;

  // Fine stardust twinkle
  float twinkle = 0.72 + 0.28 * sin(u_time * (1.2 + rnd4 * 2.4) + a_id * 0.53);
  v_sparkle = smoothstep(0.76, 1.0, rnd.z) * twinkle;

  float perspScale = clamp(invZ * 3.35, 0.45, 1.80);

  if (u_pass < 0.5) {
    // Pass 0: Rich cobalt/sapphire ambient bloom bleeding softly into black void
    gl_PointSize = (52.0 + rnd.x * 68.0) * perspScale * u_dpr;
    v_alpha = 0.072 * u_glow * edgeMask * depthFade * sheetAlpha;
    v_color = mix(u_colorPrimary * 1.2, col, 0.65);
  } else {
    // Pass 1: Dense, luminous glittering sand particles
    float sizeVar = mix(0.85, 1.70, pow(rnd.x, 2.2));
    gl_PointSize = u_pointSize * sizeVar * perspScale * u_dpr;
    v_alpha = (0.42 + 0.55 * pow(rnd4, 1.2)) * edgeMask * depthFade * sheetAlpha * mix(1.0, 0.55, isDust);
    v_color = col + u_colorHighlight * (0.65 * v_sparkle);
  }
}
`;

export const FRAG_SRC = `
precision highp float;

uniform float u_pass;

varying vec3 v_color;
varying float v_alpha;
varying float v_sparkle;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float r2 = dot(uv, uv);
  if (r2 > 0.25) discard;

  float shape;
  if (u_pass < 0.5) {
    shape = exp(-r2 * 13.0);
  } else {
    float r = sqrt(r2);
    shape = smoothstep(0.5, 0.08, r);
  }

  gl_FragColor = vec4(v_color, clamp(v_alpha * shape, 0.0, 1.0));
}
`;

function hexToRgb(hex) {
  const clean = String(hex || '#000000').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${info}`);
  }
  return shader;
}

export const defaultParams = {
  particleCount: 130000,
  glowCount: 4200,
  speed: 1.0,
  amplitude: 1.0,
  fold: 1.05,
  pointSize: 2.0,
  glow: 1.15,
  scatter: 1.0,
  mouseStrength: 1.0,
  tealMix: 0.95,
  colorPrimary: '#2058ff',
  colorSecondary: '#3cc4ba',
  colorHighlight: '#e4f3ff',
  background: '#000000',
};

export const presets = [
  {
    id: 'sapphire-flow',
    label: 'SAPPHIRE',
    params: { ...defaultParams },
  },
  {
    id: 'abyssal-cyan',
    label: 'ABYSSAL',
    params: {
      ...defaultParams,
      colorPrimary: '#0c38d8',
      colorSecondary: '#22d3ee',
      colorHighlight: '#e0faff',
      tealMix: 1.15,
      amplitude: 1.15,
      fold: 1.15,
    },
  },
  {
    id: 'solar-tape',
    label: 'SOLAR',
    params: {
      ...defaultParams,
      colorPrimary: '#ff4d1a',
      colorSecondary: '#f59e0b',
      colorHighlight: '#fff1d6',
      tealMix: 0.85,
      glow: 1.2,
    },
  },
  {
    id: 'phosphor-crt',
    label: 'PHOSPHOR',
    params: {
      ...defaultParams,
      colorPrimary: '#10b981',
      colorSecondary: '#38bdf8',
      colorHighlight: '#d1fae5',
      tealMix: 0.75,
      fold: 0.95,
    },
  },
  {
    id: 'nebula-violet',
    label: 'NEBULA',
    params: {
      ...defaultParams,
      colorPrimary: '#5b3eff',
      colorSecondary: '#c048ff',
      colorHighlight: '#f3e8ff',
      tealMix: 0.95,
      amplitude: 1.1,
    },
  },
];

export const controlSchema = [
  {
    group: 'MOTION & FORCE',
    items: [
      { key: 'speed', label: 'DRIFT SPEED', unit: '×', min: 0.0, max: 3.0, step: 0.05 },
      { key: 'amplitude', label: 'WAVE HEIGHT', unit: 'M', min: 0.3, max: 2.0, step: 0.05 },
      { key: 'fold', label: 'SILK FOLD', unit: 'RAD', min: 0.2, max: 2.0, step: 0.05 },
      { key: 'mouseStrength', label: 'MOUSE FORCE', unit: 'G', min: 0.0, max: 2.5, step: 0.05 },
    ],
  },
  {
    group: 'PARTICLE FIELD',
    items: [
      { key: 'particleCount', label: 'DENSITY', unit: 'PTS', min: 25000, max: 160000, step: 5000 },
      { key: 'pointSize', label: 'GRAIN SIZE', unit: 'PX', min: 0.9, max: 3.2, step: 0.05 },
      { key: 'glow', label: 'BLOOM GAIN', unit: 'DB', min: 0.0, max: 2.4, step: 0.05 },
      { key: 'scatter', label: 'DUST MIST', unit: '×', min: 0.0, max: 2.5, step: 0.05 },
      { key: 'tealMix', label: 'SECONDARY MIX', unit: '%', min: 0.0, max: 1.5, step: 0.05 },
    ],
  },
  {
    group: 'CHROMATICS',
    colors: [
      { key: 'colorPrimary', label: 'PRIMARY' },
      { key: 'colorSecondary', label: 'SECONDARY' },
      { key: 'colorHighlight', label: 'RIDGE PEAK' },
      { key: 'background', label: 'VOID BG' },
    ],
  },
];

export function mount(canvas, initialParams = {}) {
  const opts = { ...defaultParams, ...initialParams };
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });

  if (!gl) {
    throw new Error('WebGL is not supported in this browser.');
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(program)}`);
  }

  const loc = {
    aId: gl.getAttribLocation(program, 'a_id'),
    uTime: gl.getUniformLocation(program, 'u_time'),
    uCount: gl.getUniformLocation(program, 'u_count'),
    uRes: gl.getUniformLocation(program, 'u_res'),
    uMouse: gl.getUniformLocation(program, 'u_mouse'),
    uDpr: gl.getUniformLocation(program, 'u_dpr'),
    uPass: gl.getUniformLocation(program, 'u_pass'),
    uAmplitude: gl.getUniformLocation(program, 'u_amplitude'),
    uFold: gl.getUniformLocation(program, 'u_fold'),
    uPointSize: gl.getUniformLocation(program, 'u_pointSize'),
    uGlow: gl.getUniformLocation(program, 'u_glow'),
    uMouseStrength: gl.getUniformLocation(program, 'u_mouseStrength'),
    uScatter: gl.getUniformLocation(program, 'u_scatter'),
    uTealMix: gl.getUniformLocation(program, 'u_tealMix'),
    uColorPrimary: gl.getUniformLocation(program, 'u_colorPrimary'),
    uColorSecondary: gl.getUniformLocation(program, 'u_colorSecondary'),
    uColorHighlight: gl.getUniformLocation(program, 'u_colorHighlight'),
  };

  const buffer = gl.createBuffer();
  let maxAllocated = 0;

  function ensureBuffer(count) {
    if (count <= maxAllocated) return;
    const ids = new Float32Array(count);
    for (let i = 0; i < count; i++) ids[i] = i;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, ids, gl.STATIC_DRAW);
    maxAllocated = count;
  }

  ensureBuffer(Math.max(opts.particleCount, opts.glowCount));

  const targetMouse = { x: 0, y: 0 };
  const smoothMouse = { x: 0, y: 0 };

  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    targetMouse.x = Math.max(-1.25, Math.min(1.25, nx));
    targetMouse.y = Math.max(-1.25, Math.min(1.25, ny));
  }

  function onPointerLeave() {
    targetMouse.x = 0;
    targetMouse.y = 0;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });

  let dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

  let rafId = 0;
  let elapsed = 2.4; // Start in an expressive billowing wave state immediately
  let lastTs = performance.now();
  let paused = false;
  let fpsFrames = 0;
  let fpsLast = performance.now();
  let currentFps = 60;

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min((now - lastTs) * 0.001, 0.05);
    lastTs = now;
    if (!paused) elapsed += dt * opts.speed;

    fpsFrames++;
    if (now - fpsLast >= 500) {
      currentFps = Math.round((fpsFrames * 1000) / (now - fpsLast));
      fpsFrames = 0;
      fpsLast = now;
    }

    const ease = 1 - Math.exp(-dt * 4.2);
    smoothMouse.x += (targetMouse.x - smoothMouse.x) * ease;
    smoothMouse.y += (targetMouse.y - smoothMouse.y) * ease;

    const bg = hexToRgb(opts.background);
    const c1 = hexToRgb(opts.colorPrimary);
    const c2 = hexToRgb(opts.colorSecondary);
    const c3 = hexToRgb(opts.colorHighlight);

    gl.clearColor(bg[0], bg[1], bg[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(loc.aId);
    gl.vertexAttribPointer(loc.aId, 1, gl.FLOAT, false, 0, 0);

    gl.uniform1f(loc.uTime, elapsed);
    gl.uniform2f(loc.uRes, canvas.width, canvas.height);
    gl.uniform2f(loc.uMouse, smoothMouse.x, smoothMouse.y);
    gl.uniform1f(loc.uDpr, dpr);
    gl.uniform1f(loc.uAmplitude, opts.amplitude);
    gl.uniform1f(loc.uFold, opts.fold);
    gl.uniform1f(loc.uPointSize, opts.pointSize);
    gl.uniform1f(loc.uGlow, opts.glow);
    gl.uniform1f(loc.uMouseStrength, opts.mouseStrength);
    gl.uniform1f(loc.uScatter, opts.scatter);
    gl.uniform1f(loc.uTealMix, opts.tealMix);
    gl.uniform3f(loc.uColorPrimary, c1[0], c1[1], c1[2]);
    gl.uniform3f(loc.uColorSecondary, c2[0], c2[1], c2[2]);
    gl.uniform3f(loc.uColorHighlight, c3[0], c3[1], c3[2]);

    // Pass 0: Ambient bloom haze
    if (opts.glow > 0.01) {
      gl.uniform1f(loc.uPass, 0.0);
      gl.uniform1f(loc.uCount, opts.glowCount);
      gl.drawArrays(gl.POINTS, 0, opts.glowCount);
    }

    // Pass 1: Crisp glittering silk particles
    gl.uniform1f(loc.uPass, 1.0);
    gl.uniform1f(loc.uCount, opts.particleCount);
    gl.drawArrays(gl.POINTS, 0, opts.particleCount);
  }

  rafId = requestAnimationFrame(frame);

  return {
    update(next) {
      Object.assign(opts, next);
      ensureBuffer(Math.max(opts.particleCount, opts.glowCount));
    },
    setPaused(v) {
      paused = Boolean(v);
    },
    getStats() {
      return { fps: currentFps, mouse: { ...smoothMouse } };
    },
    destroy() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}

export function generateModuleCode(params) {
  const p = { ...defaultParams, ...params };
  return `/**
 * Celestia Particles — Glowing Blue Particle Flow
 * Generated with custom parameters. Zero dependencies, pure WebGL.
 * License: Apache-2.0 (https://github.com/sinaida-space/celestia-particles)
 */

const VERT_SRC = \`${VERT_SRC.trim()}\`;

const FRAG_SRC = \`${FRAG_SRC.trim()}\`;

const DEFAULTS = ${JSON.stringify(p, null, 2)};

function hexToRgb(hex) {
  const s = String(hex || '#000000').replace('#', '');
  const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s.padEnd(6, '0');
  const n = parseInt(f.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

export function createParticleFlow(canvas, overrides = {}) {
  const opts = { ...DEFAULTS, ...overrides };
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL not supported');

  const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);

  const u = (name) => gl.getUniformLocation(prog, name);
  const aId = gl.getAttribLocation(prog, 'a_id');
  const count = Math.max(opts.particleCount, opts.glowCount);
  const ids = new Float32Array(count);
  for (let i = 0; i < count; i++) ids[i] = i;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, ids, gl.STATIC_DRAW);

  const target = { x: 0, y: 0 };
  const mouse = { x: 0, y: 0 };
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    target.x = Math.max(-1.25, Math.min(1.25, ((e.clientX - r.left) / r.width) * 2 - 1));
    target.y = Math.max(-1.25, Math.min(1.25, -(((e.clientY - r.top) / r.height) * 2 - 1)));
  };
  const onLeave = () => { target.x = 0; target.y = 0; };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerleave', onLeave, { passive: true });

  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

  const bg = hexToRgb(opts.background);
  const c1 = hexToRgb(opts.colorPrimary);
  const c2 = hexToRgb(opts.colorSecondary);
  const c3 = hexToRgb(opts.colorHighlight);

  let raf = 0, elapsed = 2.4, last = performance.now();
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) * 0.001, 0.05);
    last = now;
    elapsed += dt * opts.speed;
    const ease = 1 - Math.exp(-dt * 4.2);
    mouse.x += (target.x - mouse.x) * ease;
    mouse.y += (target.y - mouse.y) * ease;

    gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aId);
    gl.vertexAttribPointer(aId, 1, gl.FLOAT, false, 0, 0);

    gl.uniform1f(u('u_time'), elapsed);
    gl.uniform2f(u('u_res'), canvas.width, canvas.height);
    gl.uniform2f(u('u_mouse'), mouse.x, mouse.y);
    gl.uniform1f(u('u_dpr'), dpr);
    gl.uniform1f(u('u_amplitude'), opts.amplitude);
    gl.uniform1f(u('u_fold'), opts.fold);
    gl.uniform1f(u('u_pointSize'), opts.pointSize);
    gl.uniform1f(u('u_glow'), opts.glow);
    gl.uniform1f(u('u_mouseStrength'), opts.mouseStrength);
    gl.uniform1f(u('u_scatter'), opts.scatter);
    gl.uniform1f(u('u_tealMix'), opts.tealMix);
    gl.uniform3f(u('u_colorPrimary'), c1[0], c1[1], c1[2]);
    gl.uniform3f(u('u_colorSecondary'), c2[0], c2[1], c2[2]);
    gl.uniform3f(u('u_colorHighlight'), c3[0], c3[1], c3[2]);

    if (opts.glow > 0.01) {
      gl.uniform1f(u('u_pass'), 0.0);
      gl.uniform1f(u('u_count'), opts.glowCount);
      gl.drawArrays(gl.POINTS, 0, opts.glowCount);
    }
    gl.uniform1f(u('u_pass'), 1.0);
    gl.uniform1f(u('u_count'), opts.particleCount);
    gl.drawArrays(gl.POINTS, 0, opts.particleCount);
  };
  raf = requestAnimationFrame(loop);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
`;
}

export function generateHtmlBundle(params) {
  const moduleCode = generateModuleCode(params).replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Celestia — Glowing Blue Particle Flow</title>
  <style>
    html, body { margin: 0; width: 100%; height: 100%; background: ${params.background || '#000000'}; overflow: hidden; }
    canvas { display: block; width: 100vw; height: 100vh; }
  </style>
</head>
<body>
  <canvas id="celestia-bg"></canvas>
  <script type="module">
${moduleCode}

createParticleFlow(document.getElementById('celestia-bg'));
  </script>
</body>
</html>
`;
}

export const shaderMeta = {
  id: 'glowing-blue-flow',
  code: 'DECK-01',
  name: 'GLOWING BLUE FLOW',
  subtitle: 'Billowing 3D silk particle field with caustic folds & pointer parallax',
  filename: 'glowing-blue-flow.js',
  defaultParams,
  presets,
  controlSchema,
  mount,
  generateModuleCode,
  generateHtmlBundle,
};
