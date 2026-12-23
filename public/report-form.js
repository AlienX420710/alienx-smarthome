// Imported, not listed as separate tags: the client router starts a page's
// scripts all at once, so tags alone do not guarantee this order.
import './confirmation-engine.js';
import './form-client-engine.js';

(() => {
  function initializeReport() {
    const form = document.querySelector('#report-form');
    if (!form) return;
    const button = form.querySelector('#submit-button');
    window.createSiteFormClient({
      form,
      button,
      label: form.querySelector('[data-button-label]'),
      status: form.querySelector('#form-status'),
      fields: ['message', 'page', 'device', 'name', 'email'],
      destination: '/status/report/sent/',
      timeoutMs: 30000,
      resetChallenge: () => window.__alienxTurnstileReset?.(),
      renewRetry: () => {
        delete form.dataset.inquiryId;
      },
      renewAcceptedRetry: () => {
        delete form.dataset.inquiryId;
      },
      failureMessage: 'We could not send your report. Please try again.',
      timeoutMessage:
        'The request timed out. Please complete the security check and try again.',
      responseError: (body) =>
        typeof body.error === 'string' ? body.error : '',
      prepare: (formData, { fieldError }) => {
        const value = (field) => String(formData.get(field) ?? '').trim();
        const message = value('message');
        const name = value('name');
        const email = value('email');
        const problems = [
          [
            'message',
            message.length < 10 || message.length > 4000,
            'Please say a little more about what happened.',
          ],
          [
            'name',
            name.length < 2 || name.length > 100,
            'Please enter your name.',
          ],
          [
            'email',
            email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
            'Please enter a valid email address.',
          ],
        ].filter(([, invalid]) => invalid);
        for (const [field, , text] of problems) fieldError(field, text);
        if (problems.length) {
          form.elements.namedItem(problems[0][0]).focus();
          return;
        }
        return {
          url: '/api/inquiry',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': (form.dataset.inquiryId ??= crypto.randomUUID()),
          },
          body: JSON.stringify({
            kind: 'report',
            name,
            email,
            page: value('page'),
            device: value('device'),
            message,
            faxNumber: value('inquiryReference'),
            website: String(formData.get('website') ?? ''),
          }),
        };
      },
    });
    // It starts disabled: an earlier press would send the raw form instead.
    button.disabled = false;
  }
  window.bindSiteFormInitializer('report', initializeReport);
})();
