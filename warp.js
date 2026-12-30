// warp.js: whole-page lens warp, shared by EVERY page (load it like reveal.js)
//
// This is the DOM version of the bend you see in the 3D hero: the further an element
// is from the centre of the screen, the more it is pulled inward and shrunk (a lens),
// and while you scroll the bend gets stronger and top/bottom stretch in the scroll direction.
//
// HOW TO EDIT
//   - What gets warped:  the TARGETS list below (any CSS selector).
//   - How strong:        the --warp-* variables in style.css (search "SCROLL WARP").
//        --warp-lens   permanent bend at rest (0 = flat page until you scroll)
//        --warp-gain   extra bend while scrolling
//        --warp-pull   how much edge elements shrink
//        --warp-shift  how far edge elements are pulled toward the centre
//   - Turn it off:       remove the <script src="...warp.js"> line from a page.
// The HUD, nav and image viewer are never warped (see the .closest() check below).
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // those visitors get no warp

  // ===== EDIT THIS LIST: what gets warped =====
  const MEDIA = 'img, video, .card__media';                // these also get the 3D tilt (embedded videos / iframes are never warped)
  const TARGETS = [
    'h1', 'h2', 'h3', 'p', 'li', 'dl', 'hr',                // all text blocks
    MEDIA,                                                  // all images, video, embeds, cards
    '.footer__links a', '.socials-footer', '.footer__copyright',
    '.hero__tagline',
    '.disciplines__list',                                   // the disciplines list moves as one block
  ];
  const SCROLL_FULL = 250;   // pixels per second of scrolling that counts as "full speed"
  const SMOOTH = 20;           // higher = reacts and settles faster
  const LIQ_SPEED = 2.2;      // how fast the liquid ripples travel through the page (higher = faster)
  const LIQ_SETTLE = 40;       // how quickly the wobble dies away after you stop scrolling (lower = longer, more jelly-like)
  // ============================================

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const num = (name, d) => { const v = parseFloat(cs.getPropertyValue(name)); return Number.isNaN(v) ? d : v; };

  // ===== MOBILE: every scroll-warp value below is multiplied by this on phones (<= 700px wide) =====
  // It scales whatever you set in style.css, so desktop and mobile stay linked: change a desktop value and mobile follows at this fraction.
  // 0.5 = half strength on phones, 1 = same as desktop. (--warp-perspective is left alone: it's a camera distance, not a strength.)
  const MOBILE_FACTOR = 0.4;
  const MOBILE_VARS = ['--warp-tilt', '--warp-stretch', '--warp-text-shift', '--warp-text-stretch',
    '--warp-lens', '--warp-gain', '--warp-pull', '--warp-shift',
    '--warp-liquid-shift', '--warp-liquid-stretch', '--warp-liquid-rot',
    '--warp-bg', '--warp-bg-tilt'];
  const phone = window.matchMedia('(max-width: 700px)');
  const original = {};                                       // the desktop values, read once from style.css
  let LENS = 0.12, GAIN = 0.6;
  function applyMobileScale() {
    for (const name of MOBILE_VARS) {
      if (!(name in original)) original[name] = cs.getPropertyValue(name).trim();
      const m = original[name].match(/^(-?[\d.]+)([a-z%]*)$/i);     // number + unit, e.g. 11deg, 5px, 0.4
      if (phone.matches && m) root.style.setProperty(name, (parseFloat(m[1]) * MOBILE_FACTOR) + m[2]);
      else root.style.removeProperty(name);
    }
    LENS = num('--warp-lens', 0.12);
    GAIN = num('--warp-gain', 0.6);
  }
  applyMobileScale();
  phone.addEventListener('change', applyMobileScale);

  const state = { v: 0, e: 0 };   // v = scroll speed, e = liquid "energy" (rises fast, fades slowly)
  window.scrollWarp = state;                       // main.js reads this for the 3D hero

  // collect targets; skip the HUD/nav/viewer, and skip anything inside another target so nothing warps twice
  const found = new Set();
  document.querySelectorAll(TARGETS.join(',')).forEach((el) => {
    if (!el.closest('.hud, .nav, .lightbox') && !el.querySelector('iframe')) found.add(el);   // nothing that holds an embed
  });
  const els = [...found].filter((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) if (found.has(p)) return false;
    return true;
  });
  els.forEach((el) => el.classList.add(...(el.matches(MEDIA) ? ['warp', 'warp--media'] : ['warp'])));

  function update(v, e) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const k = LENS * Math.min(1, Math.abs(v) * 5) + Math.abs(v) * GAIN;   // 0 at rest: everything sits exactly in place; the lens ramps in as soon as you scroll
    root.style.setProperty('--scroll-v', v.toFixed(3));
    const t = performance.now() / 1000;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (v !== 0 && (r.bottom < -vh * 0.25 || r.top > vh * 1.25)) continue;   // off screen, skip (but at rest reset every element)
      const ey = clamp(((r.top + r.height / 2) - vh / 2) / (vh / 2), -1, 1);       // -1 top ... +1 bottom
      const ex = clamp(((r.left + r.width / 2) - vw / 2) / (vw / 2), -1, 1);       // -1 left ... +1 right
      el.style.setProperty('--edge', ey.toFixed(3));
      el.style.setProperty('--edge-x', ex.toFixed(3));
      el.style.setProperty('--bend', (k * (ex * ex + ey * ey) / 2).toFixed(4));    // 0 centre ... biggest at the corners
      // liquid: two slow waves that depend on where the element is, so neighbours stretch and drift out of step like a fluid
      const phase = t * LIQ_SPEED + ((r.top + r.height / 2) / vh) * 3.2 + ex * 1.8;
      el.style.setProperty('--liq-x', (Math.sin(phase) * e).toFixed(3));
      el.style.setProperty('--liq-s', (Math.sin(phase * 1.37 + 1.3) * e).toFixed(3));
    }
  }

  let lastY = window.scrollY, last = performance.now(), dirty = true, wasMoving = false;
  window.addEventListener('resize', () => { dirty = true; });
  window.addEventListener('load', () => { dirty = true; });

  function tick(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.1);
    last = now;
    const vy = (window.scrollY - lastY) / dt;      // pixels per second, + = scrolling down
    lastY = window.scrollY;
    state.v += (clamp(vy / SCROLL_FULL, -1, 1) - state.v) * (1 - Math.exp(-dt * SMOOTH));
    state.e += (Math.abs(state.v) - state.e) * (1 - Math.exp(-dt * (Math.abs(state.v) > state.e ? 12 : LIQ_SETTLE)));
    const moving = Math.abs(state.v) > 0.002 || state.e > 0.002;
    if (moving || wasMoving || dirty) {            // only touch the page while something is changing
      if (!moving) { state.v = 0; state.e = 0; }   // fully at rest: everything exactly in place
      update(state.v, state.e);
      dirty = false;
    }
    wasMoving = moving;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
