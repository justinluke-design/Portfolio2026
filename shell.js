/* shell.js: whole-page shell warp (like Photoshop's Shell Upper + Shell Lower), shared by the home and project pages.
   The top and bottom of the screen flare outward; the middle stays true. Scrolling makes the bend a little stronger.

   HOW TO EDIT
   - Strength: the --shell-... values in style.css (search "SHELL WARP").
   - What bends: every block marked data-shell-bend in the page's HTML.
   - What stays flat (add the attribute to any element inside a bending block):
       data-shell-flat         lifted into a flat layer on top, in exactly the same spot (the project intros)
       data-shell-flat="hole"  stays where it is; the bend is switched off around it (the home tagline)
   - Embedded media (any <iframe>: YouTube, Vimeo, Instagram) is always lifted onto the flat layer, so it never bends.
   - data-shell-sticky: an element that was position: sticky (the home hero) keeps sticking.
   - data-shell-cover: a block that slides over the blocks before it and blurs them (the home cover).
     It gets its own bending layer, and the blur uses --cover-blur / --cover-fade from style.css.
   - data-shell-glass: a see-through panel in the cover's layer (the project cards). The bottom layer blurs
     whatever is behind it, by the amount in its --shell-glass-blur (backdrop-filter can't see through the bend).
   - Turn it off on a page: remove the <script src="...shell.js"> line.
   The nav, HUD, fluid background, menu and image viewer are never moved, so they stay flat.
   (playground.html has its own version of this effect and doesn't use this file.) */
