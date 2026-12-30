/* fluid.js: a liquid, smoky background that sits behind the page.
   It swirls slowly, stretches when you scroll, and gets pulled and smeared by the cursor.
   Tweak the --fluid-... values in style.css. Delete the <script src="fluid.js"> line in index.html to remove it. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // ---------- SETTINGS ----------
  // these come from the --fluid-... values in style.css (:root, "Fluid background" block); the numbers here are only fallbacks
  const css = getComputedStyle(document.documentElement);
  const cssStr = (n) => css.getPropertyValue(n).trim();
  const cssNum = (n, d) => { const v = parseFloat(cssStr(n)); return Number.isNaN(v) ? d : v; };
  const cssTint = (n, d) => { const v = cssStr(n).split(/[\s,]+/).map(parseFloat); return v.length === 3 && v.every((x) => !Number.isNaN(x)) ? v : d; };
  const SETTINGS = {
    resolution: cssNum('--fluid-resolution', 0.5),          // render size vs screen (0.5 = half size: soft look, much faster)
    opacity: cssNum('--fluid-opacity', 0.01),               // overall strength of the effect (0 = invisible, 1 = full)
    tint: cssTint('--fluid-tint', [0.88, 1.0, 0.94]),       // colour of the highlights (r, g, b, 0 to 1)
    swirl: cssNum('--fluid-swirl', 1.0),                    // how strongly the shapes fold into each other
    scrollStretch: cssNum('--fluid-scroll-stretch', 2.2),   // how much scrolling stretches the liquid
    cursorPull: cssNum('--fluid-cursor-pull', 0.9),         // how much the cursor drags the liquid
    drift: cssNum('--fluid-drift', 0.03),                   // speed of the slow idle movement
    blend: cssStr('--fluid-blend') || 'hard-light',         // how it mixes with the page
    layer: cssNum('--fluid-layer', 2),                      // 2 = over the page content, under the nav + HUD (-1 = behind the page)
  };
  const TRAIL = 8;                      // points in the cursor smear

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:' + SETTINGS.layer + ';pointer-events:none;mix-blend-mode:' + SETTINGS.blend + ';';
  document.body.prepend(canvas);
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) { canvas.remove(); return; }

  const vert = 'attribute vec2 p; varying vec2 uv; void main(){ uv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }';
  const frag = `
    precision mediump float;
    varying vec2 uv;
    uniform vec2  uRes;
    uniform float uTime, uScroll, uEnergy, uOpacity, uSwirl, uPull;
    uniform vec3  uTint;
    uniform vec3  uTrail[${TRAIL}];          // xy = cursor position, z = strength

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
    }
    float fbm(vec2 p){ float v = 0., a = .5; for(int i=0;i<4;i++){ v += a*noise(p); p = p*2.02 + 7.3; a *= .5; } return v; }

    void main(){
      float aspect = uRes.x / uRes.y;
      vec2 p = vec2(uv.x * aspect, uv.y);

      // 1. cursor smear: every trail point pushes the liquid away like a finger in paint
      for(int i=0;i<${TRAIL};i++){
        vec2 d = p - uTrail[i].xy;
        float fall = exp(-dot(d,d) * 14.) * uTrail[i].z;
        p += d * fall * uPull;
      }

      // 2. scrolling drags the liquid up and stretches it vertically
      p.y += uScroll;
      p.y *= 1. - uEnergy * 0.25;

      // 3. domain warp: noise bent by noise bent by noise (this makes the flowing ribbon shapes)
      float amp = (1.6 + uEnergy * 2.5) * uSwirl;
      vec2 q = vec2(fbm(p*1.4 + uTime), fbm(p*1.4 + vec2(5.2,1.3) - uTime));
      vec2 r = vec2(fbm(p*1.4 + amp*q + vec2(1.7,9.2) + uTime*.7), fbm(p*1.4 + amp*q + vec2(8.3,2.8) - uTime*.7));
      float f = fbm(p*1.4 + amp*r);

      // 4. thin glossy ribbons where the field crosses certain heights, plus a soft body
      float ribbon = pow(1. - abs(sin(f * 14.)), 10.);
      float body = smoothstep(.25, .8, f) * .25;
      float v = (ribbon * .55 + body) * uOpacity;
      gl_FragColor = vec4(uTint * v, v);
    }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('fluid.js shader failed', gl.getProgramInfoLog(prog)); canvas.remove(); return; }
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);   // one big triangle
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uTime = U('uTime'), uScroll = U('uScroll'), uEnergy = U('uEnergy'),
        uOpacity = U('uOpacity'), uSwirl = U('uSwirl'), uPull = U('uPull'), uTint = U('uTint'), uTrail = U('uTrail[0]');
  gl.uniform1f(uOpacity, SETTINGS.opacity); gl.uniform1f(uSwirl, SETTINGS.swirl);
  gl.uniform1f(uPull, SETTINGS.cursorPull); gl.uniform3fv(uTint, SETTINGS.tint);

  function resize() {
    canvas.width  = Math.max(2, Math.round(innerWidth  * SETTINGS.resolution));
    canvas.height = Math.max(2, Math.round(innerHeight * SETTINGS.resolution));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
  }
  addEventListener('resize', resize); resize();

  // cursor: each trail point chases the one before it, so the liquid gets dragged in a tail
  const mouse = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, speed: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth; mouse.y = 1 - e.clientY / innerHeight; }, { passive: true });
  const trail = Array.from({ length: TRAIL }, () => ({ x: 0.5, y: 0.5 }));
  const trailData = new Float32Array(TRAIL * 3);

  let lastY = scrollY, energy = 0, scrollPos = 0, t = 0, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    t += dt * SETTINGS.drift;

    // scroll: energy rises with scroll speed and eases back to calm
    const vy = (scrollY - lastY) / Math.max(dt, 0.001) / innerHeight;   // screens per second
    lastY = scrollY;
    energy += (Math.min(1, Math.abs(vy) * 0.5) - energy) * Math.min(1, dt * 4);
    scrollPos += vy * dt * 0.35 * SETTINGS.scrollStretch;

    // cursor speed (0 to 1) sets how hard the smear pushes
    const sp = Math.min(1, Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py) * 25);
    mouse.speed += (sp - mouse.speed) * 0.2; mouse.px = mouse.x; mouse.py = mouse.y;
    const aspect = canvas.width / canvas.height;
    let tx = mouse.x, ty = mouse.y;
    for (let i = 0; i < TRAIL; i++) {
      const k = trail[i];
      k.x += (tx - k.x) * 0.22; k.y += (ty - k.y) * 0.22;
      trailData[i*3] = k.x * aspect; trailData[i*3+1] = k.y; trailData[i*3+2] = mouse.speed * (1 - i / TRAIL) * 0.5;
      tx = k.x; ty = k.y;
    }

    gl.uniform1f(uTime, t); gl.uniform1f(uScroll, scrollPos); gl.uniform1f(uEnergy, energy);
    gl.uniform3fv(uTrail, trailData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
