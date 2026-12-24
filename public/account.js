// Shows who is signed in. AlienX Orders keeps the only session; this page asks
// it for a name and never sees a password, cookie or order. For the owner it also
// shows this site's alerts, once Orders says this account may have them.
export function accountState(payload) {
  if (payload?.signedIn === false) return { signedIn: false };
  if (payload?.signedIn === true && typeof payload.name === 'string')
    return { signedIn: true, name: payload.name.trim().slice(0, 80) };
  throw new Error('Unexpected account answer');
}

let lifecycle;
export async function initializeAccount() {
  lifecycle?.abort();
  const root = document.querySelector('[data-account]');
  if (!root) return;
  let config;
  try {
    config = JSON.parse(root.dataset.account);
  } catch {
    return;
  }
  lifecycle = new AbortController();
  const { signal } = lifecycle;
  const find = (name) => root.querySelector(`[data-account-${name}]`);
  const ask = async (url, method) => {
    const response = await fetch(url, {
      method,
      credentials: 'include',
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) throw new Error('No account answer');
    return accountState(await response.json());
  };
  const show = (state, message = '') => {
    find('in').hidden = !state.signedIn;
    find('out').hidden = state.signedIn;
    root.dataset.state = state.signedIn ? 'in' : 'out';
    find('title').textContent = !state.signedIn
      ? config.signIn
      : state.name
        ? `${config.greeting} ${state.name}`
        : config.noName;
    find('message').textContent = message;
    if (!state.signedIn) root.querySelector('[data-push]')?.remove();
  };
  const alerts = async () => {
    const template = find('alerts');
    if (!template || !config.alerts || root.querySelector('[data-push]'))
      return;
    try {
      const response = await fetch(config.alerts, {
        credentials: 'include',
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      });
      const { available, key } = await response.json();
      if (available !== true || typeof key !== 'string') return;
      const section = template.content.firstElementChild.cloneNode(true);
      const push = JSON.parse(section.dataset.push);
      section.dataset.push = JSON.stringify({ ...push, key });
      template.after(section);
      document.dispatchEvent(new Event('push:check'));
    } catch {
      // The account works without alerts, so nothing is said.
    }
  };
  const check = async () => {
    try {
      const state = await ask(config.session, 'GET');
      show(state);
      if (state.signedIn) void alerts();
    } catch {
      if (signal.aborted) return;
      show({ signedIn: false }, config.unavailable);
      root.dataset.state = 'unavailable';
    }
  };
  const end = find('end');
  end.addEventListener(
    'click',
    async () => {
      end.disabled = true;
      try {
        show(await ask(config.end, 'POST'), config.signedOut);
        find('title').focus();
      } catch {
        if (!signal.aborted) find('message').textContent = config.endFailed;
      } finally {
        end.disabled = false;
      }
    },
    { signal },
  );
  // Coming back with the Back button can show a page saved before signing in.
  addEventListener('pageshow', (event) => event.persisted && void check(), {
    signal,
  });
  await check();
}

if (typeof document !== 'undefined') {
  document.addEventListener('astro:before-swap', () => lifecycle?.abort());
  document.addEventListener('astro:page-load', initializeAccount);
  if (document.readyState !== 'loading') void initializeAccount();
}
