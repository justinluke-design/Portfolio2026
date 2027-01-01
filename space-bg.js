// space-bg.js: the home page's space background on every other page (project, archive and playground pages).
// Same nebula, drifting particles, glow and soft bending edges as the home hero, without the 3D model.
// No click-and-drag and no hero texts: the camera only drifts slightly toward the cursor.
// Settings come from style.css: the --star-..., --camera-... and --focus-... values (shared with the home page)
// and --space-bg-parallax (how far the camera drifts with the mouse). To remove it from a page, delete its
// <script type="module" src="space-bg.js"> line.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const css = getComputedStyle(document.documentElement);
const cssNum = (name, fallback) => {
  const v = parseFloat(css.getPropertyValue(name));
  return Number.isNaN(v) ? fallback : v;
};
const cssStr = (name, fallback) => css.getPropertyValue(name).trim() || fallback;   // colours: --space-bg-... in style.css
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const S = {
  starOpacity: cssNum('--star-opacity', 1),
  starSizeMin: cssNum('--star-size-min', 1.3),
  starSizeMax: cssNum('--star-size-max', 2.0),
  starBlurMin: cssNum('--star-blur-min', 0.1),
  starBlurMax: cssNum('--star-blur-max', 1.5),
  starBlurStrength: cssNum('--star-blur-strength', 0.25),
  starCount: cssNum('--star-count', 1500),
  starDrift: cssNum('--star-drift-speed', 0.4),
  cameraDistance: cssNum('--camera-distance', 8),
  cameraDistanceMobile: cssNum('--camera-distance-mobile', 11),
  cameraElevation: cssNum('--camera-elevation', 55),
  cameraAzimuth: cssNum('--camera-azimuth', 0),
  parallax: cssNum('--space-bg-parallax', 0.35),
};

// the canvas sits fixed behind the whole page
const canvas = document.createElement('canvas');
canvas.className = 'space-bg';
canvas.setAttribute('aria-hidden', 'true');
document.body.prepend(canvas);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(25, 1, 1, 90);
const elev = THREE.MathUtils.degToRad(S.cameraElevation), azim = THREE.MathUtils.degToRad(S.cameraAzimuth);
const camDir = new THREE.Vector3(Math.sin(azim) * Math.cos(elev), Math.sin(elev), Math.cos(azim) * Math.cos(elev));
const target = new THREE.Vector3();

