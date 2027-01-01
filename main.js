import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import opentype from 'opentype';

const canvas = document.getElementById('hero-canvas');
const hero = canvas.parentElement;

// ---------- 1. Read settings from CSS ----------
// Each helper takes a fallback, so a missing CSS variable can never
// break the scene (a missing number used to turn into NaN).
const css = getComputedStyle(document.documentElement);
const cssVar = (name) => css.getPropertyValue(name).trim();
const cssColor = (name, fallback) => new THREE.Color(cssVar(name) || fallback);
const cssNum = (name, fallback) => {
  const v = parseFloat(cssVar(name));
  return Number.isNaN(v) ? fallback : v;
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const settings = {
  // shape
  color: cssColor("--shape-color", "#5ce7c9"),
  roughness: cssNum("--shape-roughness", 0.35),
  metalness: cssNum("--shape-metalness", 0.1),
  warpStrength: cssNum("--warp-strength", 0.6),
  warpRadius: cssNum("--warp-radius", 1.1),
  spinSpeed: reducedMotion ? 0 : cssNum("--spin-speed", 0.2),

  warpRipple: cssNum("--warp-ripple", 9),
  warpSpeed:  cssNum("--warp-speed", 4),
  warpPulse:  cssNum("--warp-pulse", 0.4),
  warpEase:   cssNum("--warp-ease", 6),
  warpFollow: cssNum("--warp-follow", 12),
  shapeX:     cssNum("--shape-x", 0),
  shapeY:     cssNum("--shape-y", 0),
  shapeZ:     cssNum("--shape-z", 0),
  shapeRotX:  cssNum("--shape-rot-x", 43),
  shapeRotY:  cssNum("--shape-rot-y", 0),
  shapeRotZ:  cssNum("--shape-rot-z", 0),
  shapeScale: cssNum("--shape-scale", 1),


  shapeStyle: cssVar("--shape-style") || "glass",
  shapeOpacity: cssNum("--shape-opacity", 0.35),
  glassRoughness: cssNum("--glass-roughness", 0.05),
  glassReflection: cssNum("--glass-reflection", 1.6),
  glassIridescence: cssNum("--glass-iridescence", 1),
  // lights
  keyColor: cssColor("--light-key", "#adb8b2"),
  rimColor: cssColor("--shape-rim", "#F43B8B"),
  glowColor: cssColor("--light-glow", "#6cb78fe0"),
  skyColor: cssColor("--light-sky", "#949494"),
  groundColor: cssColor("--light-ground", "#050505"),
  // shadow
  shadowColor: cssColor("--shadow-color", "#130f0e"),
  shadowOpacity: cssNum("--shadow-opacity", 0.05),
  // stars
  starOpacity: cssNum("--star-opacity", 1),
  starSizeMin: cssNum("--star-size-min", 1.3),
  starSizeMax: cssNum("--star-size-max", 3.6),
  starBlurMin: cssNum("--star-blur-min", 0.1),
  starBlurMax: cssNum("--star-blur-max", 0.9),
  starBlurStrength: cssNum("--star-blur-strength", 0.15),
  starCount: cssNum("--star-count", 7500),
  starDriftSpeed: cssNum("--star-drift-speed", 0.4),
  // camera
  cameraDistance: cssNum("--camera-distance", 8),
  cameraDistanceMobile: cssNum("--camera-distance-mobile", 11),
  // title
  cameraElevation: cssNum("--camera-elevation", 55),
    cameraAzimuth:   cssNum('--camera-azimuth', 0),
  textWidth: cssNum("--text-width", 7),
  textFit: cssNum("--text-fit", 0.9),
  textY: cssNum("--text-y", 0),
  textFront: cssNum('--text-front', 3),   // how far in front of the torus the name sits
  textTilt: cssNum("--text-tilt", -90),
  textColor: cssVar("--hero__title"),
  titleMetalness: cssNum('--title-metalness', 0.8),
  titleRoughness: cssNum('--title-roughness', 0.3),
  titleIridescence: cssNum('--title-iridescence', 0.8),
  titleDepth: cssNum('--title-depth', 0.35),
  titleBevel: cssNum('--title-bevel', 0.04),
  textMuted: cssVar("--hero__subtitle-color"),
  fontFamily: cssVar("--font") || "sans-serif",
};

// ---------- 2. Renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(25, 0, 1, 90); // field of view, aspect ratio (width div height), near, far, 
const elevation = THREE.MathUtils.degToRad(settings.cameraElevation);
const azimuth   = THREE.MathUtils.degToRad(settings.cameraAzimuth);
camera.position.set(
  Math.sin(azimuth) * Math.cos(elevation),
  Math.sin(elevation),
  Math.cos(azimuth) * Math.cos(elevation)
);

// ---------- 3. Orbit controls ----------
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;       // smooth, weighty drag
controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.3;
controls.enableZoom = false;         // otherwise scrolling over the hero zooms instead of scrolling the page
controls.enablePan = true;
controls.minPolarAngle = 0;              // can look straight down...
controls.maxPolarAngle = Math.PI;        // ...and straight up from underneath
controls.minDistance = 3;                // closest you can zoom in
controls.maxDistance = Math.max(settings.cameraDistance, settings.cameraDistanceMobile) * 1.5;       // furthest you can zoom out

// OrbitControls sets touch-action: none inline, which blocks page scrolling on phones.
// Clearing it lets the CSS rule (touch-action: pan-y) apply instead.
canvas.style.touchAction = '';

// zoom stuff
canvas.addEventListener('wheel', (e) => {
  if (!e.ctrlKey && !e.metaKey) return;          // plain scroll still scrolls the page
  e.preventDefault();                            // stops the browser zooming the whole page
  camera.position.multiplyScalar(1 + e.deltaY * 0.002);   // OrbitControls applies min/max distance
}, { passive: false });

// ---------- Mouse parallax: the camera drifts slightly toward the cursor ----------
const PARALLAX = { amount: 0.35, ease: 3 };   // amount = distance in world units, ease = how snappy
const look = { tx: 0, ty: 0, x: 0, y: 0 };

// ---------- Scroll camera: as the cover scrolls up the camera circles the shape and backs away ----------
// Camera path while you scroll: edit the --cam-scroll-... values in style.css (:root), not here
const SCROLL_CAM = {
  turn: cssNum('--cam-scroll-turn', 180) * Math.PI / 180,    // degrees the camera circles round the shape by the end of the path
  rise: cssNum('--cam-scroll-rise', 0) * Math.PI / 180,      // degrees it climbs over the shape (negative = drops below)
  zoomOut: cssNum('--cam-scroll-zoom', 1),                   // extra distance by the end (1 = ends 2x further away, 0 = no zoom out)
  start: cssNum('--cam-scroll-start', 0),                    // where on the page the path starts (0 = top, 0.5 = halfway)
  end: cssNum('--cam-scroll-end', 1),                        // where it finishes (1 = the bottom of the page)
  ease: cssNum('--cam-scroll-ease', 3),                      // how smoothly it follows your scroll (higher = snappier)
};
const MICRO_FADE = {                                          // the small hero texts fade out as you scroll past
  start: cssNum('--micro-fade-start', 0),                    // how far you've scrolled when they start fading, in screen heights
  end: cssNum('--micro-fade-end', 0.5),                      // when they're fully gone
};
// Sideways framing per section: the object slides left / right on screen as you reach each section
// (--cam-pan-... in style.css). Positive = the object sits left of centre (the camera moves right).
const CAM_PAN = {
  stops: [
    ['#about', cssNum('--cam-pan-about', 0.22)],
    ['#disciplines', cssNum('--cam-pan-disciplines', -0.22)],
    ['#work', cssNum('--cam-pan-work', 0)],
  ],
  ease: cssNum('--cam-pan-ease', 3),          // how smoothly it slides (higher = snappier)
  mobile: cssNum('--cam-pan-mobile', 0),      // strength on phones (0 = stays centred, 1 = same as desktop)
};
let camPan = 0;
const heroMicro = document.querySelector('.hero__micro');
const _camOff = new THREE.Vector3();
const _sph = new THREE.Spherical();
let scrollCam = 0;                       // eased scroll progress along the path: 0 at the start, 1 at the end
const _base = new THREE.Vector3();       // camera position before the scroll effect, restored after each frame
const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _off = new THREE.Vector3();
if (!matchMedia('(pointer: coarse)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  window.addEventListener('pointermove', (e) => {
    look.tx = (e.clientX / innerWidth) * 2 - 1;
    look.ty = -((e.clientY / innerHeight) * 2 - 1);
  });
  document.addEventListener('pointerleave', () => { look.tx = 0; look.ty = 0; });
}

