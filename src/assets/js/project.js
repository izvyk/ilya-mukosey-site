// Project page viewer: shows one slide (or the text view) at a time, addressed by the URL hash
// (#s2-4 = section 2, item 4; #info = text). Arrows are plain links, so this script only adds
// state, embeds on demand, captions, and wheel / keyboard / swipe navigation.
(() => {
  const WHEEL_PAUSE_MS = 350; // one flip per wheel gesture, as a trackpad sends many events
  const WHEEL_MIN_DELTA = 4; // ignore the tail of a gesture
  const SWIPE_MIN_PX = 50;
  const SWIPE_RATIO = 1.5; // horizontal over vertical movement, so scrolling is not a swipe

  const root = document.querySelector('.project');
  if (!root) return;
  const views = [...root.querySelectorAll('.slide, .info')];
  const menu = [...root.querySelectorAll('.project-sections a')];
  const caption = document.querySelector('[data-caption-target]');
  const counter = document.querySelector('[data-counter-target]');
  const total = Number(root.dataset.total);
  let current = null;

  const byId = id => views.find(view => view.id === id);

  function show(id) {
    const view = byId(id) || byId(root.dataset.start) || views[0];
    if (!view || view === current) return;
    current?.classList.remove('is-current');
    view.classList.add('is-current');
    current = view;
    root.classList.toggle('shows-info', view.id === 'info');

    // Load this slide's image now and the next one in the background, so flipping feels instant.
    const nextId = view.querySelector(':scope > .slide-nav.next')?.getAttribute('href')?.slice(1);
    for (const img of [view.querySelector('img'), byId(nextId)?.querySelector('img')]) {
      if (img?.loading === 'lazy') img.loading = 'eager';
    }

    const frame = view.querySelector('iframe[data-src]');
    if (frame && !frame.src) frame.src = frame.dataset.src;
    // Stop videos that keep playing in slides we left.
    for (const other of root.querySelectorAll('.slide-embed:not(.is-current) iframe[src]')) other.removeAttribute('src');

    for (const link of menu) {
      const active = link.dataset.section === view.dataset.section;
      link.classList.toggle('is-current', active);
      if (active) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    }
    if (caption) caption.textContent = view.dataset.caption ? ' / ' + view.dataset.caption : '';
    if (counter) counter.textContent = `${view.dataset.position}/${total}`;
  }

  const go = (direction, replace = true) => {
    const link = current?.querySelector(`:scope > .slide-nav.${direction}`);
    if (!link) return;
    const hash = link.getAttribute('href');
    if (replace) location.replace(hash); else location.hash = hash;
  };

  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(location.hash.slice(1));
  root.classList.add('is-ready');

  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft') go('prev', false);
    else if (event.key === 'ArrowRight') go('next', false);
  });

  // Wheel flips slides, as on the legacy site, but not while reading the text view, and only when
  // the page is the fixed viewer (site.scss hides the body overflow); otherwise the wheel scrolls.
  const isViewer = () => getComputedStyle(document.body).overflow === 'hidden';
  let wheelLock = 0;
  root.querySelector('.viewer').addEventListener('wheel', event => {
    if (current?.id === 'info' || !isViewer() || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    event.preventDefault();
    const now = Date.now();
    if (now < wheelLock || Math.abs(event.deltaY) < WHEEL_MIN_DELTA) return;
    wheelLock = now + WHEEL_PAUSE_MS;
    go(event.deltaY > 0 ? 'next' : 'prev');
  }, { passive: false });

  let touch = null;
  root.addEventListener('touchstart', event => {
    if (event.touches.length === 1) touch = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { passive: true });
  root.addEventListener('touchend', event => {
    if (!touch || current?.id === 'info') return;
    const dx = event.changedTouches[0].clientX - touch.x;
    const dy = event.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > SWIPE_RATIO * Math.abs(dy)) go(dx < 0 ? 'next' : 'prev', false);
  }, { passive: true });
})();
