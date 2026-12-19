// lightbox.js: click a project image to see it bigger.
// Dark background, image centred, close with the X, the Esc key, or by clicking anywhere outside the image.
// Which images open: links inside .project__tile (change the selector below to add more).
// Look: the "IMAGE VIEWER" block in style.css.
(() => {
  const SELECTOR = '.project__tile a';
  let box, img, closeBtn;

  function build() {
    box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Image viewer');
    box.innerHTML =
      '<button class="lightbox__close" type="button" aria-label="Close image">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>' +
      '</button><img class="lightbox__img" alt="">';
    document.body.appendChild(box);
    img = box.querySelector('.lightbox__img');
    closeBtn = box.querySelector('.lightbox__close');
    // clicking anywhere except the picture itself closes it (the X button counts as outside)
    box.addEventListener('click', (e) => { if (e.target !== img) close(); });
  }
  function open(src, alt) {
    if (!box) build();
    img.src = src;
    img.alt = alt || '';
    document.documentElement.style.overflow = 'hidden';     // stop the page scrolling behind it
    requestAnimationFrame(() => box.classList.add('is-open'));
    closeBtn.focus({ preventScroll: true });
  }
  function close() {
    if (!box) return;
    box.classList.remove('is-open');
    document.documentElement.style.overflow = '';
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest(SELECTOR);
    if (!a) return;
    e.preventDefault();
    open(a.getAttribute('href'), a.querySelector('img')?.alt);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();
