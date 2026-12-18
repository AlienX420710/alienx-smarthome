(() => {
  // Marks configured elements active while they cross the viewport's centre on
  // touch devices that allow motion. Sites supply selectors and preference names.
  let config;
  try {
    config = JSON.parse(document.currentScript?.dataset.activation || 'null');
  } catch {
    return;
  }
  if (
    !config ||
    typeof config.selector !== 'string' ||
    typeof config.activeClass !== 'string' ||
    typeof config.media !== 'string' ||
    !(config.inset >= 0 && config.inset < 0.5)
  )
    return;
  const bound = (window.__viewportActivationBound ??= new Set());
  const identity = config.selector + '|' + config.activeClass;
  if (bound.has(identity)) return;
  bound.add(identity);
  const media = window.matchMedia(config.media);
  let observer;

  const observe = () => {
    observer?.disconnect();
    const elements = document.querySelectorAll(config.selector);
    elements.forEach((element) => element.classList.remove(config.activeClass));
    if (
      !media.matches ||
      (config.motion?.attribute &&
        document.documentElement.getAttribute(config.motion.attribute) ===
          'off')
    )
      return;
    const margin = Math.round(window.innerHeight * config.inset);
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          entry.target.classList.toggle(
            config.activeClass,
            entry.isIntersecting,
          );
      },
      { rootMargin: `-${margin}px 0px -${margin}px 0px` },
    );
    elements.forEach((element) => observer.observe(element));
  };

  observe();
  media.addEventListener('change', observe);
  if (config.motion?.event)
    document.addEventListener(config.motion.event, observe);
  document.addEventListener('astro:page-load', observe);
  document.addEventListener('astro:before-swap', () => observer?.disconnect());
  window.addEventListener('resize', observe);
})();
