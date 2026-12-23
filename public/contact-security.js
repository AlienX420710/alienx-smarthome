// Imported, not listed as separate tags: the client router starts a page's
// scripts all at once, so tags alone do not guarantee this order.
import './turnstile-engine.js';

(() => {
  if (window.__alienxContactSecurityBound) return;
  window.__alienxContactSecurityBound = true;
  const widget = window.createSiteTurnstile('#alienx-turnstile', (next) => ({
    action: 'contact',
    size: next.getBoundingClientRect().width < 300 ? 'compact' : 'flexible',
    theme: document.documentElement.dataset.alienxTheme || 'auto',
    'response-field-name': 'website',
    callback: () => {
      next.dataset.state = 'success';
    },
    'expired-callback': () => {
      next.dataset.state = 'expired';
    },
    'error-callback': () => {
      next.dataset.state = 'error';
    },
  }));
  window.__alienxTurnstileReset = widget.reset;
  window.alienxTurnstileLoad = widget.render;
  if (window.turnstile) widget.render();
  else {
    const script = document.createElement('script');
    script.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=alienxTurnstileLoad';
    script.async = true;
    document.head.appendChild(script);
  }
})();
