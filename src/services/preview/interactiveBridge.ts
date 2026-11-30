/**
 * Visual element inspector and inline-edit scripts injected into preview sandboxes.
 * Inspired by builder-headless-core for enhanced interactive UI building.
 */

export interface SelectedElementInfo {
  tag: string;
  classes: string;
  text: string;
  id: string;
}

export type PreviewBridgeMessage =
  | { type: 'builder-select'; el: SelectedElementInfo }
  | { type: 'builder-text-edit'; from: string; to: string }
  | { type: 'builder-console'; level: string; args: string[] }
  | { type: 'preview-error'; error: string };

export const PREVIEW_INTERACTIVE_CSS = `
.__builder-hover {
  outline: 2px dashed #00e5ff !important;
  outline-offset: 2px;
  cursor: crosshair !important;
}
.__builder-selected {
  outline: 2px solid #00e5ff !important;
  outline-offset: 2px;
  box-shadow: 0 0 0 4px rgba(0,229,255,0.2) !important;
}
`;

export const PREVIEW_INTERACTIVE_SCRIPT = `
(function() {
  var hovered = null;
  var selected = null;
  var inspectorActive = false;
  var textEditActive = false;

  window.addEventListener('message', function(ev) {
    if (!ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'toggle-inspector') {
      inspectorActive = !!ev.data.active;
      if (!inspectorActive && hovered) hovered.classList.remove('__builder-hover');
      if (!inspectorActive && selected) selected.classList.remove('__builder-selected');
    }
    if (ev.data.type === 'toggle-text-edit') {
      textEditActive = !!ev.data.active;
    }
  });

  function describe(el) {
    return {
      tag: el.tagName.toLowerCase(),
      classes: (el.className && typeof el.className === 'string') ? el.className : '',
      text: (el.innerText || '').slice(0, 120),
      id: el.id || '',
    };
  }

  document.addEventListener('mouseover', function(e) {
    if (!inspectorActive) return;
    if (hovered) hovered.classList.remove('__builder-hover');
    hovered = e.target;
    if (hovered && hovered.id !== 'root' && hovered !== document.body) {
      hovered.classList.add('__builder-hover');
    }
  }, true);

  document.addEventListener('mouseout', function() {
    if (!inspectorActive) return;
    if (hovered) hovered.classList.remove('__builder-hover');
  }, true);

  document.addEventListener('click', function(e) {
    if (!inspectorActive) return;
    e.preventDefault();
    e.stopPropagation();
    if (selected) selected.classList.remove('__builder-selected');
    selected = e.target;
    selected.classList.add('__builder-selected');
    parent.postMessage({ type: 'builder-select', el: describe(selected) }, '*');
  }, true);

  // Inline text editing
  document.addEventListener('dblclick', function(e) {
    if (!textEditActive) return;
    var el = e.target;
    if (!el || el.children.length > 0) return;
    e.preventDefault();
    var original = el.innerText;
    el.setAttribute('contenteditable', 'true');
    el.focus();
    function commit() {
      el.removeAttribute('contenteditable');
      el.removeEventListener('blur', commit);
      var next = el.innerText;
      if (next !== original) {
        parent.postMessage({ type: 'builder-text-edit', from: original, to: next }, '*');
      }
    }
    el.addEventListener('blur', commit);
  }, true);
})();
`;