// ---------- 4. The shape ----------
// Swap the geometry for another native shape if you like:
//   new THREE.TorusKnotGeometry(0.8, 0.3, 300, 64)
//  new THREE.TorusGeometry(1, 0.4, 128, 256)
//   new THREE.IcosahedronGeometry(1.3, 64)
// Keep the segment counts high: the warp moves vertices, so more = smoother.
const geometry = new THREE.TorusKnotGeometry(1, 0.5, 300, 64); // size, thickness, segments around, segments along

// Warp uniforms, shared by the visible material AND the shadow material
const uniforms = {
  uHit:      { value: new THREE.Vector3() },   // hover point (mesh space)
  uStrength: { value: 1 },                     // 0 = flat, 1 = fully warped (eased)
  uRadius:   { value: settings.warpRadius },
  uAmount:   { value: settings.warpStrength },
  uTime:     { value: 0 },
  uRipple:   { value: settings.warpRipple },
  uSpeed:    { value: settings.warpSpeed },
  uPulse:    { value: settings.warpPulse },
};

const warpUniformsGLSL = /* glsl */`
  uniform vec3 uHit;
  uniform float uStrength;
  uniform float uRadius;
  uniform float uAmount;
  uniform float uTime;
  uniform float uRipple;
  uniform float uSpeed;
  uniform float uPulse;
`;

const warpGLSL = /* glsl */`
  #include <begin_vertex>
  float warpD = distance(position, uHit);
  float warpFalloff = 1.0 - smoothstep(0.0, uRadius, warpD);
    float warpRipple = sin(warpD * uRipple - uTime * uSpeed) * 0.5 + 0.5;
  transformed += normal * warpFalloff * uStrength * uAmount * ((1.0 - uPulse) + uPulse * warpRipple);
`;

function addWarp(shader) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = warpUniformsGLSL +
    shader.vertexShader.replace('#include <begin_vertex>', warpGLSL);
}

const isGlass = settings.shapeStyle === 'glass';

