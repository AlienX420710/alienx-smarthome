// Lets an item marked data-drag-to be dropped on a place marked data-drop.
// Dropping only opens the review page at that address; it never saves anything.
(() => {
  let item = null;
  let over = null;
  const at = (event, selector) =>
    event.target instanceof Element ? event.target.closest(selector) : null;
  const mark = (place) => {
    if (place === over) return;
    over?.removeAttribute('data-drop-over');
    over = place;
    over?.setAttribute('data-drop-over', '');
  };
  /** The place under the pointer, unless the item is already there. */
  const place = (event) => {
    const found = item && at(event, '[data-drop]');
    return found && !found.contains(item) ? found : null;
  };

  document.addEventListener('dragstart', (event) => {
    item = at(event, '[data-drag-to]');
    if (item && event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  });
  document.addEventListener('dragover', (event) => {
    const found = place(event);
    mark(found);
    if (!found) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  });
  document.addEventListener('drop', (event) => {
    const found = place(event);
    if (!found) return;
    event.preventDefault();
    const review = item.dataset.dragTo + encodeURIComponent(found.dataset.drop);
    mark(null);
    item = null;
    location.assign(review);
  });
  document.addEventListener('dragend', () => {
    mark(null);
    item = null;
  });
})();
