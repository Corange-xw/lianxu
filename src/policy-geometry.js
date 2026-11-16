(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./policy-core.js'));
  else root.LianxuPolicyGeometry = factory(root.LianxuPolicy);
})(typeof globalThis === 'object' ? globalThis : this, function (P) {
  'use strict';
  function rect(n, dimensions) { const d = dimensions(n); return { x: n.x, y: n.y, w: d.width, h: d.height, cx: n.x + d.width / 2, cy: n.y + d.height / 2 }; }
  function anchors(from, to, dimensions, direction = 'down') {
    const a = rect(from, dimensions), b = rect(to, dimensions), dx = b.cx - a.cx, dy = b.cy - a.cy;
    const gx = Math.abs(dx) - (a.w + b.w) / 2, gy = Math.abs(dy) - (a.h + b.h) / 2;
    if (gx < 0 && gy < 0) return null;
    const vertical = gy >= 0 && (gx < 0 || direction !== 'right');
    if (vertical) { const sign = dy >= 0 ? 1 : -1; return { x1: a.cx, y1: sign > 0 ? a.y + a.h + 2 : a.y - 2, x2: b.cx, y2: sign > 0 ? b.y - 2 : b.y + b.h + 2, vertical }; }
    const sign = dx >= 0 ? 1 : -1; return { x1: sign > 0 ? a.x + a.w + 2 : a.x - 2, y1: a.cy, x2: sign > 0 ? b.x - 2 : b.x + b.w + 2, y2: b.cy, vertical };
  }
  function edgePath(from, to, dimensions, style = 'tree', direction = 'down') {
    if (style === 'reference' && from.y === to.y) {
      const a = rect(from, dimensions), b = rect(to, dimensions), top = a.y - 28;
      return 'M' + a.cx + ' ' + (a.y - 2) + 'V' + top + 'H' + b.cx + 'V' + (b.y - 2);
    }
    const p = anchors(from, to, dimensions, direction); if (!p) return '';
    const { x1, y1, x2, y2, vertical } = p, start = 'M' + x1 + ' ' + y1;
    if (style === 'straight') return start + 'L' + x2 + ' ' + y2;
    return vertical ? start + 'V' + (y1 + y2) / 2 + 'H' + x2 + 'V' + y2 : start + 'H' + (x1 + x2) / 2 + 'V' + y2 + 'H' + x2;
  }
  function estimatedHeight(n,media) {
    const title = Math.max(1, Math.ceil((n.title || '').length * n.fontSize / (n.width - 28))) * n.fontSize * 1.35;
    const rule = n.rule ? 2 + String(n.rule).split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length*12/(n.width-24))),0)*16.2 : 0;
    const hasImage=n.imageIds&&n.imageIds.length,image=hasImage?P.imageFrame(n,media).height:0;
    return Math.max(hasImage?116:138, (hasImage?18+22+image+7+21:24+27+28) + title + rule);
  }
  return { anchors, edgePath, estimatedHeight };
});