const material = isGlass
  ? new THREE.MeshPhysicalMaterial({
      color: settings.color,                       // glass tint
      metalness: 0,
      roughness: settings.glassRoughness,          // 0 = crystal clear
      ior: 1.5,
      clearcoat: 1,                                // extra glossy outer layer
      clearcoatRoughness: 0.05,
      iridescence: settings.glassIridescence,      // the blue-to-pink colour shift
      iridescenceIOR: 1.3,
      // attenuationColor: settings.color,            // light picks up this tint as it travels through
      attenuationDistance: 1, 
      thickness: 0.1,
			specularIntensity: 1,
      iridescenceThicknessRange: [150, 500],
      envMapIntensity: settings.glassReflection,   // strength of the highlights
      transparent: true,
      transmission: 1,
      opacity: settings.shapeOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  : new THREE.MeshStandardMaterial({
      color: settings.color,
      roughness: settings.roughness,
      metalness: settings.metalness,
      transparent: settings.shapeStyle !== 'solid',
      opacity: settings.shapeStyle === 'solid' ? 1 : settings.shapeOpacity,
      depthWrite: settings.shapeStyle === 'solid',
    });
material.onBeforeCompile = addWarp;

// Shadows are drawn with a separate depth material, so it needs the warp too,
// otherwise the shadow would stay a perfect torus while the shape bulges.
const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
depthMaterial.onBeforeCompile = addWarp;

const mesh = new THREE.Mesh(geometry, material);
mesh.customDepthMaterial = depthMaterial;
mesh.castShadow = settings.shapeStyle !== 'solid';   
mesh.receiveShadow = true;
const d2r = THREE.MathUtils.degToRad;
mesh.rotation.set(d2r(settings.shapeRotX), d2r(settings.shapeRotY), d2r(settings.shapeRotZ));
mesh.position.set(settings.shapeX, settings.shapeY, settings.shapeZ);
mesh.scale.setScalar(settings.shapeScale);
const ORBIT_AROUND_SHAPE = false;   // false: moving the shape moves it on screen. true: the camera re-centres on it
if (ORBIT_AROUND_SHAPE) controls.target.copy(mesh.position);
scene.add(mesh);

// ---------- Point cloud shapes ----------
const SHOW_TORUS = false;                  // true = show the torus as a point cloud
const MODEL_URL  = 'PointCloud2.glb';    // your own 3D file ('' = none)

// ---- Point cloud look ----
// Every value below is read from style.css (the "point cloud" block near --shape-scale),
// so you normally edit it THERE, not here. The number after each name is the fallback
// used if the CSS variable is missing. Refresh the page after changing anything.
const CLOUD = {
  count:      cssNum('--cloud-count', 6000),       // number of dots. Fewer = sparser, more graphic
  size:       cssNum('--cloud-size', 0.06),        // dot size
  scatter:    cssNum('--cloud-scatter', 0),        // 0 = dots sit exactly on the surface; higher = fuzzier
  color:      cssVar('--cloud-color') || '#E0FFF0',
  glow:       cssNum('--cloud-glow', 1.8),         // brightness multiplier. Above 1 makes the bloom pick the dots up
  opacity:    cssNum('--cloud-opacity', 1),
  core:       cssNum('--cloud-core', 0.25),        // dot softness: 0.05 = fuzzy glow, 0.9 = crisp dot
  // additive = glows where dots overlap, normal = flat colour
  blending:   cssVar('--cloud-blend') === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending,
  lines:      cssNum('--line-on', 1) > 0,          // 1 = draw the wireframe, 0 = dots only
  lineColor:  cssVar('--line-color') || '#6CB78F',
  lineGlow:   cssNum('--line-glow', 0.9),
  lineOpacity: cssNum('--line-opacity', 0.35),
  neighbours: cssNum('--line-neighbours', 3),      // how many neighbouring dots each dot links to
  reach:      cssNum('--line-reach', 2.2),         // longest link, as a multiple of the average dot spacing
  modelSize:  cssNum('--model-size', 3),           // your object is scaled so its longest side is this big
};

// Dimming as the camera pulls back along its scroll path: edit the --cloud-dim-... values in style.css
const CLOUD_DIM = {
  max: cssNum('--cloud-dim-max', 0.4),       // how much darker at most (0.4 = 40% darker, 1 = fades out completely)
  start: cssNum('--cloud-dim-start', 0),     // how far along the camera path it starts dimming (0 = start, 1 = end)
  end: cssNum('--cloud-dim-end', 1),         // where it reaches full dimming
};
const cloudMats = [];                         // every dot / line material, with its normal opacity
let cloudDimShown = -1, cloudMatsShown = 0;

material.visible = false;     // the glass torus is never drawn (it's only used for the hover test)
mesh.castShadow = false;

// soft round glow sprite for each dot
function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0,    'rgba(255, 255, 255, 0.57)');
  grad.addColorStop(CLOUD.core, 'rgba(255,255,255,0.55)');   // --cloud-core in style.css
  grad.addColorStop(1,    'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const glowTex = makeGlowTexture();

// geometry in -> group of glowing dots (+ connecting lines) out
function buildCloud(src) {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(src)).build();
  const area = sampler.distribution[sampler.distribution.length - 1];
  const spacing = Math.sqrt(area / CLOUD.count);          // average gap between points

  const pos = new Float32Array(CLOUD.count * 3);
  const nor = new Float32Array(CLOUD.count * 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < CLOUD.count; i++) {
    sampler.sample(p, n);
    const j = (Math.random() - 0.5) * CLOUD.scatter;
    pos.set([p.x + n.x * j, p.y + n.y * j, p.z + n.z * j], i * 3);
    nor.set([n.x, n.y, n.z], i * 3);
  }

  const group = new THREE.Group();

  // dots
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal',   new THREE.BufferAttribute(nor, 3));
  const mat = new THREE.PointsMaterial({
    map: glowTex,
    color: new THREE.Color(CLOUD.color).multiplyScalar(CLOUD.glow),
    size: CLOUD.size,
    sizeAttenuation: true,
    transparent: true,
    opacity: CLOUD.opacity,
    blending: CLOUD.blending,                // --cloud-blend in style.css
    depthWrite: false,
  });
  mat.onBeforeCompile = addWarp;                          // same hover warp as the torus had
  group.add(new THREE.Points(geo, mat));

  // wireframe: link every point to its nearest neighbours
  if (CLOUD.lines) {
    const reach = spacing * CLOUD.reach;
    const cell = reach;
    const grid = new Map();
    const cellOf = (i) => [
      Math.floor(pos[i * 3] / cell), Math.floor(pos[i * 3 + 1] / cell), Math.floor(pos[i * 3 + 2] / cell),
    ];
    for (let i = 0; i < CLOUD.count; i++) {
      const k = cellOf(i).join(',');
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
    const seg = [];
    const done = new Set();
    for (let i = 0; i < CLOUD.count; i++) {
      const [cx, cy, cz] = cellOf(i);
      const near = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const list = grid.get([cx + dx, cy + dy, cz + dz].join(','));
        if (!list) continue;
        for (const j of list) {
          if (j === i) continue;
          const ddx = pos[i*3] - pos[j*3], ddy = pos[i*3+1] - pos[j*3+1], ddz = pos[i*3+2] - pos[j*3+2];
          const d2 = ddx*ddx + ddy*ddy + ddz*ddz;
          if (d2 < reach * reach) near.push([d2, j]);
        }
      }
      near.sort((a, b) => a[0] - b[0]);
      for (let k = 0; k < Math.min(CLOUD.neighbours, near.length); k++) {
        const j = near[k][1];
        const id = i < j ? i * CLOUD.count + j : j * CLOUD.count + i;
        if (done.has(id)) continue;
        done.add(id);
        seg.push(i, j);
      }
    }
    const lp = new Float32Array(seg.length * 3);
    const ln = new Float32Array(seg.length * 3);
    seg.forEach((idx, s) => {
      lp.set(pos.subarray(idx * 3, idx * 3 + 3), s * 3);
      ln.set(nor.subarray(idx * 3, idx * 3 + 3), s * 3);
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    lg.setAttribute('normal',   new THREE.BufferAttribute(ln, 3));
    const lm = new THREE.LineBasicMaterial({
      color: new THREE.Color(CLOUD.lineColor).multiplyScalar(CLOUD.lineGlow),
      transparent: true,
      opacity: CLOUD.lineOpacity,
      blending: CLOUD.blending,
      depthWrite: false,
    });
    lm.onBeforeCompile = addWarp;                         // lines warp with the dots
    group.add(new THREE.LineSegments(lg, lm));
  }
  group.traverse((o) => { if (o.material) cloudMats.push([o.material, o.material.opacity]); });   // for the scroll dimming
  return group;
}

// what the mouse hover test is allowed to hit
const hoverTargets = [];

if (SHOW_TORUS) {
  mesh.add(buildCloud(geometry));
  hoverTargets.push(mesh);
}

if (MODEL_URL) {
  new GLTFLoader().load('PointCloud2.glb', (gltf) => {
    gltf.scene.updateMatrixWorld(true);
    const parts = [];
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld).toNonIndexed();
      if (!g.attributes.normal) g.computeVertexNormals();
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      }
      parts.push(g);
    });
    const merged = mergeGeometries(parts);
    // centre it and scale it to CLOUD.modelSize
    merged.computeBoundingBox();
    const size = new THREE.Vector3(), centre = new THREE.Vector3();
    merged.boundingBox.getSize(size);
    merged.boundingBox.getCenter(centre);
    merged.translate(-centre.x, -centre.y, -centre.z);
    const s = CLOUD.modelSize / Math.max(size.x, size.y, size.z);
    merged.scale(s, s, s);

    mesh.add(buildCloud(merged));
    const proxy = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    mesh.add(proxy);                                      // invisible copy, only for the hover test
    hoverTargets.push(proxy);
  }, undefined, (err) => console.warn('Could not load the 3D model', err));
}


