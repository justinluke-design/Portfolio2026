// cursor.js: custom cursor, a crosshair (two rings and a cross, drawn in style.css).
// Look (size, colour, line width, hover size, inner ring, line length): the --cursor-* variables in style.css.
// Not shown on touch screens. Remove the <script src="...cursor.js"> line to turn it off.
(() => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;   // phones/tablets: skip

  const dot = document.createElement('div');
  dot.className = 'cursor';
  document.body.appendChild(dot);
  document.documentElement.classList.add('has-cursor');      // hides the normal arrow (see style.css)

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = reduced ? 1 : 0.9;      // 1 = sticks to the mouse, lower = lazier trail
  let x = -100, y = -100, tx = x, ty = y;

  window.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; dot.classList.add('is-on'); }, { passive: true });
  document.addEventListener('pointerleave', () => dot.classList.remove('is-on'));
  window.addEventListener('pointerdown', () => dot.classList.add('is-down'));
  window.addEventListener('pointerup', () => dot.classList.remove('is-down'));
  // grows over anything clickable
  document.addEventListener('pointerover', (e) => {
    dot.classList.toggle('is-link', !!e.target.closest('a, button, .card, [role="button"]'));
  });

  (function loop() {
    x += (tx - x) * EASE;
    y += (ty - y) * EASE;
    dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    requestAnimationFrame(loop);
  })();
})();
