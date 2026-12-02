export function desktopLayout(root, signal, setup) {
  const media = matchMedia('(min-width: 1051px)');
  let restore = [];
  function apply() {
    for (const undo of restore.reverse()) undo();
    restore = [];
    root.classList.toggle('desktop-layout', media.matches);
    if (!media.matches) return;
    setup({
      move(node, parent, before = null) {
        const marker = document.createComment('');
        node.before(marker);
        parent.insertBefore(node, before);
        restore.push(() => marker.replaceWith(node));
      },
      insert(parent, html, before = null) {
        const template = document.createElement('template');
        template.innerHTML = html;
        const node = template.content.firstElementChild;
        parent.insertBefore(node, before);
        restore.push(() => node.remove());
        return node;
      }
    });
  }
  apply();
  media.addEventListener('change', apply, {signal});
}