// ---------- 5. Lights ----------
// Soft fill from above/below
scene.add(new THREE.HemisphereLight(settings.skyColor, settings.groundColor, 0.3));

// Key light: the only one that casts the shadow
const key = new THREE.DirectionalLight(settings.keyColor, 2.2);
key.position.set(3, -34, 15);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 20;
key.shadow.camera.left = -4;
key.shadow.camera.right = 4;
key.shadow.camera.top = -4;
key.shadow.camera.bottom = 4;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key);

// Rim light from behind, uses --shape-rim
const rim = new THREE.DirectionalLight(settings.rimColor, 2.5);
rim.position.set(0, 0, 90);
scene.add(rim);

// Moving light: follows the cursor, drifts around the shape when idle
const glow = new THREE.PointLight(settings.glowColor, 60, 0.1, 3); // colour, intensity, distance, decay
glow.position.set(0, 0, 0);
scene.add(glow);


// (the invisible shadow-catching floor plane was removed: it could cut across the model from some angles)


// ---------- Space background ----------
const SPACE = {
  baseCenter: cssVar('--space-bg-center') || '#060407',   // colour in the middle of the screen (--space-bg-center in style.css, shared with the other pages)
  baseEdge:   cssVar('--space-bg-edge') || '#070707',     // colour at the corners (--space-bg-edge)
  baseRadius: 0.75,           // 0.5 = reaches the edge midpoints, 0.75 = reaches the corners            
  starCount: settings.starCount,          // how many stars to draw
  starSize: 2,                // star size in pixels
  starColor: cssVar('--space-bg-star-color') || '#E0FFF0',   // --space-bg-star-color
  radius: 10,        // how far away the stars sit (must stay under the camera's far plane, 90)
  drift: settings.starDriftSpeed,       // how fast stars wander (units per second); 0 = still, 0.4 = noticeable
  // nebula clouds: x and y are fractions of the screen, r is a fraction of the screen width
  clouds: [
    { x: 0.25, y: 0.35, r: 0.45, color: cssVar('--space-bg-cloud-1') || 'rgba(15, 29, 24, 0.55)' },    
    { x: 0.75, y: 0.65, r: 0.40, color: cssVar('--space-bg-cloud-2') || 'rgba(12, 27, 25, 0.28)' },   
    { x: 0.55, y: 0.20, r: 0.30, color: cssVar('--space-bg-cloud-3') || 'rgba(10, 26, 23, 0.14)' },   
  ],
};

