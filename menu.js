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
