// Reorders a group of tiles and lets the browser carry each one to its new
// place (View Transitions). Without that support, or with motion off, the
// tiles simply change places.
export function shuffled(items, random = Math.random) {
  if (items.length < 2) return [...items];
  // A different tile always takes the first, largest place.
  const [first, ...rest] = items;
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  rest.splice(1 + Math.floor(random() * rest.length), 0, first);
  return rest;
}

function initializeShuffle() {
  for (const button of document.querySelectorAll('[data-tile-shuffle]')) {
    const group = document.getElementById(button.dataset.tileShuffle);
    if (!group || button.dataset.bound) continue;
    button.dataset.bound = 'true';
    button.addEventListener('click', () => {
      const tiles = [...group.children];
      const reorder = () => group.append(...shuffled(tiles));
      const saved = document.documentElement.getAttribute(
        button.dataset.motionAttribute,
      );
      const still =
        saved === 'off' ||
        (saved !== 'on' &&
          matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (still || !document.startViewTransition) return reorder();
      // Names exist only while the tiles move, so page changes ignore them.
      tiles.forEach((tile, index) => {
        tile.style.viewTransitionName = `tile-${index}`;
        tile.style.viewTransitionClass = 'tile';
      });
      const transition = document.startViewTransition(reorder);
      const clear = () => {
        for (const tile of tiles) tile.style.viewTransitionName = '';
      };
      transition.finished.then(clear, clear);
    });
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('astro:page-load', initializeShuffle);
  initializeShuffle();
}