// nebula: soft glowing clouds drawn on a canvas, used as the scene background
function makeNebula() {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 900;
  const g = c.getContext('2d');
    const baseGrad = g.createRadialGradient(
    c.width / 2, c.height / 2, 0,
    c.width / 2, c.height / 2, c.width * SPACE.baseRadius
  );
  baseGrad.addColorStop(0, SPACE.baseCenter);
  baseGrad.addColorStop(1, SPACE.baseEdge);
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'lighter';          // glows add together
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

// stars: points scattered on a big sphere around the camera
const starPos = new Float32Array(SPACE.starCount * 3);
const starCol = new Float32Array(SPACE.starCount * 3);
const starSizes = new Float32Array(SPACE.starCount);
const starBlur = new Float32Array(SPACE.starCount);
for (let i = 0; i < SPACE.starCount; i++) {
  const u = Math.random() * 2 - 1;
  const a = Math.random() * Math.PI * 2;
  const r = SPACE.radius * (0.8 + Math.random() * 0.4);
  const s = Math.sqrt(1 - u * u);
  starPos.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3);
  const b = 0.3 + Math.random() * 0.7;            // each star gets its own brightness
  starCol.set([b, b, b], i * 3);
  starSizes[i] = settings.starSizeMin + Math.random() * (settings.starSizeMax - settings.starSizeMin);
  starBlur[i] = settings.starBlurMin + Math.random() * (settings.starBlurMax - settings.starBlurMin);
}


// each star gets its own random drift direction
const starVel = new Float32Array(SPACE.starCount * 3);
const starRadius = new Float32Array(SPACE.starCount);
for (let i = 0; i < SPACE.starCount; i++) {
  const k = i * 3;
  const x = starPos[k], y = starPos[k + 1], z = starPos[k + 2];
  const len = Math.hypot(x, y, z);
  starRadius[i] = len;
  // random direction, with the outward part removed so it slides along the sphere
  let vx = Math.random() - 0.5, vy = Math.random() - 0.5, vz = Math.random() - 0.5;
  const dot = (vx * x + vy * y + vz * z) / (len * len);
  vx -= dot * x; vy -= dot * y; vz -= dot * z;
  const vlen = Math.hypot(vx, vy, vz) || 1;
  const speed = SPACE.drift * (0.4 + Math.random() * 0.6);
  starVel[k] = (vx / vlen) * speed;
  starVel[k + 1] = (vy / vlen) * speed;
  starVel[k + 2] = (vz / vlen) * speed;
}