// ---------- nebula (same as the home page) ----------
const SPACE = {
  baseCenter: cssStr('--space-bg-center', '#060407'), baseEdge: cssStr('--space-bg-edge', '#070707'), baseRadius: 0.75, starSize: 2, starColor: cssStr('--space-bg-star-color', '#E0FFF0'), radius: 10,
  clouds: [
    { x: 0.25, y: 0.35, r: 0.45, color: cssStr('--space-bg-cloud-1', 'rgba(15, 29, 24, 0.55)') },
    { x: 0.75, y: 0.65, r: 0.40, color: cssStr('--space-bg-cloud-2', 'rgba(12, 27, 25, 0.28)') },
    { x: 0.55, y: 0.20, r: 0.30, color: cssStr('--space-bg-cloud-3', 'rgba(10, 26, 23, 0.14)') },
  ],
};
function makeNebula() {
  const c = document.createElement('canvas');
  c.width = 1600; c.height = 900;
  const g = c.getContext('2d');
  const base = g.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, c.width * SPACE.baseRadius);
  base.addColorStop(0, SPACE.baseCenter);
  base.addColorStop(1, SPACE.baseEdge);
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'lighter';
  SPACE.clouds.forEach(({ x, y, r, color }) => {
    const cx = x * c.width, cy = y * c.height;
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r * c.width);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
scene.background = makeNebula();

// ---------- drifting particles (same as the home page) ----------
const N = S.starCount;
const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), blur = new Float32Array(N);
const vel = new Float32Array(N * 3), rad = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2;
  const r = SPACE.radius * (0.8 + Math.random() * 0.4), s = Math.sqrt(1 - u * u);
  const x = r * s * Math.cos(a), y = r * u, z = r * s * Math.sin(a), k = i * 3;
  pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
  const b = 0.3 + Math.random() * 0.7;
  col[k] = col[k + 1] = col[k + 2] = b;
  size[i] = S.starSizeMin + Math.random() * (S.starSizeMax - S.starSizeMin);
  blur[i] = S.starBlurMin + Math.random() * (S.starBlurMax - S.starBlurMin);
  rad[i] = Math.hypot(x, y, z);
  let vx = Math.random() - 0.5, vy = Math.random() - 0.5, vz = Math.random() - 0.5;   // slides along the sphere
  const dot = (vx * x + vy * y + vz * z) / (rad[i] * rad[i]);
  vx -= dot * x; vy -= dot * y; vz -= dot * z;
  const vl = Math.hypot(vx, vy, vz) || 1, sp = S.starDrift * (0.4 + Math.random() * 0.6);
  vel[k] = vx / vl * sp; vel[k + 1] = vy / vl * sp; vel[k + 2] = vz / vl * sp;
}
// drift on the graphics card: each star's direction (unit vector) and rate (speed / radius), uploaded once
const driftDir = new Float32Array(N * 3), driftRate = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const k = i * 3, sp = Math.hypot(vel[k], vel[k + 1], vel[k + 2]) || 1;
  driftDir[k] = vel[k] / sp; driftDir[k + 1] = vel[k + 1] / sp; driftDir[k + 2] = vel[k + 2] / sp;
  driftRate[i] = sp / (rad[i] || 1);
}
const starTime = { value: 0 };   // seconds of drift so far (stays 0 with reduced motion, so the stars stay still)
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
geo.setAttribute('aStarSize', new THREE.BufferAttribute(size, 1));
geo.setAttribute('aStarBlur', new THREE.BufferAttribute(blur, 1));
geo.setAttribute('aDriftDir', new THREE.BufferAttribute(driftDir, 3));
geo.setAttribute('aDriftRate', new THREE.BufferAttribute(driftRate, 1));
const mat = new THREE.PointsMaterial({
  color: SPACE.starColor, size: SPACE.starSize, sizeAttenuation: false, vertexColors: true,
  transparent: true, opacity: S.starOpacity, depthWrite: false,
});
mat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', 'attribute vec3 aDriftDir;\nattribute float aDriftRate;\nuniform float uStarTime;\nattribute float aStarSize;\nattribute float aStarBlur;\nvarying float vStarBlur;\nvoid main() {')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
  // drift, worked out on the graphics card: the star slides along its sphere toward aDriftDir and eases to a stop,
  // exactly the path the old per-frame CPU loop produced (angle from the target = 2*atan(e^(-rate*t)))
  float driftAngle = 2.0 * atan(exp(-aDriftRate * uStarTime));
  transformed = position * sin(driftAngle) + aDriftDir * length(position) * cos(driftAngle);`)
    .replace('gl_PointSize = size;', 'gl_PointSize = aStarSize;\n  vStarBlur = aStarBlur;');
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', 'uniform float uStarBlurStrength;\nvarying float vStarBlur;\nvoid main() {')
    .replace('#include <color_fragment>', `#include <color_fragment>
  float starDistance = length(gl_PointCoord - vec2(0.5));
  diffuseColor.a *= 1.0 - smoothstep(0.5 - vStarBlur * uStarBlurStrength, 0.5, starDistance);`);
  shader.uniforms.uStarBlurStrength = { value: S.starBlurStrength };
  shader.uniforms.uStarTime = starTime;
};
const stars = new THREE.Points(geo, mat);
scene.add(stars);

// ---------- glow + soft bending edges (same passes as the home page) ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.01, 0.75);
composer.addPass(bloom);
const focus = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    aspect: { value: 1 },
    maxBlur: { value: cssNum('--focus-max-blur', 0.01) },
    inner: { value: cssNum('--focus-inner', 0.3) },
    outer: { value: cssNum('--focus-outer', 0.75) },
    lens: { value: cssNum('--focus-lens', 0.35) },
    scrollV: { value: 0 },
    scrollGain: { value: cssNum('--focus-scroll-gain', 0.4) },
    scrollStretch: { value: cssNum('--focus-scroll-stretch', 0.35) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float aspect, maxBlur, inner, outer, lens, scrollV, scrollGain, scrollStretch;
    varying vec2 vUv;
    void main() {
      vec2 c = vUv - 0.5;
      vec2 p = c * vec2(aspect, 1.0);
      float r2 = dot(p, p);
      float bend = lens + abs(scrollV) * scrollGain;
      vec2 uv = 0.5 + c * (1.0 - bend * r2);
      uv.y -= scrollV * c.y * abs(c.y) * scrollStretch;
      float d = length(p) / (0.5 * length(vec2(aspect, 1.0)));
      float k = smoothstep(inner, outer, d);
      vec2 off = vec2(1.0 / aspect, 1.0) * maxBlur * k * (1.0 + abs(scrollV));
      vec4 sum = texture2D(tDiffuse, uv);
      float w = 1.0;
      for (int i = 0; i < 12; i++) {   // edge-blur samples (was 24): fewer = lighter
        float a = float(i) * 2.39996;
        float r = sqrt((float(i) + 0.5) / 12.0);
        sum += texture2D(tDiffuse, uv + vec2(cos(a), sin(a)) * r * off);
        w += 1.0;
      }
      gl_FragColor = sum / w;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
composer.addPass(focus);

let dist = S.cameraDistance;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  focus.uniforms.aspect.value = w / h;
  dist = camera.aspect < 1 ? S.cameraDistanceMobile : S.cameraDistance;
}
addEventListener('resize', resize);
resize();

// ---------- slight mouse movement (no dragging) ----------
const look = { tx: 0, ty: 0, x: 0, y: 0 };
if (!matchMedia('(pointer: coarse)').matches && !reducedMotion) {
  addEventListener('pointermove', (e) => {
    look.tx = (e.clientX / innerWidth) * 2 - 1;
    look.ty = -((e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { look.tx = 0; look.ty = 0; });
}

const clock = new THREE.Clock();
const right = new THREE.Vector3(), up = new THREE.Vector3();
let t = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  t += dt;
  camera.position.copy(camDir).multiplyScalar(dist);
  camera.lookAt(target);
  look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 3));
  look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 3));
  right.set(1, 0, 0).applyQuaternion(camera.quaternion);
  up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  camera.position.addScaledVector(right, look.x * S.parallax).addScaledVector(up, look.y * S.parallax);
  camera.lookAt(target);

  focus.uniforms.scrollV.value = window.scrollWarp ? window.scrollWarp.v : 0;   // was set by warp.js (removed), so this stays 0: no scroll stretch

  if (!reducedMotion) {
    stars.rotation.y = t * 0.01;
    starTime.value += dt;   // star drift: the graphics card moves them (see the star material)
  }
  composer.render();
});
