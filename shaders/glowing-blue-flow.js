/**
 * Celestia Particles — Deck 01: Glowing Blue Particle Flow
 * Procedural billowing 3D silk & rheoscopic liquid-powder particle field
 * with viscous vortex wakes & pointer stirring (pure WebGL, zero dependencies).
 * Apache-2.0 License
 */

const TRAIL_LEN = 16;

export const VERT_SRC = `
precision highp float;

attribute float a_id;

uniform float u_time;
uniform float u_count;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform float u_dpr;
uniform float u_pass; // 0.0 = soft ambient bloom, 1.0 = crisp suspended powder

uniform float u_amplitude;
uniform float u_fold;
uniform float u_pointSize;
uniform float u_glow;
uniform float u_mouseStrength;
uniform float u_scatter;
uniform float u_tealMix;

// Liquid-powder physics uniforms
uniform float u_viscosity;
uniform float u_vortex;
uniform float u_fluidRadius;
uniform float u_turbulence;

// Ring buffer of active fluid wake impulses: xy = world pos, zw = velocity
uniform vec4 u_trail[${TRAIL_LEN}];
uniform float u_trailAge[${TRAIL_LEN}];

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
  // Two billowing overlapping silk-liquid sheets (primary 72%, background veil 28%)
  float sheet = step(0.72, fract(a_id * 0.38196601125));

  // Stratified uniform 2D grid + per-cell jitter => fine suspended powder with zero banding
  float cols = floor(sqrt(u_count * 1.45));
  float rows = max(ceil(u_count / max(cols, 1.0)), 1.0);
  float colIdx = mod(a_id, cols);
  float rowIdx = floor(a_id / cols);

  vec3 rnd = hash31(a_id * 1.19 + u_pass * 47.3);
  float rnd4 = hash11(a_id * 3.17 + 11.4);

  float u = ((colIdx + rnd.x) / max(cols, 1.0)) * 2.0 - 1.0;
  float v = ((rowIdx + rnd.y) / max(rows, 1.0)) * 2.0 - 1.0;

  float edgeX = 1.0 - smoothstep(0.86, 1.0, abs(u));
  float edgeZ = 1.0 - smoothstep(0.78, 1.0, abs(v));
  float edgeMask = edgeX * edgeZ;

  float t = u_time * 0.14;
  float sheetPhase = sheet * 4.35;

  float bx = u * 3.15;
  float bz = v * 2.45;

  // Multi-scale domain-warped billowing silk & liquid currents
  vec3 p0 = vec3(bx * 0.56 - t * 0.42 + sheetPhase, bz * 0.58 + t * 0.18, t * 0.24 + sheet * 1.7);
  float n1 = fbm(p0);
  float n2 = fbm(vec3(
    bx * 1.12 + n1 * 1.05 * u_fold + t * 0.20,
    bz * 1.08 - n1 * 0.85 * u_fold,
    t * 0.28 + 5.1 + sheetPhase
  ));
  float n3 = noise3(vec3(bx * 2.4 - t * 0.35, bz * 2.4 + t * 0.22, t * 0.45 + sheetPhase)) * 2.0 - 1.0;

  // Ambient underwater micro-turbulence (suspended mica powder drift)
  vec3 turb = vec3(
    noise3(vec3(bx * 1.8 + t * 0.5, bz * 1.8, t * 0.4)) - 0.5,
    noise3(vec3(bx * 1.8, bz * 1.8 - t * 0.45, t * 0.4 + 4.1)) - 0.5,
    noise3(vec3(bx * 1.8 - t * 0.35, bz * 1.8 + t * 0.35, t * 0.4 + 8.3)) - 0.5
  ) * 0.32 * u_turbulence;

  float diagRise = bx * 0.22 + smoothstep(-0.1, 2.2, bx) * 0.48 - 0.18;
  float macroWave = sin(bx * 0.95 - bz * 0.72 - t * 0.65 + sheet * 2.2) * 0.38
                  + cos(bx * 0.58 + bz * 1.35 + t * 0.45 + sheet * 1.5) * 0.30;

  float foldAmt = 0.68 * u_fold;
  vec3 pos;
  pos.x = bx + n2 * foldAmt + sin(bz * 1.55 + n1 * 2.4 + t * 0.35) * 0.28 * u_fold + turb.x;
  pos.z = bz + n1 * foldAmt * 1.25 - sheet * 0.55 + turb.z;
  pos.y = diagRise
        + (macroWave + n1 * 0.92 + n2 * 0.36 + n3 * 0.08) * u_amplitude
        + sheet * 0.22
        + turb.y;

  // Subtle suspended powder mist drifting off the main silk folds
  float isDust = step(0.90, rnd.z) * u_pass;
  pos += (hash31(a_id * 6.71) - 0.5) * mix(0.016, 0.26 * u_scatter, isDust);

  // =========================================================================
  // Rheoscopic Fluid-Powder Wake Simulation (16 trailing vortex impulses)
  // =========================================================================
  vec3 fluidDisp = vec3(0.0);
  float stirEnergy = 0.0;
  float baseRadius = max(0.28, u_fluidRadius);
  // Individual grains have slightly varied buoyancy/drag so powder separates organically!
  float grainMobility = 0.72 + 0.58 * rnd4;

  for (int i = 0; i < ${TRAIL_LEN}; i++) {
    float age = u_trailAge[i]; // 1.0 = fresh, 0.0 = settled
    if (age > 0.005) {
      vec4 node = u_trail[i];
      vec2 delta = pos.xy - node.xy;
      // Wake expands softly as it diffuses through the liquid
      float r = baseRadius * (1.0 + (1.0 - age) * (0.65 + (1.0 - u_viscosity) * 0.6));
      float d2 = dot(delta, delta);
      float influence = exp(-d2 / (r * r)) * age;

      vec2 vel = node.zw;
      float speed = length(vel);

      // 1. Viscous advection: drag powder along the cursor stream
      vec2 advect = vel * (1.55 * influence);

      // 2. Vortex curl: swirling eddies spinning off the cursor wake
      // Handedness flips gently with cross product so both sides of wake curl like a real fluid!
      float side = sign(delta.x * vel.y - delta.y * vel.x + 0.0001);
      vec2 tangent = vec2(-delta.y, delta.x) * side;
      vec2 swirl = tangent * (speed * 2.2 * u_vortex * influence);

      // 3. Soft radial parting + Z-buoyancy billow (powder lifts and clouds in 3D)
      vec2 radial = normalize(delta + vec2(0.0001)) * (speed * 0.45 * influence);
      float liftZ = (speed * 1.15 + 0.14) * influence * (0.6 + 0.8 * (rnd.z - 0.3));

      fluidDisp.xy += (advect + swirl + radial) * u_mouseStrength * grainMobility;
      fluidDisp.z  += liftZ * u_mouseStrength * grainMobility;
      stirEnergy   += influence * (speed * 2.4 + 0.25);
    }
  }

  // Extra fine turbulent clouding where the fluid is actively stirred
  fluidDisp += (hash31(a_id * 9.31) - 0.5) * min(stirEnergy, 1.2) * 0.16 * u_scatter;
  pos += fluidDisp;

  // Smooth 3D camera parallax following pointer gently
  vec2 m = u_mouse * u_mouseStrength;
  pos.xz = rot(m.x * 0.24) * pos.xz;
  pos.yz = rot(-0.26 - m.y * 0.18) * pos.yz;
  pos.xy += vec2(-m.x * 0.14, -m.y * 0.10);

  // Perspective projection
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec3 camPos = pos - vec3(0.0, 0.04, 3.55);
  float fov = 1.85;
  float invZ = 1.0 / max(-camPos.z, 0.25);

  vec2 clip = vec2(camPos.x / aspect, camPos.y) * fov * invZ;
  gl_Position = vec4(clip, clamp((-camPos.z - 0.5) / 10.0, -1.0, 1.0), 1.0);

  // Chromatics: electric cobalt/sapphire + localized aquamarine + stardust flare on stirred wakes
  float tealField = smoothstep(0.24, 0.66, noise3(vec3(pos.x * 0.68 - t * 0.15, pos.z * 0.68 + 1.9, 2.7 + sheet * 0.4)));
  float rightBlueBoost = smoothstep(0.20, 1.85, pos.x);
  tealField *= (1.0 - rightBlueBoost * 0.72) * u_tealMix;

  float stirGlow = clamp(stirEnergy * 0.55, 0.0, 1.0);
  float crestHeight = smoothstep(-0.55, 0.85, pos.y + n1 * 0.42);
  vec3 deepBase = u_colorPrimary * 0.72;
  vec3 col = mix(deepBase, u_colorPrimary * 1.65, clamp(0.35 + crestHeight * 0.85, 0.0, 1.0));
  col = mix(col, u_colorSecondary * 1.65, clamp(tealField * 0.85 + stirGlow * 0.28, 0.0, 1.0));
  col = mix(col, u_colorHighlight * 1.60, clamp(smoothstep(0.48, 0.98, crestHeight) * 0.58 + stirGlow * 0.48, 0.0, 1.0));

  float depthFade = smoothstep(-6.6, -3.5, camPos.z);
  float sheetAlpha = sheet < 0.5 ? 1.0 : 0.72;

  float twinkle = 0.72 + 0.28 * sin(u_time * (1.2 + rnd4 * 2.4) + a_id * 0.53);
  v_sparkle = clamp(smoothstep(0.76, 1.0, rnd.z) * twinkle + stirGlow * 0.65, 0.0, 1.0);

  float perspScale = clamp(invZ * 3.35, 0.45, 1.80);

  if (u_pass < 0.5) {
    gl_PointSize = (52.0 + rnd.x * 68.0) * perspScale * u_dpr;
    v_alpha = (0.072 + stirGlow * 0.04) * u_glow * edgeMask * depthFade * sheetAlpha;
    v_color = mix(u_colorPrimary * 1.2, col, 0.65);
  } else {
    float sizeVar = mix(0.85, 1.70, pow(rnd.x, 2.2));
    gl_PointSize = u_pointSize * sizeVar * perspScale * u_dpr;
    v_alpha = (0.42 + 0.55 * pow(rnd4, 1.2) + stirGlow * 0.22) * edgeMask * depthFade * sheetAlpha * mix(1.0, 0.55, isDust);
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
  speed: 0.85,
  amplitude: 1.0,
  fold: 1.05,
  pointSize: 2.0,
  glow: 1.15,
  scatter: 1.1,
  mouseStrength: 1.35,
  viscosity: 0.68,
  vortex: 1.15,
  fluidRadius: 0.72,
  turbulence: 0.75,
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
    id: 'silk-honey',
    label: 'VISCOUS',
    params: {
      ...defaultParams,
      viscosity: 0.90,
      vortex: 1.65,
      fluidRadius: 0.95,
      speed: 0.55,
      turbulence: 0.45,
      mouseStrength: 1.6,
    },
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
    group: 'FLUID PHYSICS',
    items: [
      { key: 'mouseStrength', label: 'STIR FORCE', unit: 'G', min: 0.0, max: 2.5, step: 0.05 },
      { key: 'viscosity', label: 'VISCOSITY', unit: 'CP', min: 0.15, max: 0.96, step: 0.02 },
      { key: 'vortex', label: 'VORTEX CURL', unit: 'RAD', min: 0.0, max: 2.4, step: 0.05 },
      { key: 'fluidRadius', label: 'WAKE RADIUS', unit: 'M', min: 0.30, max: 1.45, step: 0.05 },
      { key: 'turbulence', label: 'CURRENTS', unit: 'HZ', min: 0.0, max: 2.0, step: 0.05 },
    ],
  },
  {
    group: 'WAVE & SILK',
    items: [
      { key: 'speed', label: 'DRIFT SPEED', unit: '×', min: 0.0, max: 2.5, step: 0.05 },
      { key: 'amplitude', label: 'WAVE HEIGHT', unit: 'M', min: 0.3, max: 2.0, step: 0.05 },
      { key: 'fold', label: 'SILK FOLD', unit: 'RAD', min: 0.2, max: 2.0, step: 0.05 },
    ],
  },
  {
    group: 'POWDER FIELD',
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

export function mount(canvas, initialParams = {}, callbacks = {}) {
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
    uViscosity: gl.getUniformLocation(program, 'u_viscosity'),
    uVortex: gl.getUniformLocation(program, 'u_vortex'),
    uFluidRadius: gl.getUniformLocation(program, 'u_fluidRadius'),
    uTurbulence: gl.getUniformLocation(program, 'u_turbulence'),
    uTrail: gl.getUniformLocation(program, 'u_trail'),
    uTrailAge: gl.getUniformLocation(program, 'u_trailAge'),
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

  // Fluid wake ring buffer
  const trailData = new Float32Array(TRAIL_LEN * 4);
  const trailAge = new Float32Array(TRAIL_LEN);
  let trailHead = 0;

  const targetMouse = { x: 0, y: 0 };
  const smoothMouse = { x: 0, y: 0 };
  let prevWorldX = 0;
  let prevWorldY = 0;
  let hasPrevPointer = false;

  function pointerToWorld(nx, ny) {
    const aspect = canvas.width / Math.max(canvas.height, 1);
    return {
      x: nx * aspect * 1.92,
      y: ny * 1.92,
    };
  }

  function injectWake(wx, wy, vx, vy, normX, normY) {
    const idx = trailHead * 4;
    trailData[idx] = wx;
    trailData[idx + 1] = wy;
    trailData[idx + 2] = Math.max(-1.6, Math.min(1.6, vx));
    trailData[idx + 3] = Math.max(-1.6, Math.min(1.6, vy));
    trailAge[trailHead] = 1.0;
    trailHead = (trailHead + 1) % TRAIL_LEN;

    if (callbacks.onFluidStir) {
      const spd = Math.hypot(vx, vy);
      callbacks.onFluidStir(normX, normY, spd);
    }
  }

  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    targetMouse.x = Math.max(-1.25, Math.min(1.25, nx));
    targetMouse.y = Math.max(-1.25, Math.min(1.25, ny));

    if (!inside) {
      hasPrevPointer = false;
      return;
    }

    const w = pointerToWorld(nx, ny);
    if (hasPrevPointer) {
      const vx = (w.x - prevWorldX) * 2.2;
      const vy = (w.y - prevWorldY) * 2.2;
      if (Math.hypot(vx, vy) > 0.015) {
        injectWake(w.x, w.y, vx, vy, nx, ny);
      }
    }
    prevWorldX = w.x;
    prevWorldY = w.y;
    hasPrevPointer = true;
  }

  function onPointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const w = pointerToWorld(nx, ny);
    // Gentle liquid ripple bloom on click/tap
    injectWake(w.x, w.y, 0.35, 0.35, nx, ny);
    injectWake(w.x, w.y, -0.35, -0.25, nx, ny);
  }

  function onPointerLeave() {
    targetMouse.x = 0;
    targetMouse.y = 0;
    hasPrevPointer = false;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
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
  let elapsed = 2.4;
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

    // Update viscous fluid wakes (advect + damp + settle smoothly)
    const decayRate = 0.22 + (1.0 - opts.viscosity) * 1.45; // higher viscosity = wakes linger longer
    const velDrag = Math.exp(-dt * (0.9 + opts.viscosity * 1.8));
    for (let i = 0; i < TRAIL_LEN; i++) {
      if (trailAge[i] > 0.001) {
        const idx = i * 4;
        // Gently drift wake center along its own momentum
        trailData[idx] += trailData[idx + 2] * dt * 0.28;
        trailData[idx + 1] += trailData[idx + 3] * dt * 0.28;
        trailData[idx + 2] *= velDrag;
        trailData[idx + 3] *= velDrag;
        trailAge[i] = Math.max(0, trailAge[i] - dt * decayRate);
      }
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
    gl.uniform1f(loc.uViscosity, opts.viscosity);
    gl.uniform1f(loc.uVortex, opts.vortex);
    gl.uniform1f(loc.uFluidRadius, opts.fluidRadius);
    gl.uniform1f(loc.uTurbulence, opts.turbulence);
    gl.uniform4fv(loc.uTrail, trailData);
    gl.uniform1fv(loc.uTrailAge, trailAge);
    gl.uniform3f(loc.uColorPrimary, c1[0], c1[1], c1[2]);
    gl.uniform3f(loc.uColorSecondary, c2[0], c2[1], c2[2]);
    gl.uniform3f(loc.uColorHighlight, c3[0], c3[1], c3[2]);

    if (opts.glow > 0.01) {
      gl.uniform1f(loc.uPass, 0.0);
      gl.uniform1f(loc.uCount, opts.glowCount);
      gl.drawArrays(gl.POINTS, 0, opts.glowCount);
    }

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
      window.removeEventListener('pointerdown', onPointerDown);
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
 * Celestia Particles — Glowing Blue Particle Flow (Liquid-Powder Physics)
 * Generated with custom parameters. Zero dependencies, pure WebGL.
 * License: Apache-2.0 (https://github.com/sinaida-space/celestia-particles)
 */

const TRAIL_LEN = ${TRAIL_LEN};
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

  const trailData = new Float32Array(TRAIL_LEN * 4);
  const trailAge = new Float32Array(TRAIL_LEN);
  let head = 0, prevX = 0, prevY = 0, hasPrev = false;
  const target = { x: 0, y: 0 }, mouse = { x: 0, y: 0 };

  const toWorld = (nx, ny) => ({ x: nx * (canvas.width / Math.max(canvas.height, 1)) * 1.92, y: ny * 1.92 });
  const pushWake = (wx, wy, vx, vy) => {
    const i = head * 4;
    trailData[i] = wx; trailData[i + 1] = wy;
    trailData[i + 2] = Math.max(-1.6, Math.min(1.6, vx));
    trailData[i + 3] = Math.max(-1.6, Math.min(1.6, vy));
    trailAge[head] = 1.0;
    head = (head + 1) % TRAIL_LEN;
  };

  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
    target.x = Math.max(-1.25, Math.min(1.25, nx));
    target.y = Math.max(-1.25, Math.min(1.25, ny));
    const w = toWorld(nx, ny);
    if (hasPrev) {
      const vx = (w.x - prevX) * 2.2, vy = (w.y - prevY) * 2.2;
      if (Math.hypot(vx, vy) > 0.015) pushWake(w.x, w.y, vx, vy);
    }
    prevX = w.x; prevY = w.y; hasPrev = true;
  };
  const onLeave = () => { target.x = 0; target.y = 0; hasPrev = false; };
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

    const decay = 0.22 + (1.0 - opts.viscosity) * 1.45;
    const drag = Math.exp(-dt * (0.9 + opts.viscosity * 1.8));
    for (let i = 0; i < TRAIL_LEN; i++) {
      if (trailAge[i] > 0.001) {
        const k = i * 4;
        trailData[k] += trailData[k + 2] * dt * 0.28;
        trailData[k + 1] += trailData[k + 3] * dt * 0.28;
        trailData[k + 2] *= drag;
        trailData[k + 3] *= drag;
        trailAge[i] = Math.max(0, trailAge[i] - dt * decay);
      }
    }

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
    gl.uniform1f(u('u_viscosity'), opts.viscosity);
    gl.uniform1f(u('u_vortex'), opts.vortex);
    gl.uniform1f(u('u_fluidRadius'), opts.fluidRadius);
    gl.uniform1f(u('u_turbulence'), opts.turbulence);
    gl.uniform4fv(u('u_trail'), trailData);
    gl.uniform1fv(u('u_trailAge'), trailAge);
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
  subtitle: 'Rheoscopic liquid-powder silk field with viscous vortex wakes & stardust audio',
  filename: 'glowing-blue-flow.js',
  defaultParams,
  presets,
  controlSchema,
  mount,
  generateModuleCode,
  generateHtmlBundle,
};
