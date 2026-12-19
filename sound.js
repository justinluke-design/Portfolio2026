/* sound.js: the "sound" switch above the Signal Drift (YouTube) and Touch Echo (Vimeo) videos.
   The videos start muted. Clicking the switch turns their sound on / off.
   (The Instagram reel on Pucker Up can't be controlled from outside, so it has no switch.) */
(() => {
  const send = (frame, msg) => frame.contentWindow && frame.contentWindow.postMessage(JSON.stringify(msg), '*');
  const isYT = (f) => /youtube\.com/.test(f.src);

  document.querySelectorAll('.k-video__wrap').forEach((wrap) => {
    const btn = wrap.querySelector('.k-sound');
    const frame = wrap.querySelector('iframe');
    if (!btn || !frame) return;

    // YouTube: also switch captions off once the player is ready
    frame.addEventListener('load', () => {
      if (!isYT(frame)) return;
      send(frame, { event: 'listening', id: 1, channel: 'widget' });
      [300, 1200, 3000].forEach((ms) => setTimeout(() =>
        send(frame, { event: 'command', func: 'unloadModule', args: ['captions'] }), ms));
    });

    let on = false;
    btn.addEventListener('click', () => {
      on = !on;
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Turn video sound off' : 'Turn video sound on');
      if (isYT(frame)) {
        send(frame, { event: 'command', func: on ? 'unMute' : 'mute', args: [] });
        if (on) send(frame, { event: 'command', func: 'setVolume', args: [100] });
      } else {                                           // Vimeo
        send(frame, { method: 'setMuted', value: !on });
        if (on) send(frame, { method: 'setVolume', value: 1 });
      }
    });
  });
})();
