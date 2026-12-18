(() => {
  if (window.__sharedNavigationBound) return;
  window.__sharedNavigationBound = true;
  let cleanup = () => {};

  const bind = () => {
    cleanup();
    const rail = document.querySelector('header .internal-links');
    if (!rail) return;
    const current = rail.querySelector('[aria-current="page"]');
    let disposed = false;
    // Expose clipped rail edges so site styles can hint at more links.
    const edges = () => {
      if (disposed) return;
      const hidden = rail.scrollWidth - rail.clientWidth;
      const tokens = [];
      if (hidden > 1) {
        if (rail.scrollLeft > 1) tokens.push('start');
        if (rail.scrollLeft < hidden - 1) tokens.push('end');
      }
      if (tokens.length) rail.setAttribute('data-overflow', tokens.join(' '));
      else rail.removeAttribute('data-overflow');
    };
    // Reveal only after layout/lifecycle changes, never in response to scrolling.
    const observer = new IntersectionObserver(
      (entries) => {
        observer.disconnect();
        if (disposed) return;
        for (const entry of entries) {
          if (entry.intersectionRatio >= 1 || !entry.rootBounds) continue;
          const item = entry.boundingClientRect;
          const container = entry.rootBounds;
          rail.scrollBy({
            left:
              item.left - container.left - (container.width - item.width) / 2,
            behavior: 'auto',
          });
        }
        edges();
      },
      { root: rail, rootMargin: '0px -4px', threshold: 1 },
    );
    const reveal = () => {
      if (disposed) return;
      edges();
      if (!current) return;
      observer.disconnect();
      observer.observe(current);
    };
    const resize = new ResizeObserver(reveal);
    resize.observe(rail);
    rail.addEventListener('scroll', edges, { passive: true });
    document.fonts.ready.then(reveal);
    document.fonts.addEventListener('loadingdone', reveal);
    cleanup = () => {
      disposed = true;
      observer.disconnect();
      resize.disconnect();
      rail.removeEventListener('scroll', edges);
      document.fonts.removeEventListener('loadingdone', reveal);
    };
    reveal();
  };

  document.addEventListener('astro:before-swap', () => cleanup());
  document.addEventListener('astro:page-load', bind);
  window.addEventListener('pageshow', bind);
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest('[data-command-trigger]');
    if (!trigger) return;
    // Safari pointer activation does not focus buttons. Retain a real opener.
    trigger.focus({ preventScroll: true });
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'k',
        metaKey: true,
        ctrlKey: true,
      }),
    );
  });
  bind();
})();
