// Runs every <form data-passkey="add|sign-in" data-options="/url">: asks the server for
// a challenge, asks the device for Face ID, a fingerprint or its PIN, then submits the
// signed answer as an ordinary form. The form stays hidden where that isn't possible.
(() => {
  const encode = (buffer) =>
    btoa(String.fromCharCode(...new Uint8Array(buffer)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replaceAll('=', '');
  const decode = (text) =>
    Uint8Array.from(
      atob(text.replaceAll('-', '+').replaceAll('_', '/')),
      (character) => character.charCodeAt(0),
    );
  const ids = (list) =>
    (list ?? []).map((item) => ({ ...item, id: decode(item.id) }));

  async function ask(add, options) {
    const publicKey = { ...options, challenge: decode(options.challenge) };
    if (add) {
      publicKey.user = { ...options.user, id: decode(options.user.id) };
      publicKey.excludeCredentials = ids(options.excludeCredentials);
    } else publicKey.allowCredentials = ids(options.allowCredentials);
    const made = await navigator.credentials[add ? 'create' : 'get']({
      publicKey,
    });
    const response = {};
    for (const name of [
      'clientDataJSON',
      'attestationObject',
      'authenticatorData',
      'signature',
      'userHandle',
    ])
      // A new passkey's extra fields are left out: only the attestation is checked.
      if (made.response[name] && !(add && name === 'authenticatorData'))
        response[name] = encode(made.response[name]);
    if (add) response.transports = made.response.getTransports?.() ?? [];
    return JSON.stringify({
      id: made.id,
      rawId: encode(made.rawId),
      type: made.type,
      clientExtensionResults: {},
      response,
    });
  }

  function explain(error, add) {
    if (error?.name === 'NotAllowedError' || error?.name === 'AbortError')
      return add
        ? 'Nothing was set up. You can try again any time.'
        : 'That was cancelled. Try again, or use an emailed code.';
    if (error?.name === 'InvalidStateError')
      return 'This device is already set up.';
    return add
      ? 'That didn’t work. Please wait a minute and try again.'
      : 'That didn’t work. Please use an emailed code instead.';
  }

  if (!window.PublicKeyCredential || !navigator.credentials) return;
  for (const form of document.querySelectorAll('form[data-passkey]')) {
    const add = form.dataset.passkey === 'add';
    const button = form.querySelector('button');
    const status = form.querySelector('[role="status"]');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = '';
      try {
        const answer = await fetch(form.dataset.options, {
          method: 'POST',
          body: new URLSearchParams({ purpose: form.dataset.passkey }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!answer.ok || answer.redirected) throw new Error('No challenge');
        form.elements.response.value = await ask(add, await answer.json());
        form.submit();
      } catch (error) {
        status.textContent = explain(error, add);
        button.disabled = false;
      }
    });
    // Going back to this page must not leave the button switched off.
    window.addEventListener('pageshow', () => (button.disabled = false));
    form.hidden = false;
  }
})();
