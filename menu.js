// menu.js: phone-only burger menu with a full-screen overlay (loaded on every page).
// It reads the links from the nav automatically, so adding a nav link adds it here too.
// Look and size: the "MOBILE MENU" block in style.css. Above 700px wide none of this shows.
(() => {
  const nav = document.querySelector('.nav');
  if (!nav) return;

  const brand = nav.querySelector('.nav__brand');
  const links = [...nav.querySelectorAll('.nav__link')];
  const items = [];
  if (brand) items.push({ href: brand.getAttribute('href'), text: 'Home' });
  links.forEach((a) => items.push({ href: a.getAttribute('href'), text: a.textContent.trim() }));

  // burger button (two lines that turn into an X)
  const btn = document.createElement('button');
  btn.className = 'nav__toggle';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span></span><span></span>';
  nav.appendChild(btn);

    // light / dark switch
  const sw = document.createElement('button');
  sw.className = 'theme-toggle';
  sw.type = 'button';
  sw.innerHTML = '<span class="theme-toggle__track"></span><span class="theme-toggle__label"></span>';
  const label = sw.querySelector('.theme-toggle__label');
  const setLight = (on) => {
    document.documentElement.classList.toggle('light', on);
    sw.dataset.on = on;
    label.textContent = on ? 'Light mode' : 'Dark mode';      // shows the mode you're in
    sw.setAttribute('aria-label', on ? 'Light mode, switch to dark' : 'Dark mode, switch to light');
    try { localStorage.setItem('theme', on ? 'light' : 'dark'); } catch {}
  };
  let saved;
  try { saved = localStorage.getItem('theme'); } catch {}
  setLight(saved === 'light');
  sw.addEventListener('click', () => {
    const on = !document.documentElement.classList.contains('light');
    // browsers without view transitions, and reduced-motion visitors, switch instantly
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) setLight(on);
    else document.startViewTransition(() => setLight(on));
  });
  nav.insertBefore(sw, btn);
  // the links start just right of the name, whatever its width (the switch sits on the right: .theme-toggle in style.css)
  if (brand) {
    const place = () => { nav.style.setProperty('--nav-brand-right', (brand.offsetLeft + brand.offsetWidth) + 'px'); };
    new ResizeObserver(place).observe(brand);
    window.addEventListener('resize', place);
    place();
  }

  // full-screen overlay: links on top, small contact info at the bottom (edit the text/links here)
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('aria-hidden', 'true');
  menu.innerHTML =
    '<div class="menu__links">' +
      items.map((i) => `<a href="${i.href}">${i.text}</a>`).join('') +
    '</div>' +
    '<div class="menu__info">' +
      '<div><span>General inquiries</span><a href="mailto:justin95luke@gmail.com">justin95luke@gmail.com</a></div>' +
      '<div><a href="https://x.com/justinnnluke" target="_blank" rel="noopener">X</a>' +
        '<a href="https://instagram.com/justinnn.luke" target="_blank" rel="noopener">Instagram</a>' +
        '<a href="https://www.linkedin.com/in/justinlukedesign/" target="_blank" rel="noopener">LinkedIn</a></div>' +
      '<div><span>&copy; Justin Luke 2026</span></div>' +
    '</div>';
  document.body.appendChild(menu);

  const root = document.documentElement;
  function setOpen(open) {
    root.classList.toggle('menu-open', open);
    menu.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
  }
  btn.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });   // tapping a link closes it
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  window.matchMedia('(min-width: 701px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
})();