(() => {
  const bends = [...document.querySelectorAll('[data-shell-bend]')];
  if (!bends.length) return;

  const css = getComputedStyle(document.documentElement);
  const num = (n, d) => { const v = parseFloat(css.getPropertyValue(n)); return Number.isNaN(v) ? d : v; };
  const len = (n, d) => {                            // a length like 5px or 40vh, in px
    const m = css.getPropertyValue(n).trim().match(/^(-?[\d.]+)(px|vh|vw)?$/);
    if (!m) return d;
    const v = parseFloat(m[1]);
    return m[2] === 'vh' ? v * innerHeight / 100 : m[2] === 'vw' ? v * innerWidth / 100 : v;
  };
  const S = {
    base: num('--shell-base', 0.02),
    scroll: num('--shell-scroll', 0.06),
    curve: num('--shell-curve', 2.7),
    fullSpeed: num('--shell-full-speed', 2200),
    ease: num('--shell-ease', 5),
    mobile: num('--shell-mobile', 0.35),
    feather: num('--shell-hole-feather', 60),
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // keep the resting bend, no extra on scroll
  const phone = matchMedia('(max-width: 700px)');
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const setHref = (img, url) => { img.setAttribute('href', url); img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url); };
  document.documentElement.classList.add('shell-on');

  // ---------- 1. layers: one bending layer per group (a data-shell-cover block starts a new group) ----------
  const groups = [[]];
  bends.forEach((b) => { if (b.hasAttribute('data-shell-cover') && groups[groups.length - 1].length) groups.push([]); groups[groups.length - 1].push(b); });
  let anchor = bends[0];
  const layers = groups.map((blocks, i) => {
    const stage = el('div', 'shell-stage' + (i ? ' shell-stage--over' : ''));
    stage.style.filter = `url(#shell-warp-${i})`;
    const scroller = el('div', 'shell-scroll');
    stage.appendChild(scroller);
    if (i === 0) anchor.before(stage); else anchor.after(stage);
    anchor = stage;
    blocks.forEach((b) => scroller.appendChild(b));
    return { stage, scroller, cover: i ? blocks[0] : null, holes: [] };
  });
  const scrollers = layers.map((l) => l.scroller);
  const coverLayer = layers.find((l) => l.cover && l.cover.hasAttribute('data-shell-cover'));

  const flat = el('div', 'shell-flat');             // stays flat, scrolls with the page
  const flatScroll = el('div', 'shell-scroll');
  flat.appendChild(flatScroll);
  anchor.after(flat);
  anchor = flat;
  // colour fades at the top and bottom of the screen (look: .shell-fade in style.css)
  ['top', 'bottom'].forEach((side) => { const f = el('div', 'shell-fade shell-fade--' + side); f.setAttribute('aria-hidden', 'true'); anchor.after(f); anchor = f; });
  const spacer = el('div', 'shell-spacer');         // gives the window its scroll height, since the page itself is fixed
  spacer.setAttribute('aria-hidden', 'true');
  anchor.after(spacer);

  // ---------- 2. flat elements ----------
  // lifted: the real element moves to the flat layer; an invisible copy keeps its space in the page
  const lifted = [];
  // embedded media never bends: lift each iframe (with its video wrapper, so the sound switch comes along)
  layers.forEach((L) => L.scroller.querySelectorAll('iframe').forEach((f) => {
    if (f.closest('[data-shell-flat]')) return;
    (f.closest('.k-video__wrap, .archive-video') || f).setAttribute('data-shell-flat', 'media');
  }));
  layers.forEach((L) => L.scroller.querySelectorAll('[data-shell-flat]:not([data-shell-flat="hole"])').forEach((orig) => {
    const ph = orig.cloneNode(true);
    ph.removeAttribute('data-shell-flat');
    [ph, ...ph.querySelectorAll('[id]')].forEach((n) => n.removeAttribute('id'));
    ph.classList.add('shell-placeholder');
    ph.querySelectorAll('iframe').forEach((f) => { f.removeAttribute('src'); f.removeAttribute('srcdoc'); });   // the copy must not load the video too
    if (ph.tagName === 'IFRAME') { ph.removeAttribute('src'); ph.removeAttribute('srcdoc'); }
    ph.setAttribute('aria-hidden', 'true');
    ph.inert = true;
    orig.before(ph);
    // rebuild its parent chain (same classes, no boxes) so the page's CSS still styles it the same way
    let ctx = flatScroll;
    const chain = [];
    for (let p = ph.parentElement; p && p !== L.scroller; p = p.parentElement) chain.unshift(p);
    chain.forEach((p) => { const w = el('div', 'shell-ctx ' + p.className); if (p.getAttribute('style')) w.setAttribute('style', p.getAttribute('style')); ctx.appendChild(w); ctx = w; });   // same classes + inline settings, no boxes
    ctx.appendChild(orig);
    orig.classList.add('shell-lifted');
    lifted.push({ orig, ph, scroller: L.scroller, media: orig.dataset.shellFlat === 'media' });
  }));
  // holes: the bend is switched off around these, in place
  layers.forEach((L) => { L.holes = [...L.scroller.querySelectorAll('[data-shell-flat="hole"]')]; });
  const sticky = [...document.querySelectorAll('.shell-scroll [data-shell-sticky]')];
  const glass = layers.length > 1 ? [...document.querySelectorAll('.shell-stage--over [data-shell-glass]')] : [];

  // ---------- 3. the filters ----------
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'shell-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = layers.map((L, i) => {
    const blurUnder = coverLayer && i === 0;         // the layer under the cover blurs itself below the cover's top edge
    return `
    <filter id="shell-warp-${i}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
      ${blurUnder ? `
      <feGaussianBlur in="SourceGraphic" stdDeviation="0" result="blur" data-role="blur"/>
      <feImage x="0" y="0" preserveAspectRatio="none" result="mask" data-role="cover-mask"/>
      <feComposite in="blur" in2="mask" operator="in" result="blurred"/>
      <feComposite in="SourceGraphic" in2="mask" operator="out" result="sharp"/>
      <feComposite in="blurred" in2="sharp" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="src"/>` : ''}
      ${i === 0 && glass.length ? `
      <feGaussianBlur in="${blurUnder ? 'src' : 'SourceGraphic'}" stdDeviation="0" result="gblur" data-role="glass-blur"/>
      ${glass.map((_, k) => `<feFlood flood-color="#fff" x="0" y="-9999" width="0" height="0" result="g${k}" data-role="glass-rect"/>`).join('')}
      <feMerge result="gmask">${glass.map((_, k) => `<feMergeNode in="g${k}"/>`).join('')}</feMerge>
      <feComposite in="gblur" in2="gmask" operator="in" result="gin"/>
      <feComposite in="${blurUnder ? 'src' : 'SourceGraphic'}" in2="gmask" operator="out" result="gout"/>
      <feComposite in="gin" in2="gout" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="src2"/>` : ''}
      <feImage x="0" y="0" preserveAspectRatio="none" result="map" data-role="map"/>
      <feDisplacementMap in="${i === 0 && glass.length ? 'src2' : blurUnder ? 'src' : 'SourceGraphic'}" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" data-role="disp"/>
    </filter>`;
  }).join('');
  document.body.appendChild(svg);
  const glassRects = [...svg.querySelectorAll('[data-role="glass-rect"]')];   // one filled rectangle per glass panel
  layers.forEach((L, i) => {
    const f = svg.querySelector(`#shell-warp-${i}`);
    L.map = f.querySelector('[data-role="map"]');
    L.disp = f.querySelector('[data-role="disp"]');
    L.blur = f.querySelector('[data-role="blur"]');
    L.mask = f.querySelector('[data-role="cover-mask"]');
    L.glassBlur = f.querySelector('[data-role="glass-blur"]');
  });

  // the map: red = sideways push. Mid grey = none; it grows towards the left/right edges, near the top and bottom only.
  // keep(x, y) = 0 inside a hole (no push there), 1 elsewhere.
  function makeMap(N, keep) {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++) {
      const v = (y + 0.5) / N, fy = Math.pow(Math.abs(v * 2 - 1), S.curve);
      for (let x = 0; x < N; x++) {
        const u = (x + 0.5) / N, i = (y * N + x) * 4;
        img.data[i] = Math.round(127.5 - 127.5 * (u * 2 - 1) * fy * (keep ? keep(u, v) : 1));
        img.data[i + 1] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }
  const plainMap = makeMap(256);
  function holeMap(rects) {
    const W = innerWidth, H = innerHeight, f = S.feather, smooth = (t) => t * t * (3 - 2 * t);
    return makeMap(384, (u, v) => {
      const px = u * W, py = v * H;
      let keep = 1;
      for (const r of rects) {
        const dx = Math.max(r.left - px, 0, px - r.right), dy = Math.max(r.top - py, 0, py - r.bottom);
        keep = Math.min(keep, smooth(Math.min(1, Math.hypot(dx, dy) / f)));
      }
      return keep;
    });
  }
  // the cover's blur mask: clear above the cover's top edge, fading in over --cover-fade, solid below
  let fadePx = 0;
  function coverMask() {
    fadePx = Math.max(1, len('--cover-fade', 0.4 * innerHeight));
    const total = fadePx + innerHeight, c = document.createElement('canvas');
    c.width = 1; c.height = 512;
    const ctx = c.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(fadePx / total, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 512);
    return c.toDataURL();
  }

  // ---------- 4. sizes ----------
  let syncedY = -1;
  // glass shapes: where each glass panel is on screen right now (square corners: filters can't round them)
  const glassShown = [];
  function placeGlass() {
    glass.forEach((g, i) => {
      const r = g.getBoundingClientRect(), on = r.bottom > 0 && r.top < innerHeight;
      const v = on ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : [0, -9999, 0, 0];
      if (glassShown[i] && glassShown[i].join() === v.join()) return;
      const R = glassRects[i];
      R.setAttribute('x', v[0]); R.setAttribute('y', v[1]); R.setAttribute('width', v[2]); R.setAttribute('height', v[3]);
      glassShown[i] = v;
    });
  }
  function size() {
    const W = innerWidth, H = innerHeight;
    // the cover's layer starts where the cover used to start
    if (coverLayer) coverLayer.scroller.style.paddingTop = layers[0].scroller.offsetHeight + 'px';
    layers.forEach((L) => {
      L.map.setAttribute('width', W);
      L.map.setAttribute('height', H);
      setHref(L.map, L.holes.length ? holeMap(L.holes.map((h) => h.getBoundingClientRect())) : plainMap);
      if (L.mask) {
        setHref(L.mask, coverMask());
        L.mask.setAttribute('width', W);
        L.mask.setAttribute('height', fadePx + H);
        L.blur.setAttribute('stdDeviation', len('--cover-blur', 5));
      }
      if (L.glassBlur) {
        const g = getComputedStyle(glass[0]);
        const m = g.getPropertyValue('--shell-glass-blur').trim().match(/^(-?[\d.]+)/);
        L.glassBlur.setAttribute('stdDeviation', m ? parseFloat(m[1]) : 0);
      }
    });
    for (const { orig, ph, scroller, media } of lifted) {
      const r = ph.getBoundingClientRect(), base = scroller.getBoundingClientRect();
      orig.style.left = (r.left - base.left) + 'px';
      orig.style.top = (r.top - base.top) + 'px';
      orig.style.width = ph.offsetWidth + 'px';
      if (media) orig.style.height = ph.offsetHeight + 'px';   // embeds size from their box, so give them its height too
    }
    spacer.style.height = Math.max(...scrollers.map((s) => s.offsetHeight)) + 'px';
  }
  addEventListener('resize', size);
  const ro = new ResizeObserver(size);
  scrollers.forEach((s) => ro.observe(s));

  function place(y) {
    const t = `translate3d(0, ${-y}px, 0)`;
    scrollers.forEach((s) => { s.style.transform = t; });
    flatScroll.style.transform = t;
    const total = Math.max(...scrollers.map((s) => s.offsetHeight));
    for (const s of sticky) {                        // like position: sticky; top: 0
      const max = total - s.offsetTop - s.offsetHeight;
      s.style.transform = `translate3d(0, ${Math.min(Math.max(y - s.offsetTop, 0), Math.max(max, 0))}px, 0)`;
    }
    syncedY = y;
  }
  place(scrollY);
  size();
  // move the layers on the scroll event too, so other scripts that measure positions while scrolling (the HUD) see them in place
  addEventListener('scroll', () => { if (scrollY !== syncedY) place(scrollY); }, { passive: true });

  // links to a section from another page (index.html#work): the browser can't find it inside a fixed layer, so jump there
  function jumpToHash() {
    if (!location.hash) return;
    let target = null;
    try { target = document.querySelector(location.hash); } catch (e) { return; }
    if (!target || !(layers.some((L) => L.stage.contains(target)) || flat.contains(target))) return;
    place(scrollY);
    const y = target.getBoundingClientRect().top + scrollY;
    if (window.lenis) window.lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
  }
  addEventListener('load', () => { size(); jumpToHash(); });

  // ---------- 5. loop ----------
  let lastY = scrollY, last = performance.now(), v = 0, shownScale = -1, shownMaskY = null;
  function tick(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.1);
    last = now;
    const y = scrollY;
    if (y !== syncedY) place(y);
    const target = calm ? 0 : Math.min(1, Math.abs(y - lastY) / dt / S.fullSpeed);
    lastY = y;
    v += (target - v) * (1 - Math.exp(-dt * S.ease));
    const scale = Math.round((S.base + S.scroll * v) * (phone.matches ? S.mobile : 1) * innerWidth * 2 * 10) / 10;
    if (scale !== shownScale) { layers.forEach((L) => L.disp.setAttribute('scale', scale)); shownScale = scale; }
    if (glass.length) placeGlass();
    if (coverLayer) {
      const my = Math.round(coverLayer.cover.getBoundingClientRect().top);   // the blur starts at the cover's top edge
      if (my !== shownMaskY) { layers[0].mask.setAttribute('y', my); shownMaskY = my; }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
