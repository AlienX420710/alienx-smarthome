// Runs every <section data-push='{"key":"…","worker":"…","save":"…","remove":"…",
// "test":"…"}'>: turns push notifications on or off for this browser. They come back
// by themselves after a new sign-in, unless they were turned off here on purpose. A
// hidden section waits; show it and send the document a "push:check" event to start.
(() => {
  const OFF = 'push-off';
  const choice = {
    get off() {
      try {
        return localStorage.getItem(OFF) === '1';
      } catch {
        return false;
      }
    },
    set off(value) {
      try {
        if (value) localStorage.setItem(OFF, '1');
        else localStorage.removeItem(OFF);
      } catch {
        // Storage is blocked, so there is nothing to remember.
      }
    },
  };
  const bytes = (key) =>
    Uint8Array.from(
      atob(key.replaceAll('-', '+').replaceAll('_', '/')),
      (character) => character.charCodeAt(0),
    );
  const same = (buffer, key) => {
    const [a, b] = [new Uint8Array(buffer ?? []), bytes(key)];
    return a.length === b.length && a.every((byte, index) => byte === b[index]);
  };

  async function send(url, fields) {
    const answer = await fetch(url, {
      method: 'POST',
      // The sign-in may belong to another site of the same owner.
      credentials: 'include',
      body: new URLSearchParams(fields),
      signal: AbortSignal.timeout(15_000),
    });
    // A redirect means signed out, or too many tries.
    if (!answer.ok || answer.redirected) throw new Error('Not saved');
    return answer.json();
  }

  async function start(root) {
    root.dataset.state = 'checking';
    const config = JSON.parse(root.dataset.push);
    const find = (name) => root.querySelector(`[data-push-${name}]`);
    const [on, off, test] = ['on', 'off', 'test'].map(find);
    const status = root.querySelector('[role="status"]');
    const show = (active, message) => {
      on.hidden = active;
      off.hidden = test.hidden = !active;
      status.textContent = message;
      root.dataset.state = active ? 'on' : 'off';
    };
    // Only the person can undo this, in their settings, so no button is offered.
    const blocked = () => {
      show(
        false,
        'Notifications are blocked for this site. Allow them in your phone or browser settings, then reload this page.',
      );
      on.hidden = true;
    };
    const apple =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const installed =
      matchMedia('(display-mode: standalone)').matches ||
      navigator.standalone === true;
    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      // iPhone and iPad allow notifications only from the Home Screen.
      if (apple && !installed) find('install').hidden = false;
      else
        status.textContent = 'This browser can’t show notifications from here.';
      root.dataset.state = 'unavailable';
      return;
    }
    let registration;
    let subscription;

    async function save() {
      if (
        subscription &&
        !same(subscription.options?.applicationServerKey, config.key)
      ) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: bytes(config.key),
      });
      await send(config.save, { subscription: JSON.stringify(subscription) });
      choice.off = false;
      show(true, 'On for this device.');
    }
    const press = (button, work) =>
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          await work();
        } catch {
          status.textContent =
            'That didn’t work. Please wait a minute and try again.';
        } finally {
          button.disabled = false;
        }
      });

    press(on, async () => {
      // Asked first: iPhone allows the question only straight after a tap.
      const answer = await Notification.requestPermission();
      if (answer === 'denied') return blocked();
      if (answer !== 'granted')
        return show(false, 'Choose Allow when asked, to turn them on.');
      status.textContent = 'Turning on…';
      await ready;
      await save();
      off.focus();
    });
    press(off, async () => {
      await send(config.remove, { endpoint: subscription.endpoint });
      await subscription.unsubscribe();
      subscription = null;
      choice.off = true;
      show(false, 'Off for this device.');
      on.focus();
    });
    press(test, async () => {
      const { sent } = await send(config.test, {
        endpoint: subscription.endpoint,
      });
      status.textContent = sent
        ? 'Sent. It can take a few seconds to show up.'
        : 'This device couldn’t be reached. Turn notifications off and on again.';
    });

    const ready = (async () => {
      registration = await navigator.serviceWorker.register(config.worker);
      await navigator.serviceWorker.ready;
      subscription = await registration.pushManager.getSubscription();
    })();
    try {
      await ready;
      if (Notification.permission === 'denied') return blocked();
      if (Notification.permission === 'granted' && !choice.off) await save();
      else show(false, 'Off for this device.');
    } catch {
      show(false, 'Off for this device.');
    }
  }

  const run = () => {
    for (const root of document.querySelectorAll(
      '[data-push]:not([hidden], [data-state])',
    ))
      void start(root);
  };
  document.addEventListener('push:check', run);
  document.addEventListener('astro:page-load', run);
  run();
})();