// drift on the graphics card: each star's direction (unit vector) and rate (speed / radius), uploaded once
const driftDir = new Float32Array(SPACE.starCount * 3), driftRate = new Float32Array(SPACE.starCount);
for (let i = 0; i < SPACE.starCount; i++) {
  const k = i * 3, sp = Math.hypot(starVel[k], starVel[k + 1], starVel[k + 2]) || 1;
  driftDir[k] = starVel[k] / sp; driftDir[k + 1] = starVel[k + 1] / sp; driftDir[k + 2] = starVel[k + 2] / sp;
  driftRate[i] = sp / (starRadius[i] || 1);
}
const starTime = { value: 0 };   // seconds of drift so far (stays 0 with reduced motion, so the stars stay still)
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
starGeo.setAttribute('aStarSize', new THREE.BufferAttribute(starSizes, 1));
starGeo.setAttribute('aStarBlur', new THREE.BufferAttribute(starBlur, 1));
starGeo.setAttribute('aDriftDir', new THREE.BufferAttribute(driftDir, 3));
starGeo.setAttribute('aDriftRate', new THREE.BufferAttribute(driftRate, 1));
const starMaterial = new THREE.PointsMaterial({
  color: SPACE.starColor,
  size: SPACE.starSize,
  sizeAttenuation: false,                         // constant size in pixels
  vertexColors: true,
  transparent: true,
  opacity: settings.starOpacity,
  depthWrite: false,
});
starMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', `attribute vec3 aDriftDir;
attribute float aDriftRate;
uniform float uStarTime;
attribute float aStarSize;
attribute float aStarBlur;
varying float vStarBlur;
void main() {`)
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
  shader.uniforms.uStarBlurStrength = { value: settings.starBlurStrength };
  shader.uniforms.uStarTime = starTime;
};
const stars = new THREE.Points(starGeo, starMaterial);
scene.add(stars);



// ---------- Name and title, lying in the scene ----------
const titleEl = document.querySelector('.hero__title');
const subtitleEl = document.querySelector('.hero__subtitle');
const cssText = (el) => {                     // the text as CSS would show it
  const t = el.textContent.trim();
  const tt = getComputedStyle(el).textTransform;
  return tt === 'uppercase' ? t.toUpperCase() : tt === 'lowercase' ? t.toLowerCase() : t;
};

let useMeshTitle = false;   // becomes true once the 3D letters are built
const SHOW_NAME = false;   // true = name shown, false = hidden
const TEX_W = 2048;
const TEX_H = 1024;

function makeTextTexture() {
  const titleText = cssText(titleEl);
  const subtitleText = cssText(subtitleEl);
  const titleFont = getComputedStyle(titleEl).fontFamily;
  const subtitleFont = getComputedStyle(subtitleEl).fontFamily;
  const c = document.createElement('canvas');
  c.width = TEX_W;
  c.height = TEX_H;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

    // shrink the title until it fits the width
  let size = 440;
  ctx.font = `700 ${size}px ${titleFont}`;                 // was: the subtitle's font and size
  const measured = ctx.measureText(titleText).width;
  if (measured > TEX_W * 0.92) size *= (TEX_W * 0.92) / measured;

ctx.font = `700 ${size}px ${titleFont}`;
ctx.fillStyle = settings.textColor;
ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
ctx.shadowBlur = 5;
ctx.shadowOffsetX = 0;
ctx.shadowOffsetY = 0;
if (SHOW_NAME && !useMeshTitle) ctx.fillText(titleText, TEX_W / 2, TEX_H * 0.42);

ctx.font = `400 ${size * 0.2}px ${subtitleFont}`;
ctx.fillStyle = settings.textMuted;
ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
ctx.shadowBlur = 10;
ctx.shadowOffsetY = 0;
if (SHOW_NAME) ctx.fillText(subtitleText, TEX_W / 2, TEX_H * 0.42 + size * 0.62);

ctx.shadowColor = 'transparent';
ctx.shadowBlur = 0;
ctx.shadowOffsetX = 0;
ctx.shadowOffsetY = 0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();   // keeps it sharp at a low angle
  return tex;
}

const textMaterial = new THREE.MeshBasicMaterial({
  map: makeTextTexture(),
  transparent: true,       // was true
  depthWrite: false,          // pixels below 50% alpha are discarded, so only the letters are drawn
  side: THREE.DoubleSide,
  toneMapped: true,
});

const textMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(settings.textWidth, settings.textWidth * TEX_H / TEX_W),
  textMaterial
);
textMesh.rotation.x = THREE.MathUtils.degToRad(settings.textTilt);
textMesh.rotation.y = Math.atan2(camera.position.x, camera.position.z);   // always turns to face you
textMesh.renderOrder = -1;    // drawn before the glass, so it shows through the torus
scene.add(textMesh);
textMesh.position.copy(camera.position).multiplyScalar(settings.textFront);   // slide the name toward the camera

// ---------- 3D title: real extruded letters ----------
const TITLE_FONT_URL = 'fonts/Microgramma.otf';

const titleMaterial = new THREE.MeshPhysicalMaterial({
  color: settings.textColor || '#6CB78F',
  metalness: settings.titleMetalness,        // 1 = fully metal
  roughness: settings.titleRoughness,        // lower = sharper reflections
  iridescence: settings.titleIridescence,    // holographic colour shift, 0 = off
  iridescenceIOR: 1.6,
  iridescenceThicknessRange: [200, 800],
  clearcoat: 0.6,
  clearcoatRoughness: 0.2,
  envMapIntensity: 3,                        // raise if it looks too dark
  emissive: new THREE.Color(settings.textColor || '#6CB78F'),
  emissiveIntensity: 0.12,                   // keeps the mint colour in the shadows
});

function buildTitleGeometry(font, text) {
  const path = font.getPath(text, 0, 0, 100);          // work in font units (size 100)
  const shapePath = new THREE.ShapePath();
  path.commands.forEach((c) => {                        // flip y: fonts count down, three.js counts up
    if (c.type === 'M') shapePath.moveTo(c.x, -c.y);
    else if (c.type === 'L') shapePath.lineTo(c.x, -c.y);
    else if (c.type === 'Q') shapePath.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
    else if (c.type === 'C') shapePath.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
  });
  const depth = settings.titleDepth * 100;
  const bevel = settings.titleBevel * 100;
  const geometry = new THREE.ExtrudeGeometry(shapePath.toShapes(), {
    depth,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
  });
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  geometry.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -depth / 2);
  const scale = (settings.textWidth * 0.92) / (box.max.x - box.min.x);   // same width as the old flat title
  geometry.scale(scale, scale, scale);
  return geometry;
}

opentype.load(TITLE_FONT_URL, (err, font) => {
  if (!SHOW_NAME) return;
  if (err || !font) { console.warn('3D title font failed to load, keeping flat title', err); return; }
  const titleMesh = new THREE.Mesh(buildTitleGeometry(font, cssText(titleEl)), titleMaterial);
  titleMesh.position.y = (0.5 - 0.42) * settings.textWidth * TEX_H / TEX_W;   // same height as the old title
  titleMesh.castShadow = true;
  titleMesh.receiveShadow = true;
  textMesh.add(titleMesh);               // child of the plane, so it tilts, turns and scales with it
  useMeshTitle = true;                   // stop drawing the flat title into the texture
  textMaterial.map.dispose();
  textMaterial.map = makeTextTexture();
  textMaterial.needsUpdate = true;
});



// redraw once the page font has loaded, in case it wasn't ready yet
document.fonts.ready.then(() => {
  textMaterial.map.dispose();
  textMaterial.map = makeTextTexture();
  textMaterial.needsUpdate = true;
});


// ---------- 6. Hover detection ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const targetHit = new THREE.Vector3();
const glowTarget = new THREE.Vector3();
let pointerInside = false;

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  pointerInside = true;
});
canvas.addEventListener('pointerleave', () => { pointerInside = false; });

// BLOOM
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(hero.clientWidth, hero.clientHeight),
  0.35, // strength
  0.01, // radius
  0.75  // brightness threshold
);
composer.addPass(bloomPass);

// Edge-focus blur: sharp in the centre, softer toward the edges
const focusBlurPass = new ShaderPass({
  // HOW TO EDIT: change the --focus-... values in style.css (:root). maxBlur / inner / outer control the edge blur,
  // lens = the permanent edge bend, scrollGain = how much scrolling adds to the bend.
  uniforms: {
    tDiffuse: { value: null },
    aspect:   { value: 1 },
    maxBlur:  { value: cssNum('--focus-max-blur', 0.01) },  // blur at the very corners, as a fraction of screen height
    inner:    { value: cssNum('--focus-inner', 0.3) },   // 0 = centre, 1 = corner. Everything inside this stays sharp
    outer:    { value: cssNum('--focus-outer', 0.75) },    // distance at which the blur reaches full strength
    lens:       { value: cssNum('--focus-lens', 0.35) },  // permanent bend toward the edges
    scrollV:    { value: 0 },     // scroll speed, set from the loop below
    scrollGain: { value: cssNum('--focus-scroll-gain', 0.4) },
    scrollStretch: { value: cssNum('--focus-scroll-stretch', 0.35) },   // how much scrolling adds to the bend
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float aspect, maxBlur, inner, outer, lens, scrollV, scrollGain, scrollStretch;
    varying vec2 vUv;
    void main() {
      vec2 c = vUv - 0.5;
      vec2 p = c * vec2(aspect, 1.0);
      float r2 = dot(p, p);
      float bend = lens + abs(scrollV) * scrollGain;
      vec2 uv = 0.5 + c * (1.0 - bend * r2);         // pulls the edges in
      uv.y -= scrollV * c.y * abs(c.y) * scrollStretch;   // top and bottom stretch in the scroll direction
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
composer.addPass(focusBlurPass);

// ---------- 7. Resize ----------
function resize() {
  const w = hero.clientWidth;
  const h = hero.clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  focusBlurPass.uniforms.aspect.value = w / h;
  camera.position.setLength(camera.aspect < 1 ? settings.cameraDistanceMobile : settings.cameraDistance);
   // keep the name inside the screen: shrink it if it's wider than what the camera can see
  const dist = camera.position.distanceTo(textMesh.position);
  const visibleWidth = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  textMesh.scale.setScalar(Math.min(1, (visibleWidth * settings.textFit) / settings.textWidth));
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(hero);
resize();

// ---------- 8. Animation loop ----------
const clock = new THREE.Clock();

const tagline = document.querySelector('.hero__tagline');   // scrolls away with the cover instead of staying under it

renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (tagline) tagline.style.transform = `translate3d(0, ${-window.scrollY}px, 0)`;
  uniforms.uTime.value += dt;
  const t = uniforms.uTime.value;

  mesh.rotation.y += dt * settings.spinSpeed;
  controls.update();
  _base.copy(camera.position);   // remember the real camera spot so the scroll effect below never leaks into the controls

    look.x += (look.tx - look.x) * (1 - Math.exp(-dt * PARALLAX.ease));
  look.y += (look.ty - look.y) * (1 - Math.exp(-dt * PARALLAX.ease));
  _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _off.copy(_right).multiplyScalar(look.x * PARALLAX.amount).addScaledVector(_up, look.y * PARALLAX.amount);
  camera.position.add(_off);

  // scroll camera: orbit round the target and move away
  const pageMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const span = Math.max(0.001, SCROLL_CAM.end - SCROLL_CAM.start);
  const sp = Math.min(1, Math.max(0, (window.scrollY / pageMax - SCROLL_CAM.start) / span));
  scrollCam += (sp - scrollCam) * (1 - Math.exp(-dt * SCROLL_CAM.ease));
  if (!reducedMotion && scrollCam > 0.0005) {
    _sph.setFromVector3(_camOff.copy(camera.position).sub(controls.target));
    _sph.theta += scrollCam * SCROLL_CAM.turn;
    _sph.phi = Math.min(Math.PI - 0.05, Math.max(0.05, _sph.phi - scrollCam * SCROLL_CAM.rise));
    _sph.radius *= 1 + scrollCam * SCROLL_CAM.zoomOut;
    camera.position.setFromSpherical(_sph).add(controls.target);
  }
  if (heroMicro) {
    const f = (window.scrollY / window.innerHeight - MICRO_FADE.start) / Math.max(0.001, MICRO_FADE.end - MICRO_FADE.start);
    heroMicro.style.opacity = String(1 - Math.min(1, Math.max(0, f)));
  }
  camera.lookAt(controls.target);

  // the point cloud (dots + lines) dims as the camera pulls back (up to --cloud-dim-max)
  {
    const t = Math.min(1, Math.max(0, (scrollCam - CLOUD_DIM.start) / Math.max(0.001, CLOUD_DIM.end - CLOUD_DIM.start)));
    const f = 1 - CLOUD_DIM.max * t * t * (3 - 2 * t);
    if (Math.abs(f - cloudDimShown) > 0.001 || cloudMats.length !== cloudMatsShown) {
      cloudMats.forEach(([mat, base]) => { mat.opacity = base * f; });
      cloudDimShown = f;
      cloudMatsShown = cloudMats.length;
    }
  }

  // Scroll speed for the 3D edge warp. It was measured by warp.js, which has been removed, so this stays 0.
  focusBlurPass.uniforms.scrollV.value = window.scrollWarp ? window.scrollWarp.v : 0;


  // stars.position.copy(camera.position);                   // stars follow the camera, so panning never moves you through them
  stars.rotation.y = reducedMotion ? 0 : t * 0.01;        // very slow drift
  if (!reducedMotion) starTime.value += dt;   // star drift: the graphics card moves them (see the star material)

  // Is the pointer over the shape?
  raycaster.setFromCamera(pointer, camera);
    const hit = pointerInside ? raycaster.intersectObjects(hoverTargets, false)[0] : undefined;

  if (hit) {
    mesh.worldToLocal(targetHit.copy(hit.point));
    if (uniforms.uStrength.value < 0.02) {
      uniforms.uHit.value.copy(targetHit);
    } else {
            uniforms.uHit.value.lerp(targetHit, 1 - Math.exp(-dt * settings.warpFollow));
    }
  }

  const target = hit ? 1 : 0;
    uniforms.uStrength.value += (target - uniforms.uStrength.value) * (1 - Math.exp(-dt * settings.warpEase));
  // Moving light: cursor-following, or a slow orbit when idle
  if (pointerInside) {
    raycaster.ray.at(camera.position.length() - 2.5, glowTarget);   // a point on the cursor ray, in front of the shape
  } else {
    const a = reducedMotion ? 0 : t * 0.6;
    glowTarget.set(Math.sin(a) * 3, 1.5, Math.cos(a) * 3);
  }
  glow.position.lerp(glowTarget, 1 - Math.exp(-dt * 4));

  // sideways framing: target = blend between the section stops around the current scroll position
  {
    const vh = window.innerHeight, y = window.scrollY;
    const pts = [[0, 0]];                                   // the hero itself: centred
    for (const [sel, v] of CAM_PAN.stops) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      pts.push([r.top + y + Math.min(r.height, vh) / 2 - vh / 2, v]);   // reached when the section fills the middle of the screen
    }
    pts.sort((a, b) => a[0] - b[0]);
    let target = pts[pts.length - 1][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const [y0, v0] = pts[i], [y1, v1] = pts[i + 1];
      if (y < y1) { const t = Math.min(1, Math.max(0, (y - y0) / Math.max(1, y1 - y0))); target = v0 + (v1 - v0) * t * t * (3 - 2 * t); break; }
    }
    if (reducedMotion) target = 0;
    target *= window.innerWidth <= 700 ? CAM_PAN.mobile : 1;
    camPan += (target - camPan) * (1 - Math.exp(-dt * CAM_PAN.ease));
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    if (Math.abs(camPan) > 0.0005) camera.setViewOffset(w, h, camPan * w, 0, w, h);
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  }
  composer.render();
    camera.position.copy(_base);        // undo the parallax + scroll offsets so OrbitControls isn't fighting them
});

// ---------- 9. Menu: turns solid after scrolling ----------
const nav = document.querySelector('.nav');
const SCROLL_THRESHOLD = 10;   // px scrolled before the menu goes solid
function updateNav() {
  nav.classList.toggle('is-scrolled', window.scrollY > SCROLL_THRESHOLD);
}
window.addEventListener('scroll', updateNav, { passive: true });
updateNav();

document.querySelectorAll('.card, .proj').forEach((card) => {
  const video = card.querySelector('.card__video, .proj__video');
  if (!video) return;

  const start = () => {
    if (reducedMotion) return;
    video.play().catch(() => {});   // ignore browser autoplay refusals
  };
  const stop = () => {
    video.pause();
    video.currentTime = 0;          // rewind so it starts fresh next time
  };

  card.addEventListener('pointerenter', start);
  card.addEventListener('pointerleave', stop);
  card.addEventListener('focusin', start);    // keyboard users
  card.addEventListener('focusout', stop);
});

// Project titles: any title too long for its panel shrinks until its longest word fits (the rest keep --proj-title-size)
function fitProjectTitles() {
  const min = parseFloat(getComputedStyle(document.documentElement).fontSize) * (cssNum('--proj-title-min', 0.9));
  document.querySelectorAll('.proj__title').forEach((t) => {
    t.style.fontSize = '';
    let size = parseFloat(getComputedStyle(t).fontSize);
    while (t.scrollWidth > t.clientWidth + 1 && size > min) {
      size = Math.max(min, size * 0.95);
      t.style.fontSize = size + 'px';
    }
  });
}
fitProjectTitles();
window.addEventListener('resize', fitProjectTitles);
if (document.fonts) document.fonts.ready.then(fitProjectTitles);

// Archive list: hovering a row shows its image next to the cursor (look: --arch-preview-... in style.css)
(() => {
  const preview = document.querySelector('.arch-preview');
  if (!preview || matchMedia('(hover: none)').matches) return;
  document.body.appendChild(preview);   // outside the scrolling layers, so it sits exactly at the cursor
  const off = cssNum('--arch-preview-offset', 24);
  let x = 0, y = 0, shown = false;
  const place = () => {
    const w = preview.offsetWidth, h = preview.offsetHeight;
    const px = Math.min(x + off, innerWidth - w - 8), py = Math.min(Math.max(8, y - h / 2), innerHeight - h - 8);
    preview.style.transform = `translate3d(${px}px, ${py}px, 0)`;
  };
  document.querySelectorAll('.arch').forEach((row) => {
    row.addEventListener('pointerenter', () => { preview.src = row.dataset.preview; preview.classList.add('is-on'); shown = true; });
    row.addEventListener('pointerleave', () => { preview.classList.remove('is-on'); shown = false; });
  });
  addEventListener('pointermove', (ev) => { x = ev.clientX; y = ev.clientY; if (shown) place(); }, { passive: true });
  preview.addEventListener('load', place);
})();

// ---------- 11. HUD ----------
// The HUD (clock, socials, scroller, corner marks) now lives in hud.js so it can
// appear on every page. Edit the clock settings and scroller dots there.
