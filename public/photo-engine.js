// Phone photos are several megabytes and can carry the place they were taken.
// Redrawing one here makes it small enough to send and leaves that behind.
(() => {
  const input = document.querySelector('input[data-shrink-photo]');
  const button = input?.form?.querySelector('button[type="submit"]');
  const status = document.getElementById(input?.dataset.shrinkPhoto ?? '');
  if (!input || !button || !status) return;
  const LIMIT = 500 * 1024;
  let latest = 0;

  const encode = (canvas, quality) =>
    new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

  async function shrink(file) {
    const picture = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    });
    try {
      for (const longest of [2000, 1600, 1200]) {
        const scale = Math.min(
          1,
          longest / Math.max(picture.width, picture.height),
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(picture.width * scale));
        canvas.height = Math.max(1, Math.round(picture.height * scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(picture, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.85, 0.7, 0.55]) {
          const blob = await encode(canvas, quality);
          if (blob?.type === 'image/jpeg' && blob.size <= LIMIT) return blob;
        }
      }
    } finally {
      picture.close();
    }
    throw new Error('Still too large');
  }

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    const turn = ++latest;
    button.disabled = false;
    status.textContent = '';
    if (!file) return;
    button.disabled = true;
    status.textContent = 'Getting your photo ready…';
    try {
      const blob = await shrink(file);
      if (turn !== latest) return;
      const files = new DataTransfer();
      files.items.add(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
      input.files = files.files;
      status.textContent = 'Your photo is ready.';
    } catch {
      if (turn !== latest) return;
      input.value = '';
      status.textContent =
        'That photo couldn’t be opened. Please try another one.';
    }
    if (turn === latest) button.disabled = false;
  });
})();
