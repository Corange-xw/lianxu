(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LianxuGroupFlow = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const T = globalThis.LianxuT || require('./i18n.js');
  function create(dialog, { save, refresh, toast }) {
    let drag = null, timer = 0, frame = 0, saving = false, suppressClick = 0;
    const items = parent => Array.from(parent.children).filter(el => el.matches('[data-flow-item]'));
    function clearMarks() { dialog.querySelectorAll('.drop-before,.drop-after').forEach(el => el.classList.remove('drop-before', 'drop-after')); }
    function reset() {
      clearTimeout(timer); cancelAnimationFrame(frame); clearMarks();
      if (drag) {
        drag.item.classList.remove('flow-dragging');
        if (drag.ghost) drag.ghost.remove();
        try { if (drag.handle.hasPointerCapture(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId); } catch (_) { /* A cancelled pointer may already be released. */ }
      }
      drag = null; dialog.classList.remove('flow-is-dragging');
    }
    function locate() {
      if (!drag || !drag.active) return;
      clearMarks(); const others = items(drag.parent).filter(el => el !== drag.item);
      const before = others.find(el => { const r = el.getBoundingClientRect(); return drag.y < r.top + r.height / 2; });
      drag.beforeId = before ? before.dataset.flowItem : null;
      if (before) before.classList.add('drop-before'); else if (others.length) others.at(-1).classList.add('drop-after');
      drag.ghost.style.transform = 'translate(' + (drag.x + 12) + 'px,' + (drag.y + 12) + 'px)';
    }
    function scroll() {
      if (!drag || !drag.active) return;
      const r = dialog.getBoundingClientRect(), edge = 55;
      const delta = drag.y < r.top + edge ? -Math.min(14, (r.top + edge - drag.y) / 4) : drag.y > r.bottom - edge ? Math.min(14, (drag.y - r.bottom + edge) / 4) : 0;
      if (delta) { dialog.scrollTop += delta; locate(); }
      frame = requestAnimationFrame(scroll);
    }
    function activate() {
      if (!drag || !drag.item.isConnected) { reset(); return; }
      drag.active = true; suppressClick = Date.now() + 600;
      drag.item.classList.add('flow-dragging'); dialog.classList.add('flow-is-dragging');
      drag.ghost = document.createElement('div'); drag.ghost.className = 'flow-drag-ghost'; drag.ghost.setAttribute('aria-hidden', 'true');
      drag.ghost.textContent = drag.item.querySelector('[data-flow-title]').textContent;
      dialog.appendChild(drag.ghost); locate(); scroll();
    }
    dialog.addEventListener('pointerdown', e => {
      const handle = e.target.closest('[data-flow-grip]');
      if (!handle || handle.disabled || e.button !== 0 || !e.isPrimary || saving) return;
      reset(); const item = handle.closest('[data-flow-item]');
      drag = { handle, item, parent: item.parentElement, pointerId: e.pointerId, pointerType:e.pointerType, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, active: false };
      e.preventDefault(); handle.focus({ preventScroll: true }); handle.setPointerCapture(e.pointerId);
      timer = setTimeout(activate, e.pointerType === 'mouse' ? 120 : 300);
    });
    dialog.addEventListener('pointermove', e => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      drag.x = e.clientX; drag.y = e.clientY;
      if (!drag.active && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 9) {if(drag.pointerType==='mouse')activate();else reset();}
      if (drag && drag.active) { e.preventDefault(); locate(); }
    });
    dialog.addEventListener('pointerup', async e => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      const current = drag, siblingIds = items(drag.parent).map(el => el.dataset.flowItem), oldNext = siblingIds[siblingIds.indexOf(drag.item.dataset.flowItem) + 1] || null;
      const changed = current.active && current.beforeId !== oldNext, id = current.item.dataset.flowItem, beforeId = current.beforeId;
      if (current.active) suppressClick = Date.now() + 600;
      reset(); if (!changed) return; saving = true;
      try { await save({ type: 'place_node', nodeId: id, beforeId }); refresh(id); toast(T('已更新执行顺序')); }
      catch (error) { toast(error.message); } finally { saving = false; }
    });
    dialog.addEventListener('pointercancel', reset);
    dialog.addEventListener('lostpointercapture', () => { if (drag) reset(); });
    dialog.addEventListener('click', e => { if (Date.now() < suppressClick && e.target.closest('[data-flow-grip]')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    dialog.addEventListener('contextmenu', e => { if (e.target.closest('[data-flow-grip]')) e.preventDefault(); });
    dialog.addEventListener('keydown', async e => {
      if (e.key === 'Escape' && drag) { e.preventDefault(); e.stopPropagation(); reset(); return; }
      const grip = e.target.closest('[data-flow-grip]');
      if (!grip || grip.disabled || saving || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault(); saving = true; const id = grip.dataset.flowGrip;
      try { await save({ type: 'reorder_node', nodeId: id, direction: e.key === 'ArrowUp' ? -1 : 1 }); refresh(id); toast(T('已更新执行顺序')); }
      catch (error) { toast(error.message); } finally { saving = false; }
    });
    return { reset };
  }
  return { create };
});
