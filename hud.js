// hud.js: the HUD (corner marks, ruler, clock, socials, scroller), shared by EVERY page.
//
// It builds the HUD markup itself, so you edit it in ONE place:
//   - Clock label / time zone / 12-hour ......... HUD below
//   - Scroller dots per page type ............... HOME_SECTIONS / PROJECT_SECTIONS below
//   - Social icons and links .................... SOCIALS below
//   - Colours, sizes, positions ................. the HUD variables at the top of style.css
// To add the HUD to a new page: put <script src="hud.js" defer></script> in its <head>
// (use ../hud.js for pages inside the projects folder).
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isProject = document.body.classList.contains('project-page');

  // scroller dots, in page order. 'top' = very top of the page; others are CSS selectors
  const HOME_SECTIONS = [
    { target: 'top',      label: 'Home' },
    { target: '#about',   label: 'About' },
    { target: '#work',    label: 'Work' },
    { target: '#contact', label: 'Contact' },
  ];
  const PROJECT_SECTIONS = [
    { target: 'top',        label: 'Top' },
    { target: '#overview',  label: 'Overview' },
    { target: '#gallery',   label: 'Gallery' },
    { target: '#contact',   label: 'Contact' },
  ];

  const HUD = {
    label: '[EST]',                 // text next to the time; '' to hide
    timeZone: 'America/Toronto',    // or undefined for each visitor's own time
    hour12: false,                  // true = 2:05:09 pm
    showSeconds: true,
    sections: isProject ? PROJECT_SECTIONS : HOME_SECTIONS,
  };

  // social icons (bottom right): add, remove or change links here
  const SOCIALS = [
    { label: 'X', href: 'https://x.com/justinnnluke',
      icon: 'https://cdn.simpleicons.org/x/E0FFF0' },
    { label: 'Instagram', href: 'https://www.instagram.com/justinnn.luke/',
      icon: 'https://cdn.simpleicons.org/instagram/E0FFF0' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/justinlukedesign/',
      icon: 'https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/linkedin.svg', extraClass: 'hud__social--linkedin' },
  ];

  function build() {
    if (document.querySelector('.hud')) return;      // already on the page, don't add a second one
    const socials = SOCIALS.map((s) =>
      `<a class="hud__social${s.extraClass ? ' ' + s.extraClass : ''}" href="${s.href}" target="_blank" rel="noopener" aria-label="${s.label}">` +
      `<img src="${s.icon}" alt=""></a>`).join('');
    document.body.insertAdjacentHTML('afterbegin', `
<!-- ===== HUD: built by hud.js. Edit it there, not here ===== -->
<div class="hud">
  <div class="hud__frame" aria-hidden="true">
    <span class="hud__corner hud__corner--tl"></span>
    <span class="hud__corner hud__corner--tr"></span>
    <span class="hud__corner hud__corner--bl"></span>
    <span class="hud__corner hud__corner--br"></span>
  </div>
  <div class="hud__ruler" aria-hidden="true"></div>
  <div class="hud__clock">
    <span class="hud__label"></span>
    <span class="hud__time">--:--:--</span>
  </div>
  <nav class="hud__socials" aria-label="Social links">${socials}</nav>
  <div class="hud__scroller" aria-label="Page sections">
    <div class="hud__track"><div class="hud__fill"></div></div>
  </div>
</div>`);
  }

  function start() {
    if (window.__hudStarted) return;          // never build the HUD twice
    window.__hudStarted = true;
    build();

    // --- clock ---
    const hudLabel = document.querySelector('.hud__label');
    const hudTime = document.querySelector('.hud__time');
    hudLabel.textContent = HUD.label;
    const timeFormat = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: HUD.showSeconds ? '2-digit' : undefined,
      hour12: HUD.hour12,
      timeZone: HUD.timeZone,
    });
    const tickClock = () => { hudTime.textContent = timeFormat.format(new Date()); };
    tickClock();
    setInterval(tickClock, 1000);

    // --- ruler + scroller ---
    const hudScroller = document.querySelector('.hud__scroller');
    const hudFill = hudScroller.querySelector('.hud__fill');
    const hudRuler = document.querySelector('.hud__ruler');

    const updateRulerScroll = () => {
      hudRuler?.style.setProperty('--ruler-scroll-offset', `${-window.scrollY}px`);
    };
    window.addEventListener('scroll', updateRulerScroll, { passive: true });
    updateRulerScroll();

    function scrollToTarget(target) {
      if (window.lenis && !reducedMotion) {           // the home page's smooth scroller, if it is running
        window.lenis.scrollTo(target === 'top' ? 0 : document.querySelector(target));
        return;
      }
      const behavior = reducedMotion ? 'auto' : 'smooth';
      if (target === 'top') { window.scrollTo({ top: 0, behavior }); return; }
      const el = document.querySelector(target);
      if (el) el.scrollIntoView({ behavior });
    }

    // only keep dots whose section exists on this page
    const sections = HUD.sections.filter((s) => s.target === 'top' || document.querySelector(s.target));
    const hudDots = sections.map((s) => {
      const a = document.createElement('a');
      a.className = 'hud__dot';
      a.href = s.target === 'top' ? '#' : s.target;
      a.setAttribute('aria-label', s.label);
      const span = document.createElement('span');
      span.className = 'hud__dot-label';
      span.textContent = s.label;
      a.appendChild(span);
      a.addEventListener('click', (e) => { e.preventDefault(); scrollToTarget(s.target); });
      hudScroller.appendChild(a);
      return a;
    });

    function updateHud() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      const mid = window.innerHeight * 0.5;

      // scroll position at which each dot becomes active (a section's top reaching the middle of the screen)
      const stops = sections.map((s) => {
        if (s.target === 'top') return 0;
        const el = document.querySelector(s.target);
        return el ? Math.max(0, el.getBoundingClientRect().top + y - mid) : 0;
      });
      const last = sections.length - 1;
      if (max > 0 && last > 0) stops[last] = Math.min(stops[last], max - 2);      // last dot = bottom of the page
      for (let i = 1; i < stops.length; i++) stops[i] = Math.max(stops[i], stops[i - 1] + 1);   // keep them in order

      // active dot = the last one whose stop we have passed (the first dot is active at the very top)
      let active = 0;
      stops.forEach((p, i) => { if (y >= p) active = i; });

      // the line fills from dot to dot, reaching each dot exactly when it lights up
      let progress = 0;
      if (last > 0) {
        if (y >= stops[last]) progress = 1;
        else {
          const seg = Math.min(last - 1, active);
          const span = stops[seg + 1] - stops[seg];
          progress = (seg + Math.min(1, Math.max(0, (y - stops[seg]) / span))) / last;
        }
      } else progress = max > 0 ? Math.min(1, y / max) : 0;
      hudFill.style.transform = `scaleY(${progress})`;
      hudDots.forEach((d, i) => d.classList.toggle('is-active', i === active));
    }
    window.addEventListener('scroll', updateHud, { passive: true });
    window.addEventListener('resize', updateHud);
    updateHud();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
