/* Explicit, keyboard-operable controls for the same 3D camera used by gestures. */
(function (root) {
  'use strict';
  const actions = {
    left: tree => tree.orbit(-0.18, 0), right: tree => tree.orbit(0.18, 0),
    up: tree => tree.orbit(0, 0.10), down: tree => tree.orbit(0, -0.10),
    in: tree => tree.zoom(-0.55), out: tree => tree.zoom(0.55), reset: tree => tree.reset()
  };
  function attach(group, getTree) {
    const buttons = Array.from(group.querySelectorAll('[data-camera-action]'));
    const handlers = buttons.map(button => {
      const handler = () => {
        const tree = getTree();
        if (tree && !tree.fallback && actions[button.dataset.cameraAction]) actions[button.dataset.cameraAction](tree);
      };
      button.addEventListener('click', handler); return handler;
    });
    return {
      update() { const tree = getTree(); group.hidden = !tree || !!tree.fallback; },
      destroy() { buttons.forEach((button, i) => button.removeEventListener('click', handlers[i])); }
    };
  }
  const api = { attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TreeViewControls = api;
})(typeof window !== 'undefined' ? window : globalThis);
