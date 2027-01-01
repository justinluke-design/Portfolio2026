// reveal.js: entrance animations, shared by every page
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // those visitors see everything, no animation
  document.documentElement.classList.add('js');

  // ===== EDIT THIS LIST =====
  // selector: what to animate
  // type:     up (rise + fade) | fade | clip (scan wipe + de-blur, for images) | words (word-by-word, for big text)
  //           | line (draws in) | decode (text scrambles into place, the "terminal" effect)
  // stagger:  ms between items that scroll into view together (optional)
  // delay:    ms to wait before starting (optional)
  const REVEALS = [
    // nav + hero (they play on page load)
    { selector: '.nav__brand span',        type: 'decode', stagger: 140, delay: 100 },
    { selector: '.nav__link',              type: 'decode', stagger: 90,  delay: 350 },
    { selector: '.micro__line',           type: 'decode', stagger: 80, delay: 1000 },   // hero micrographics, line by line
    { selector: '.micro__mouse',           type: 'fade', delay: 1000 },     // drag hint icon
    { selector: '.micro__arrows',          type: 'fade', delay: 1000 },     // scroll hint arrows
    { selector: '.hero__subtitle',         type: 'decode', delay: 200 },
    { selector: '.hero__tagline .tag-1',   type: 'decode', delay: 500 },    // tagline: one line after another
    { selector: '.hero__tagline .tag-2',   type: 'decode', delay: 950 },
    { selector: '.hero__tagline .tag-3',   type: 'decode', delay: 1350 },

    // home page
    { selector: '.section-title',          type: 'decode' },
    { selector: '.about__text',            type: 'words' },
    { selector: '.about__label',           type: 'decode' },                  // about section: small label
    { selector: '.about__headline',        type: 'words' },                   // big statement, word by word
    { selector: '.about__col',             type: 'up', stagger: 150, delay: 200 },   // the two text columns
    { selector: '.disc',                   type: 'up', stagger: 90 },     // disciplines rows
    { selector: '.card',                   type: 'up', stagger: 120 },
    { selector: '.card__title',            type: 'decode', delay: 250 },
    { selector: '.card__button',           type: 'fade',   delay: 400 },
    { selector: '.card__meta',             type: 'fade',   delay: 500 },

    // project page
    { selector: '.project__hero',          type: 'clip' },
    { selector: '.project__title',         type: 'words' },
    { selector: '.project__meta',          type: 'fade' },                    // the card fades in first
    { selector: '.project__meta dd',       type: 'fade', delay: 350 },        // then each value fades in, one after another (see style.css, ROUND 5)
    { selector: '.project__tag',           type: 'decode' },                  // small label beside the project text
    { selector: '.project__meta dt',       type: 'decode', delay: 200 },
    { selector: '.project__label',         type: 'decode' },
    { selector: '.project__text',          type: 'up' },
    { selector: '.project__lead',          type: 'words' },
    { selector: '.project__full',          type: 'clip' },
    { selector: '.project__media',         type: 'clip' },
    { selector: '.project__pair figure',   type: 'clip', stagger: 150 },
    { selector: '.project__tile',          type: 'clip', stagger: 100 },
    { selector: '.k-h2',                    type: 'words' },   // Kestrel-style layout
    { selector: '.k-h3',                    type: 'up' },
    { selector: '.k-num',                   type: 'decode' },
    { selector: '.project__embed',         type: 'fade' },
    { selector: '.k-video__frame',         type: 'clip' },    // Vimeo video on project pages
    { selector: '.k-sound',                type: 'fade' },    // sound switch above the videos
    { selector: '.next-project-wrap',      type: 'up' },      // "Next project" button

    // footer (every page)
    { selector: '.footer__title',          type: 'decode' },
    { selector: '.footer__links',          type: 'up' },     // the wrapper animates, so the buttons' own hover movement still works
    { selector: '.socials-footer',         type: 'up', delay: 150 },
    { selector: '.footer__copyright',      type: 'fade' },

    { selector: 'main hr',                 type: 'line' },
  ];
  const ONCE = true;   // false = hides again when you scroll away and replays when you come back
  const GLYPHS = '01<>/\\[]{}#%$&*+=?';   // characters used while text is decoding
  // ==========================

  function splitWords(el) {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.textContent = '';
    const sr = document.createElement('span');          // real text for screen readers
    sr.className = 'rv-sr';
    sr.textContent = text;
    el.appendChild(sr);
    text.split(' ').forEach((word, i, all) => {
      const outer = document.createElement('span');
      outer.className = 'rv-word';
      outer.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span');
      inner.className = 'rv-word__in';
      inner.style.setProperty('--i', i);
      inner.textContent = word;
      outer.appendChild(inner);
      el.appendChild(outer);
      if (i < all.length - 1) el.appendChild(document.createTextNode(' '));
    });
  }

  // text scrambles, then locks in letter by letter from the left
  function decode(el) {
    const final = el.textContent;
    if (!final.trim() || el.children.length) return;
    const chars = [...final];
    const total = Math.min(500, 450 + chars.length * 28);   // ms, capped at 0.5s; raise for a slower decode
    const t0 = performance.now();
    (function frame(now) {
      const p = Math.min(1, (now - t0) / total);
      const locked = Math.floor(p * chars.length);
      el.textContent = chars.map((c, i) => (i < locked || c === ' ') ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
      if (p < 1) requestAnimationFrame(frame); else { el.textContent = final; el.style.minWidth = ''; }
    })(t0);
  }

  function show(el, delayMs) {
    const go = () => {
      el.classList.add('is-in');
      if (el.dataset.rv === 'decode') decode(el);
    };
    if (el.dataset.rv === 'decode' && delayMs) setTimeout(go, delayMs);   // decode needs its delay in JS
    else go();
  }

  function init() {
    const io = new IntersectionObserver((entries) => {
      const batch = new Map();   // stagger only among items revealed in the same moment
      entries.forEach((entry) => {
        const el = entry.target;
        if (entry.isIntersecting) {
          const n = batch.get(el.parentElement) || 0;
          batch.set(el.parentElement, n + 1);
          const ms = Number(el.dataset.rvDelay || 0) + n * Number(el.dataset.rvStagger || 0);
          el.style.setProperty('--rv-delay', el.dataset.rv === 'decode' ? '0ms' : `${ms}ms`);   // decode waits in JS instead
          show(el, ms);
          if (ONCE) io.unobserve(el);
        } else if (!ONCE) {
          el.classList.remove('is-in');
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });   // fires when 10% inside the bottom edge

    REVEALS.forEach(({ selector, type, stagger = 0, delay = 0 }) => {
      document.querySelectorAll(selector).forEach((el) => {
        if (el.dataset.rv) return;                 // an earlier rule already claimed it
        el.dataset.rv = type;
        el.dataset.rvStagger = stagger;
        el.dataset.rvDelay = delay;
        if (type === 'words') splitWords(el);
        if (type === 'decode') el.style.minWidth = el.offsetWidth + 'px';   // keeps the layout from jumping while it scrambles
        io.observe(el);
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ---------- Disciplines: titles fade from 30% to 90% as they reach the middle of the screen ---------- */
(() => {
  const FAR = 0.15, NEAR = 0.8;        // opacity at the screen edges / at the middle: edit these
  const REACH = 0.4;                  // how far from the middle (as a share of screen height) the fade starts
  const rows = () => document.querySelectorAll('.disc');
  function update() {
    const vh = innerHeight;
    rows().forEach((row) => {
      const b = row.getBoundingClientRect();
      const d = Math.abs(b.top + b.height / 2 - vh / 2) / (vh * REACH);   // 0 = middle, 1 = REACH away
      const k = Math.max(0, 1 - d);
      row.style.setProperty('--disc-o', (FAR + (NEAR - FAR) * k).toFixed(3));
    });
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  addEventListener('load', update);
  update();
})();
