// lightbox.js: click a project image to see it bigger.
// Dark background, image centred, close with the X, the Esc key, or by clicking anywhere outside the image.
// Which images open: links inside .project__tile, every tile on the playground page (.pg__tile),
// and the local flyers on Event Marketing (.archive-video--file).
// Playground videos open too, with controls. They start muted (the speaker button in the controls turns sound on).
// Look: the "IMAGE VIEWER" block in style.css.
(() => {
  const SELECTOR = '.project__tile a, .pg__tile, .archive-video--file';
  let box, img, vid, closeBtn;

  function build() {
    box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Image viewer');
    box.innerHTML =
      '<button class="lightbox__close" type="button" aria-label="Close image">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>' +
      '</button><img class="lightbox__img" alt="">' +
      '<video class="lightbox__img lightbox__video" controls loop playsinline muted hidden></video>';
    document.body.appendChild(box);
    img = box.querySelector('img.lightbox__img');
    vid = box.querySelector('video.lightbox__img');
    closeBtn = box.querySelector('.lightbox__close');
    // clicking anywhere except the picture/video itself closes it (the X button counts as outside)
    box.addEventListener('click', (e) => { if (e.target !== img && e.target !== vid) close(); });
  }
  function open(src, alt, isVideo) {
    if (!box) build();
    img.hidden = isVideo;
    vid.hidden = !isVideo;
    if (isVideo) {
      img.removeAttribute('src');
      vid.muted = true;                                       // always starts muted
      vid.src = src;
      vid.play().catch(() => {});
    } else {
      img.src = src;
      img.alt = alt || '';
    }
    document.documentElement.style.overflow = 'hidden';     // stop the page scrolling behind it
    requestAnimationFrame(() => box.classList.add('is-open'));
    closeBtn.focus({ preventScroll: true });
  }
  function close() {
    if (!box) return;
    box.classList.remove('is-open');
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
    document.documentElement.style.overflow = '';
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest(SELECTOR);
    if (!el) return;
    e.preventDefault();
    if (el.tagName === 'A') { open(el.getAttribute('href'), el.querySelector('img')?.alt, false); return; }
    const media = el.querySelector('img, video');               // a playground tile
    if (!media) return;
    const isVideo = media.tagName === 'VIDEO';
    open(media.currentSrc || media.getAttribute('src'), media.getAttribute('alt') || media.getAttribute('aria-label'), isVideo);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();
