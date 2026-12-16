(function (global) {
  'use strict';
  const T = globalThis.LianxuT;
  const P = global.LianxuPolicy, S = global.LianxuStorage, G = global.LianxuPolicyGeometry;
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const glyphs = {
    plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5"/>', child: '<path d="M6 3v9h12M18 8v8m-4-4h8M6 17v4"/>', undo: '<path d="m8 4-5 5 5 5M3 9h10a7 7 0 0 1 7 7v4"/>', redo: '<path d="m16 4 5 5-5 5m5-5H11a7 7 0 0 0-7 7v4"/>',
    fit: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 8h8v8H8z"/>', edit: '<path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2.2-.5-1.6.5-2.8 2.1-2.8H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10Z"/><circle cx="7.500" cy="11" r="1"/><circle cx="11" cy="7.500" r="1"/><circle cx="15.500" cy="8.500" r="1"/>', shield: '<path d="M12 3 5 6v5c0 4.500 2.900 8.300 7 10 4.100-1.700 7-5.500 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 17 6-6 5 5 3-3 4 4"/>',
    folder: '<path d="M3 6h7l2 2h9v12H3V6Z"/>', link: '<path d="m10 14 4-4m-6 6-2 2a4 4 0 0 1-6-6l4-4m12 0 2-2a4 4 0 1 1 6 6l-4 4"/>', check: '<path d="m5 12 4 4L19 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>', download: '<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',
    layout: '<rect x="2" y="9" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M8 12h4V5h4m-4 7v7h4"/>', archive: '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8m-10 4h6"/>', star: '<path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1.1 6.2-5.7-3-5.7 3 1.1-6.2L3.2 9.6l6.3-.9Z"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (glyphs[name] || glyphs.edit) + '</svg>';
  const button = (label, action, extra = '', glyph = '', cls = '') => '<button type="button" class="p-button ' + cls + '" data-p="' + action + '" ' + extra + '>' + (glyph ? icon(glyph) : '') + '<span>' + label + '</span></button>';
  const ib = (label, action, extra = '', glyph = action) => '<button type="button" class="p-icon" aria-label="' + label + '" title="' + label + '" data-p="' + action + '" ' + extra + '>' + icon(glyph) + '</button>';
  const options = (items, value) => items.map(([id, text]) => '<option value="' + esc(id) + '" ' + (String(id) === String(value) ? 'selected' : '') + '>' + esc(text) + '</option>').join('');
  const input = (label, name, value, attrs = '') => '<label class="p-field"><span>' + label + '</span><input name="' + name + '" aria-label="' + esc(label) + '" value="' + esc(value) + '" ' + attrs + '></label>';
  const area = (label, name, value, attrs = '') => '<label class="p-field"><span>' + label + '</span><textarea name="' + name + '" aria-label="' + esc(label) + '" ' + attrs + '>' + esc(value) + '</textarea></label>';
  const select = (label, name, items, value) => '<label class="p-field"><span>' + label + '</span><select name="' + name + '" aria-label="' + esc(label) + '">' + options(items, value) + '</select></label>';
  const check = (label, name, value) => '<label class="p-check"><input type="checkbox" name="' + name + '" ' + (value ? 'checked' : '') + '><span>' + label + '</span></label>';
  const optionFold = (title, body, attributes = '') =>
    '<details class="p-details option-fold" ' + attributes + '><summary>' + esc(title) + '</summary>' +
    '<div class="option-fold-body">' + body + '</div></details>';
  const stateNames = { draft: T('待点亮'), active: T('已点亮'), frozen: T('暂时停用'), inactive: T('已熄灭') };
  function create(ctx) {
    let host = null, view = 'tree', selected = null, multi = new Set(), paneOpen = false, search = '', connectMode = '', clipboardStyle = null, undoStack = [], redoStack = [], gesture = null, space = false, camera = null, frame = null;
    let rootEvents = null, resizing = null, sourceCreatedAt = null, selectedEdge = null, lastNodeTap = null, libraryDeleted=false, selectionIntent=0;
    const pointers = new Map(), heights = new Map(); let fixedPositions = new Map(), lightObserver = null, sizeObserver=null, geometryFrame=null, librarySelected=null, binCamera=null, binView=null,binSizeObserver=null,binGeometryFrame=null;
    let interacting=false,interactionTimer=null,geometryPending=false,minimapFrameAt=0;const deferredLights=new Map();
    const getState = () => ctx.getState();
    const iconsUI=global.LianxuPolicyIcons.create(ctx);
    const current = () => getState().policies.find(n => n.id === selected);
    const mobile = () => window.innerWidth <= 800;
    const attr = id => 'data-id="' + esc(id) + '"';
    const dt = at => ctx.dateTime(at);
    // ---- 2.11 cultivation bar: 修为 from lit policies, 历练 from reviewed losses ----
    const REALM_COLORS = ['#9aa3b2', '#22c79a', '#14b8a6', '#e0a63a', '#3b82f6', '#8b5cf6', '#4f46e5', '#e5484d', '#f2a93b', '#3a3f4f'];
    const chuuni = () => getState().settings.levelStyle === 'realm';
    const lossValue = e => e.type === 'reinforcement_used' ? Math.max(0, (e.from || 0) - (e.to || 0)) : Number.isFinite(e.lost) ? e.lost : (e.affected || []).length || 1;
    function medal(c, size = 34) {
      const col = REALM_COLORS[c.realm] || REALM_COLORS[0], mark = chuuni() ? P.REALMS[c.realm][0] : c.realm ? String(c.realm) : '·', id = 'medal-' + c.realm + '-' + size;
      return '<svg class="medal" style="width:' + size + 'px;height:' + size + 'px" width="' + size + '" height="' + size + '" viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".38" stop-color="' + col + '"/><stop offset="1" stop-color="' + col + '" stop-opacity=".82"/></radialGradient></defs><circle cx="20" cy="20" r="18.5" fill="url(#' + id + ')"/><circle cx="20" cy="20" r="14.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.1"/>' + (c.realm >= 4 ? '<path d="M20 3.6l1.4 2.6 2.9.4-2.1 2 .5 2.9-2.7-1.4-2.7 1.4.5-2.9-2.1-2 2.9-.4z" fill="#fff" fill-opacity=".9"/>' : '') + '<text x="20" y="25.4" text-anchor="middle" font-size="' + (chuuni() ? 14.5 : 16) + '" font-weight="800" fill="#fff" font-family="inherit">' + mark + '</text></svg>';
    }
    const cultLabel = c => chuuni() ? c.label : c.value <= 0 ? T('未入段') : c.dan;
    const trialRank = c => c.trialRank, pts = n => String(Number(n.toFixed(2)));
    const trialLabel = c => chuuni() ? T`历练 · ${c.trialName}` : T`历练 ${trialRank(c) + 1} 级`;
    // Built-in quality names are stored in Chinese; keep them unless really renamed.
    const qualityName = row => { const typed = row.querySelector('.p-quality-name').value.trim(), old = getState().policySettings.qualities.find(q => q.id === row.dataset.quality); return old && T.data(old.name) === typed ? old.name : typed; };
    function cultivationBar() {
      const c = P.cultivation(getState()), fresh = c.pending.filter(l => Date.now() - l.at < 7 * 864e5);
      return '<button type="button" class="cult-bar" data-p="cultivation" aria-label="' + esc(T`${(chuuni() ? T('修为：') : T('段位：')) + cultLabel(c)} ${pts(c.current)}/10；${trialLabel(c)} ${pts(c.trialCurrent)}/10`) + '">' + medal(c) +
        '<span class="cult-main"><span class="cult-line"><b>' + esc(cultLabel(c)) + '</b><small>' + pts(c.current) + '/10</small></span><i class="cult-track"><i style="width:' + Math.round(c.progress * 100) + '%"></i></i></span>' +
        '<span class="cult-main trial"><span class="cult-line"><b>' + esc(trialLabel(c)) + '</b><small>' + pts(c.trialCurrent) + '/10</small></span><i class="cult-track trial"><i style="width:' + c.trialCurrent * 10 + '%"></i></i></span>' +
        (fresh.length ? T`<span class="cult-dot" title="最近 7 天有 ${fresh.length} 条熄灭还没写复盘">${fresh.length}</span>` : '') + '</button>';
    }
    // Every rank and what it takes, for 修为 (realm) and 历练 (trial).
    function cultLadder(c, kind) {
      const trial = kind === 'trial', names = trial ? (chuuni() ? P.TRIALS : P.TRIALS.map((_, i) => T`${i + 1} 级`)) : chuuni() ? P.REALMS : P.DAN, at = trial ? c.trialRank : c.realm, have = trial ? c.trial : c.value;
      const rows = names.map((name, i) => {
        const from = trial ? i * 10 : Math.max(0, i - 1) * 10, last = i === names.length - 1, state = i < at ? 'done' : i === at ? 'now' : 'todo';
        const range = !trial && !i ? T('还没有点亮国策') : last ? T`${from} 点以上` : from + '–' + (from + 10) + T.as(' 点', ' points');
        const side = state === 'done' ? icon('check') : state === 'now' ? T('当前') : T`还差 ${pts(Math.max(.01, from - have))} 点`;
        const stages = state === 'now' && !trial && chuuni() && i ? '<span class="ladder-stages">' + P.STAGES.map(s => '<i' + (s === c.stage ? ' class="on"' : '') + '>' + s.trim() + '</i>').join('') + '</span>' : '';
        return '<li class="' + state + '">' + (trial ? '<span class="ladder-dot">' + (i + 1) + '</span>' : medal({ realm: i }, 28)) + '<b>' + esc(name) + '</b><small>' + range + '</small><em>' + side + '</em>' + stages + '</li>';
      });
      return '<ol class="ladder">' + rows.join('') + '</ol>';
    }
    function paintCultivation() { const el = host && host.querySelector('#policy-cultivation'); if (!el) return; const html = cultivationBar(); if (el.innerHTML !== html) el.innerHTML = html; }
    function cultivationDialog() {
      const s = getState(), c = P.cultivation(s), owned = P.ownedPolicies(s), unit = chuuni() ? T('修为') : T('积分'), step = chuuni() ? T('大境界') : T('段位'), names = { activated: T('点亮'), reinforced: T('强化'), violated: T('熄灭'), reinforcement_used: T('消耗强化') };
      const recent = s.policyEvents.filter(e => names[e.type] && owned(e)).sort((a, b) => b.at - a.at).slice(0, 8).map(e => { const d = ['violated', 'reinforcement_used'].includes(e.type) ? -lossValue(e) : 1; return T`<li><b class="${d < 0 ? 'neg' : 'pos'}">${d > 0 ? '+' : ''}${d}</b><span>${names[e.type]}【${esc(e.title)}】</span><small>${dt(e.at)}</small></li>`; }).join('');
      const act = (what, id, label, glyph) => '<button type="button" class="icon-button' + (what === 'remove' ? ' cult-remove' : '') + '" data-cult="' + what + '" data-id="' + esc(id) + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + icon(glyph) + '</button>';
      const pending = c.pending.map(l => T`<li><span><b>${esc(l.title)}</b><small>${dt(l.at)} · 失去 ${l.lost} 点</small></span><button type="button" class="button small" data-cult="review" data-id="${esc(l.id)}">写复盘 +${l.lost}</button>${act('remove', l.id, T`不复盘「${l.title}」，从列表删除`, 'trash')}</li>`).join('');
      const reviewed = c.losses.filter(l => l.review).map(l => T`<li><span><b>${esc(l.title)}</b><small class="cult-when">${dt(l.at)} · 历练 +${l.lost}</small><small class="cult-note">${esc(l.review)}</small></span>${act('review', l.id, T`编辑「${l.title}」的复盘`, 'edit')}${act('remove', l.id, T`删除「${l.title}」的复盘`, 'trash')}</li>`).join('');
      const next = c.value <= 0 ? T`点亮第一条国策，${chuuni() ? T('从凡人踏入练气') : T('进入初段')}` : c.realm >= P.REALMS.length - 1 ? T`已到最高${step}` : c.current >= 10 ? T`再多一点就进入下一个${step}` : T`再 ${pts(10 - c.current)} 点进入下一个${step}`;
      const daily = c.daily ? T`<p class="cult-daily"><b>每天 +${pts(c.daily / 100)}</b><span>${c.daily} 条国策持续点亮，每条每天让${unit}和历练各 +0.01</span></p>` : '';
      ctx.showDialog(chuuni() ? T('修为') : T('段位'),
        T`<button type="button" class="cult-hero" data-cult-ladder="realm" aria-expanded="false">${medal(c, 64)}<span class="cult-body"><strong>${esc(cultLabel(c))}</strong><span>${unit} ${pts(c.value)} · ${next}</span><i class="cult-track big"><i style="width:${Math.round(c.progress * 100)}%"></i></i><span class="cult-more">${chuuni() ? T('查看全部境界') : T('查看全部段位')}${icon('down')}</span></span></button><div class="ladder-box" data-ladder="realm" hidden>${cultLadder(c, 'realm')}</div><button type="button" class="cult-trial" data-cult-ladder="trial" aria-expanded="false"><span class="cult-trial-line"><strong>${esc(trialLabel(c))}</strong><span>${pts(c.trialCurrent)} / 10 · 累计 ${pts(c.trial)} 点</span></span><i class="cult-track trial big"><i style="width:${c.trialCurrent * 10}%"></i></i><span class="cult-more">查看历练等级${icon('down')}</span></button><div class="ladder-box" data-ladder="trial" hidden>${cultLadder(c, 'trial')}</div>${daily}${pending ? T`<section class="cult-section"><h3>待复盘 <small>写下这次是怎么发生的，失去的点数会变成历练；不想写的可以删掉</small></h3><ul class="cult-list">${pending}</ul></section>` : ''}${reviewed ? T`<section class="cult-section"><h3>${T.as('复盘笔记', 'Reviews')}</h3><ul class="cult-list">${reviewed}</ul></section>` : ''}${c.hidden ? T`<p class="cult-hidden">已删除 ${c.hidden} 条复盘 <button type="button" class="link-button" data-cult="restore">恢复</button></p>` : ''}${recent ? T`<section class="cult-section"><h3>最近变化</h3><ul class="cult-changes">${recent}</ul></section>` : ''}<details class="cult-rules"><summary>${chuuni() ? T('修为和境界') : T('段位')}怎么算</summary><p>每点亮一条国策 +1，每强化一级 +1；持续点亮的国策，每条每天再 +0.01。熄灭时，这条国策和跟着熄灭的下级，连同本轮按天累积的部分一起扣回。每满 10 点进入下一${chuuni() ? T('个大境界（凡人 · 练气 · 筑基 · 金丹 · 元婴 · 化神 · 炼虚 · 合体 · 大乘 · 渡劫），境界内分初期、中期、后期、巅峰。') : T('段，从初段到九段。')}</p><p>历练来自两处：每条国策每点亮一天 +0.01，熄灭后也不扣；为一次熄灭写复盘，失去的点数会等量变成历练。删除复盘会收回它给的历练，永久删除国策会一并去掉它按天累积的历练。</p></details><label class="cult-switch"><input type="checkbox" data-cult="style" ${chuuni() ? 'checked' : ''}><span><b>中二模式</b><small>开启显示修仙境界，关闭显示段位；两种风格规则完全相同</small></span></label>`, null, false, 'dialog');
      const box = document.getElementById('dialog');
      const run = async (action, message) => { const top = box.scrollTop; try { await perform(action); paintCultivation(); cultivationDialog(); box.scrollTop = top; ctx.toast(message); } catch (error) { ctx.toast(error.message); } };
      box.querySelectorAll('[data-cult-ladder]').forEach(b => b.addEventListener('click', () => { const list = box.querySelector('[data-ladder="' + b.dataset.cultLadder + '"]'); list.hidden = !list.hidden; b.setAttribute('aria-expanded', String(!list.hidden)); }));
      box.querySelectorAll('[data-cult="review"]').forEach(b => b.addEventListener('click', () => reviewForm(b.dataset.id)));
      box.querySelectorAll('[data-cult="remove"]').forEach(b => b.addEventListener('click', () => run({ type: 'policy_review_hide', eventId: b.dataset.id, hidden: true }, T('已删除，可在复盘列表下方恢复'))));
      const back = box.querySelector('[data-cult="restore"]'); if (back) back.addEventListener('click', () => run({ type: 'policy_review_hide', all: true, hidden: false }, T('已恢复删除的复盘')));
      const sw = box.querySelector('[data-cult="style"]');
      if (sw) sw.addEventListener('change', async () => { try { await ctx.commit({ type: 'settings', levelStyle: sw.checked ? 'realm' : 'dan' }); paintCultivation(); cultivationDialog(); } catch (error) { ctx.toast(error.message); } });
    }
    function reviewForm(eventId, fresh = false) {
      const e = getState().policyEvents.find(x => x.id === eventId); if (!e) return;
      const lost = lossValue(e), had = !!e.review;
      ctx.form(T`${(fresh ? T('熄灭了「') : T('复盘「')) + e.title}」`,
        '<p class="small-muted">' + (fresh ? T('别怕，熄灭说明它在当前的生活状态下还不够“自然”。') : '') + (had ? T`改完保存即可；清空内容会收回这条给的 ${lost} 点历练。` : T`写下这次是怎么发生的、通常在什么场景下重复出现。保存后，失去的 ${lost} 点会变成历练。`) + '</p>' +
        area(T('复盘笔记'), 'text', e.review || '', T('rows="5" maxlength="2000" placeholder="这次问题是怎么发生的？它通常在什么场景下重复出现？下次准备用什么国策挡住它？"')),
        had ? T('保存复盘') : T`保存，领取 ${lost} 点历练`, async d => {
          const text = (d.text || '').trim();
          await perform({ type: 'policy_review', eventId, text }); paintCultivation();
          if (fresh) ctx.closeDialog(); else cultivationDialog();
          ctx.toast(text ? had ? T('复盘已更新') : T`历练 +${lost}` : T('已清空复盘'));
        }, 'dialog');
    }
    function page() {
      return T`<section id="policy-root" class="policy-page"><div class="policy-head"><h1>${T.as('国策', 'Policies')}</h1><div id="policy-cultivation"></div></div><nav class="policy-tabs" aria-label="国策视图">${[['tree', T('国策树')], ['library', T('国策库')], ['icons', T('图库')]].map(([key, name]) => button(name, 'view', 'data-view="' + key + '" aria-pressed="' + (view === key) + '"')).join('')}${button(['insights','links','settings'].includes(view) ? ({ insights:T('统计'), links:T('任务联动'), settings:T('国策设置') }[view]) : T('更多'), 'more-views', '', 'more')}</nav><div id="policy-content" class="policy-content"></div><input id="policy-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden></section>`;
    }
    // 2.11: returning to the tree with unchanged data reuses the canvas that
    // was already laid out instead of rebuilding and measuring every card.
    let keptRoot = null, keptKey = '';
    const pageKey = () => { const s = getState(), d = document.documentElement.dataset; return [s.revision, d.theme, d.palette, window.innerWidth, window.innerHeight, s.settings.levelStyle, search].join('|'); };
    function revive() {
      const container = host.querySelector('.p-nodes'), stage = host.querySelector('.p-stage'); if (!container || !stage) return false;
      if (typeof ResizeObserver !== 'undefined') { sizeObserver = new ResizeObserver(() => scheduleGeometry()); container.querySelectorAll('.p-node').forEach(el => sizeObserver.observe(el)); }
      if (typeof IntersectionObserver !== 'undefined') { deferredLights.clear(); lightObserver = new IntersectionObserver(entries => entries.forEach(entry => { if (interacting) deferredLights.set(entry.target, entry.isIntersecting); else entry.target.classList.toggle('light-visible', entry.isIntersecting); }), { root: stage }); container.querySelectorAll('.is-lit').forEach(el => lightObserver.observe(el)); }
      host.classList.toggle('motion-paused', document.hidden); applyCamera(); drawPane(); updateToolbar(); drawMinimap(); return true;
    }
    function mount() {
      if (rootEvents) rootEvents.abort();
      abortDrag();
      host = document.getElementById('policy-root'); if (!host) return;
      if (sourceCreatedAt !== getState().createdAt) { selected = null; multi.clear(); undoStack = []; redoStack = []; camera = null; sourceCreatedAt = getState().createdAt;librarySelected=null;binCamera=null;keptRoot=null; }
      if (!camera) camera = Object.assign({}, getState().policySettings.camera);
      const reuse = !!keptRoot && keptKey === pageKey() && view === 'tree';
      if (reuse) { host.replaceWith(keptRoot); host = keptRoot; }
      keptRoot = null;
      rootEvents = new AbortController(); const opts = { signal: rootEvents.signal };
      host.addEventListener('click', onClick, opts); host.addEventListener('change', onChange, opts); host.addEventListener('submit', onSubmit, opts); host.addEventListener('input', onInput, opts);
      host.addEventListener('paste', onPaste, opts); if (!(reuse && revive())) renderView(); paintCultivation();
    }
    async function perform(action, edit = false, keepForm = false) {
      const snapshot = edit ? P.editorSnapshot(getState()) : null;
      await ctx.commit(action, false);
      if (edit) { undoStack.push(snapshot); if (undoStack.length > 70) undoStack.shift(); redoStack = []; }
      else if (['policy_activate', 'policy_fail', 'policy_archive', 'policy_thaw', 'policy_reinforce'].includes(action.type)) { undoStack = []; redoStack = []; }
      refresh(keepForm); return getState();
    }
    function refresh(keepForm = false) {
      if (!host || !host.isConnected) return;
      // Android resumes the WebView before/after delivering its file chooser result.
      // Replacing this DOM here destroys the pending file input and its change handler.
      if (keepForm && view === 'icons' && host.querySelector('.p-icons-page')) return;
      paintCultivation();
      if (view === 'tree' && host.querySelector('.p-stage')) { drawSlot(); draw(); if (!keepForm) drawPane(); else updateLiveInfo(); updateToolbar(); }
      else renderView();
    }
    function renderView() {
      if (!host || !host.isConnected) return;
      if(binSizeObserver)binSizeObserver.disconnect();if(binGeometryFrame!=null){cancelAnimationFrame(binGeometryFrame);binGeometryFrame=null;}
      host.querySelectorAll('[data-p="view"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
      const body = host.querySelector('#policy-content');
      if(view!=='tree'){if(interacting)finishInteraction();if(lightObserver)lightObserver.disconnect();if(sizeObserver)sizeObserver.disconnect();}
      if (view === 'tree') {
        body.innerHTML = T`<div class="p-toolbar"><div class="p-create-tools">${button(T('新国策'), 'add', '', 'plus', 'primary')}${button(T('国策库'),'slot',T`aria-pressed="${slotOpen}" aria-label="打开国策库卡槽"`,'archive')}${button(T('下级'),'child',T('aria-label="添加下级国策"'),'child')}${ib(T('更多画布操作'), 'menu', '', 'more')}</div><label class="p-search">${icon('search')}<input type="search" id="policy-search" aria-label="搜索国策" placeholder="搜索国策" value="${esc(search)}"></label><div class="p-view-tools">${ib(T('撤销编辑'), 'undo', '', 'undo')}${ib(T('重做编辑'), 'redo', '', 'redo')}${ib(T('适应全图'), 'fit', '', 'fit')}${ib(T('编辑节点属性'), 'properties', '', 'edit')}</div></div><div class="p-workspace"><div class="p-stage" tabindex="0" role="region" aria-label="国策思维导图"><div class="p-world"><div class="p-group-frames"></div><svg class="p-edges" aria-hidden="true"></svg><div class="p-nodes"></div></div><div class="p-canvas-message"></div><div class="p-zoom">${ib(T('缩小画布'), 'zoom-out', '', 'down')}<output id="policy-zoom">100%</output>${ib(T('放大画布'), 'zoom-in', '', 'plus')}</div><svg class="p-minimap" role="img" aria-label="导图缩略导航" viewBox="0 0 160 100"></svg><div class="p-quick-actions"></div></div><aside class="p-inspector" aria-label="节点属性"></aside></div><div class="p-statusbar"><span id="policy-selection-status"></span><span id="policy-save-status" role="status">已保存在本机</span></div>`;
        bindGestures(); draw(); drawPane(); updateToolbar(); drawSlot();
      } else if (view === 'library') drawLibrary(body);
      else if(view==='icons')iconsUI.render(body);
      else if (view === 'insights') drawInsights(body);
      else if (view === 'links') drawLinks(body);
      else drawSettings(body);
    }
    function colorStyle(n) {
      const s = getState(), c = P.getColor(s, n), surface = document.documentElement.dataset.theme === 'dark' ? '#273029' : '#fffefa';
      let origin = n, seen = new Set(); while (origin.inheritColor && (origin.parentId||origin.groupId) && !seen.has(origin.id)) { seen.add(origin.id); const next = s.policies.find(p => p.id === (origin.parentId||origin.groupId)); if (!next) break; origin = next; }
      const q = origin.followQuality ? s.policySettings.qualities.find(q => q.id === origin.qualityId) : null, prismatic = !!q && q.finish === 'prismatic';
      const blend = (a,b,t) => '#' + [1,3,5].map(i => Math.round(parseInt(a.slice(i,i+2),16)*t + parseInt(b.slice(i,i+2),16)*(1-t)).toString(16).padStart(2,'0')).join('');
      const fill = n.fill !== 'auto' ? n.fill : prismatic ? '#edf9f7' : n.colorStyle === 'solid' ? c : blend(c,surface,.10);
      const luminance = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(v => v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((a,v,i) => a+v*[.2126,.7152,.0722][i],0);
      const l = luminance(fill), dark = '#101a16', light = '#fffefa', dc = (l+.05)/(luminance(dark)+.05), lc = (luminance(light)+.05)/(l+.05);
      return { color:c, fill, text:n.textColor==='auto' ? dc>=lc ? dark : light : n.textColor, border:n.borderColor==='auto'?c:n.borderColor, prismatic, quality:q };
    }
    function nodeHTML(n){
      const s=getState(),cs=colorStyle(n),q=cs.quality,held=P.maintenance(n),group=n.kind==='group',matched=!search||(n.title+n.rule+P.infoText(n)+n.tags).toLowerCase().includes(search.toLowerCase());
      const label=n.kind==='note'?T('便签'):n.status==='active'?T`已点亮·${held.current}天`:n.status==='frozen'?T`已暂停·${held.current}天`:stateNames[n.status];
      const media=s.policyMedia.find(m=>m.id===n.imageIds[0]),frame=P.imageFrame(n,media),artwork=media&&(media.width/media.height>1.2||media.width/media.height<.83),count=group?P.groupMembers(s,n.id).length:P.children(s,n.id).length;
      const collapse=count?T`<button type="button" class="p-collapse" data-p="collapse" ${attr(n.id)} aria-label="${n.collapsed?T('展开'):T('收起')}${esc(n.title)}的下级">${icon(n.collapsed?'right':'down')}<span>${count}</span></button>`:'';
      if(group){const h=P.groupHealth(s,n),mark=n.imageIds.length?'<img class="p-group-icon" data-media="'+esc(n.imageIds[0])+'" alt="">':icon('folder');return T`<article class="p-node p-group-caption ${multi.has(n.id)?'selected ':''}${n.status==='active'?'is-lit ':'is-unlit '}${matched?'':'dimmed '}" ${attr(n.id)} tabindex="0" role="button" aria-label="国策组：${esc(n.title)}" aria-pressed="${multi.has(n.id)}" style="left:${n.x}px;top:${n.y}px;width:${n.width}px;--node-color:${cs.color};--node-text:${cs.text};--node-fill:${cs.fill}"><div class="p-group-caption-title">${mark}<strong>${esc(n.title)}</strong>${collapse}</div><small>${esc(label)} · 容错 ${h.failed} / ${h.tolerance}</small></article>`;}
      const image=n.imageIds.length?T`<div class="p-node-image image-${n.imageMode} ${artwork?'image-artwork':'image-emblem'} image-fit-${n.imageFit}" style="--image-size:${n.imageSize}px;--image-box-width:${frame.width}px;--image-box-height:${frame.height}px;--image-height:${n.imageHeight}px;--image-opacity:${n.imageOpacity/100};--image-fit:${n.imageFit}"><img data-media="${esc(n.imageIds[0])}" alt="${esc(n.title)}的图标">${n.imageIds.length>1?T`<span>共${n.imageIds.length}张</span>`:''}</div>`:'';
      const inRow=n.imageIds.length&&n.imageMode!=='background',imageRow=inRow?'<div class="p-node-image-row">'+image+collapse+'</div>':'',title='<div class="p-node-title">'+(group?icon('folder'):'')+'<strong>'+esc(n.title)+'</strong>'+(!inRow?collapse:'')+'</div>',rule=n.rule?'<p class="p-node-rule">'+esc(n.rule)+'</p>':'';
      const health=group?P.groupHealth(s,n):null,groupInfo=group?T`<div class="p-node-group-info">容错 ${health.failed} / ${health.tolerance} · ${health.total}条已实践</div>`:'';
      return T`<article class="p-node ${multi.has(n.id)?'selected ':''}${n.status==='active'?'is-lit ':n.status==='inactive'?'is-unlit inactive ':'is-unlit '}${matched?'':'dimmed '}${cs.prismatic?'prismatic ':''}${group?'is-group-header ':''}${n.imageIds.length?'has-image ':''}${n.imageIds.length&&n.imageMode==='icon'?'has-top-icon ':''}${n.imageMode==='background'&&n.imageIds.length?'has-background ':''}shape-${n.shape}" ${attr(n.id)} tabindex="0" role="button" aria-label="国策节点：${esc(n.title)}" aria-pressed="${multi.has(n.id)}" style="left:${n.x}px;top:${n.y}px;width:${n.width}px;min-height:${P.cardMinHeight(n,media)}px;--node-color:${cs.color};--node-glow:${cs.color}55;--node-fill:${cs.fill};--node-text:${cs.text};--node-border:${cs.border};--node-size:${n.fontSize}px;--node-weight:${n.fontWeight}">${n.imageMode==='background'?image:''}<div class="p-node-meta"><span class="p-node-state state-${n.status}"><i></i>${esc(label)}</span>${q?'<span class="p-quality-label">'+esc(T.data(q.name))+'</span>':''}${n.reinforcement?T`<span>保障+${n.reinforcement}</span>`:''}${P.infoText(n)?T('<span title="有备注">备注</span>'):''}</div>${n.imageMode==='icon'?imageRow:''}${title}${rule}${n.imageMode==='banner'?imageRow:''}${groupInfo}${n.timer?T`<div class="p-node-foot">截止 ${dt(n.timer.due)}</div>`:''}</article>`;
    }
    function draw() {
      if (!host || !host.querySelector('.p-stage')) return;
      if(selected&&!getState().policies.some(n=>n.id===selected)){selected=null;multi.clear();paneOpen=false;}
      const s = getState(), nodes = P.visible(s), container = host.querySelector('.p-nodes'), stage = host.querySelector('.p-stage');
      container.innerHTML=nodes.map(n=>nodeHTML(viewNode(n))).join('');
      if(sizeObserver)sizeObserver.disconnect();
      if(typeof ResizeObserver!=='undefined'){sizeObserver=new ResizeObserver(()=>scheduleGeometry());container.querySelectorAll('.p-node').forEach(el=>sizeObserver.observe(el));}
      if(lightObserver)lightObserver.disconnect();
      if(typeof IntersectionObserver!=='undefined'){
        deferredLights.clear();lightObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(interacting)deferredLights.set(entry.target,entry.isIntersecting);else entry.target.classList.toggle('light-visible',entry.isIntersecting);}),{root:stage});
        container.querySelectorAll('.is-lit').forEach(el=>lightObserver.observe(el));
      }
      host.classList.toggle('motion-paused',document.hidden);
      stage.classList.toggle('connecting', !!connectMode); stage.classList.toggle('panning', space); stage.classList.remove('layout-editing');
      host.querySelector('.p-canvas-message').innerHTML = !s.policies.length ? T`<div class="p-empty-canvas"><div class="p-empty-mark">${icon('layout')}</div><h2>从你自己的第一条国策开始</h2><p>先写下想法，再决定怎样组织和点亮。</p>${button(T('建立第一个节点'), 'add', '', 'plus', 'primary')}</div>` : '';
      host.querySelectorAll('.p-node').forEach(el=>heights.set(el.dataset.id,el.offsetHeight));
      syncFixedLayout();
      applyCamera(); drawEdges(); hydrateImages(host.querySelector('.p-stage')); drawQuick(); drawMinimap();
      host.querySelector('.p-statusbar').classList.toggle('choosing-parent',!!connectMode);
      const status=host.querySelector('#policy-selection-status');if(connectMode)status.innerHTML=T`点一张名片作为新的上级 ${button(T('不设上级'),'make-root')}${button(T('取消'),'cancel-connect')}`;else status.textContent=T`${s.policies.length}个节点${multi.size?T` · 已选${multi.size}个`:T(' · 双击编辑 · 长按拖动')}`;
    }
    function hydrateImages(scope){
      if(!scope)return;scope.querySelectorAll('img[data-media]').forEach(img=>{img.draggable=false;S.mediaURL(img.dataset.media).then(url=>{if(!img.isConnected)return;img.onload=()=>scheduleGeometry();img.src=url;if(img.complete)scheduleGeometry();}).catch(()=>{if(img.isConnected){img.alt=T('图片暂未读取，请检查备份');img.classList.add('p-image-error');}});});
    }
    function viewNode(n){const media=getState().policyMedia.find(m=>m.id===n.imageIds[0]);return Object.assign({},n,{width:P.cardWidth(n,media),cardWidthApplied:true},fixedPositions.get(n.id)||{});}
    function scheduleGeometry(){if(interacting){geometryPending=true;return;}if(geometryFrame!=null)return;geometryFrame=requestAnimationFrame(()=>{geometryFrame=null;if(interacting){geometryPending=true;return;}if(!host||!host.isConnected||view!=='tree'||!host.querySelector('.p-stage'))return;syncFixedLayout();drawEdges();drawMinimap();});}
    function drawGroupFrames(){const target=host&&host.querySelector('.p-group-frames');if(!target)return;target.innerHTML=[...(fixedPositions.frames||new Map()).values()].map(f=>{const g=getState().policies.find(n=>n.id===f.id);if(!g)return '';const c=P.getColor(getState(),g);return '<div class="p-group-frame" data-id="'+esc(f.id)+'" style="left:'+f.x+'px;top:'+f.y+'px;width:'+f.width+'px;height:'+f.height+'px;--frame-color:'+c+';--frame-fill:'+c+'14"></div>';}).join('');}
    function syncFixedLayout(){
      if(!host||!host.querySelector('.p-stage'))return;
      host.querySelectorAll('.p-node').forEach(el=>heights.set(el.dataset.id,el.offsetHeight));
      fixedPositions=P.layout(getState(),'down',Object.fromEntries(heights));
      host.querySelectorAll('.p-node').forEach(el=>{const pos=fixedPositions.get(el.dataset.id);if(pos){el.style.left=pos.x+'px';el.style.top=pos.y+'px';}});
      drawGroupFrames();
      // Give WebView a real paint area instead of compositing overflowing cards
      // from a 1px layer. Keep it stable throughout each pan/pinch gesture.
      const world=host.querySelector('.p-world'),b=bounds();
      if(world){world.style.width=Math.ceil(Math.max(1,b.x+b.w+40))+'px';world.style.height=Math.ceil(Math.max(1,b.y+b.h+40))+'px';}
    }
    function dimensions(n){return {width:n.edgeWidth||n.width,height:n.edgeHeight||heights.get(n.id)||G.estimatedHeight(n,getState().policyMedia.find(m=>m.id===n.imageIds[0]))};}
    function edgeNode(n){const f=n.kind==='group'&&(fixedPositions.frames||new Map()).get(n.id);if(f)return {...n,x:f.x,y:f.y,edgeWidth:f.width,edgeHeight:f.height};const el=host&&host.querySelector('.p-node[data-id="'+n.id+'"]'),base=viewNode(n);return el?{...base,x:parseFloat(el.style.left)||0,y:parseFloat(el.style.top)||0,edgeWidth:el.offsetWidth,edgeHeight:el.offsetHeight}:base;}
    function edgePath(from,to,style='tree'){return G.edgePath(edgeNode(from),edgeNode(to),dimensions,style==='reference'?'reference':'tree','down');}
    function layoutEdgeColor(){return document.documentElement.dataset.theme==='dark'?'#d8e1dd':'#171917';}

    function drawEdges() {
      if(!host||!host.querySelector('.p-edges')) return;
      const s=getState(), nodes=P.visible(s).map(viewNode), map=new Map(nodes.map(n=>[n.id,n])); let html='';
      const line=(kind,id,path,color,width,dashed=false)=>{ if(!path)return ''; const active=selectedEdge&&selectedEdge.kind===kind&&selectedEdge.id===id, attrs='data-edge-kind="'+kind+'" data-edge-id="'+esc(id)+'"'; return '<path class="p-edge-visible '+(active?'chosen':'')+'" d="'+path+'" stroke="'+color+'" stroke-width="'+(active?width+1:width)+'" '+(dashed?'stroke-dasharray="5 5"':'')+'/><path class="p-edge-hit" '+attrs+' d="'+path+'" stroke="transparent" stroke-width="18" vector-effect="non-scaling-stroke"/>'; };
      nodes.forEach(n=>{const p=map.get(n.parentId);if(p) html+=line('parent',n.id,edgePath(p,n,n.lineStyle),n.lineColor==='auto'?(document.documentElement.dataset.theme==='dark'?'#a6b6ac':'#606c64'):n.lineColor,n.lineWidth,false);});
      nodes.forEach(n=>{const anchor=map.get(n.layoutParentId);if(anchor)html+=line('layout',n.id,edgePath(anchor,n),layoutEdgeColor(),n.lineWidth,true);});
      nodes.forEach(n=>(n.additionalParentIds||[]).forEach(id=>{const p=map.get(id);if(p)html+=line('additional',n.id+':'+id,edgePath(p,n,n.lineStyle),n.lineColor==='auto'?'#738078':n.lineColor,n.lineWidth,false);}));
      if(s.policySettings.showAssociations) s.policyAssociations.forEach(l=>{const a=map.get(l.from),b=map.get(l.to);if(a&&b)html+=line('association',l.id,edgePath(a,b,'reference'),l.color,1.5,true);});
      const svg=host.querySelector('.p-edges'),b=bounds(),x=Math.min(0,b.x-35),y=Math.min(0,b.y-35),w=Math.max(1,b.x+b.w+35-x),h=Math.max(1,b.y+b.h+35-y);svg.style.left=x+'px';svg.style.top=y+'px';svg.style.width=w+'px';svg.style.height=h+'px';svg.setAttribute('viewBox',[x,y,w,h].join(' '));svg.innerHTML=html;
    }
    function applyCamera() {
      if (!host || !host.querySelector('.p-world')) return;
      const world=host.querySelector('.p-world'),transform='translate(' + camera.x + 'px,' + camera.y + 'px) scale(' + camera.scale + ')';if(world.style.transform!==transform)world.style.transform=transform;
      const zoom=host.querySelector('#policy-zoom'),label=Math.round(camera.scale*100)+'%';if(zoom.textContent!==label)zoom.textContent=label;
    }
    function bounds(){const nodes=P.visible(getState()).map(viewNode);if(!nodes.length)return{x:0,y:0,w:400,h:300};const boxes=nodes.map(n=>({x:n.x,y:n.y,w:n.width,h:dimensions(n).height})).concat([...(fixedPositions.frames||new Map()).values()].map(f=>({x:f.x,y:f.y,w:f.width,h:f.height})));const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));return{x,y,w:Math.max(...boxes.map(b=>b.x+b.w))-x,h:Math.max(...boxes.map(b=>b.y+b.h))-y};}

    function fit(focus = null) {
      if(focus)focus=viewNode(focus);
      const stage = host.querySelector('.p-stage'), b = focus ? { x: focus.x, y: focus.y, w: focus.width, h: dimensions(focus).height } : bounds(), width = Math.max(200, stage.clientWidth - (!mobile() && paneOpen ? 360 : 0)), height = Math.max(100, stage.clientHeight - (mobile() ? 76 : 94));
      camera.scale = Math.max(.15, Math.min(focus ? 1.1 : 1, (width - 40) / Math.max(1, b.w), (height - 24) / Math.max(1, b.h))); camera.x = (width - b.w * camera.scale) / 2 - b.x * camera.scale; camera.y = (height - b.h * camera.scale) / 2 - b.y * camera.scale;
      applyCamera(); drawMinimap(); saveCamera();
    }
    let minimapCache=null;
    function drawMinimap() {
      const map=host&&host.querySelector('.p-minimap'),stage=host&&host.querySelector('.p-stage');if(!map||!stage)return;
      const s=getState(),theme=document.documentElement.dataset.theme;
      if(!minimapCache||minimapCache.map!==map||minimapCache.positions!==fixedPositions||minimapCache.theme!==theme){
        const b=bounds(),ratio=Math.min(145/Math.max(b.w,200),85/Math.max(b.h,100)),ox=8-b.x*ratio,oy=8-b.y*ratio;
        const svg=[...(fixedPositions.frames||new Map()).values()].map(f=>'<rect x="'+(ox+f.x*ratio)+'" y="'+(oy+f.y*ratio)+'" width="'+f.width*ratio+'" height="'+f.height*ratio+'" fill="none" stroke="'+P.getColor(s,P.node(s,f.id))+'" stroke-width="1"/>').join('')+P.visible(s).map(viewNode).map(n=>'<rect x="'+(ox+n.x*ratio)+'" y="'+(oy+n.y*ratio)+'" width="'+Math.max(3,n.width*ratio)+'" height="'+Math.max(3,dimensions(n).height*ratio)+'" rx="1" fill="'+P.getColor(s,n)+'"/>').join('');
        map.innerHTML=svg+'<rect class="p-map-view"/>';minimapCache={map,positions:fixedPositions,theme,ratio,ox,oy,viewport:map.querySelector('.p-map-view')};
      }
      const {ratio,ox,oy,viewport}=minimapCache,attrs={x:ox-camera.x/camera.scale*ratio,y:oy-camera.y/camera.scale*ratio,width:stage.clientWidth/camera.scale*ratio,height:stage.clientHeight/camera.scale*ratio};
      for(const [k,v]of Object.entries(attrs))if(viewport.getAttribute(k)!==String(v))viewport.setAttribute(k,String(v));
    }
    function drawQuick(){
      const q=host.querySelector('.p-quick-actions');q.classList.toggle('edge-selected',!!selectedEdge);q.innerHTML=selectedEdge?'<strong>'+({association:T('参考连线'),layout:T('仅连接')}[selectedEdge.kind]||T('上下级连接'))+'</strong>'+button(T('删除这条线'),'delete-edge','data-edge-kind="'+selectedEdge.kind+'" data-id="'+selectedEdge.id+'"','close')+button(T('取消选择'),'clear-edge'):'';
    }
    function selectNode(id,add=false,open=false) {
      if(!getState().policies.some(n=>n.id===id))return;
      if(!add&&selected===id&&paneOpen===!!open&&!selectedEdge&&multi.size===1&&multi.has(id))return;
      if(!add)multi.clear(); multi.add(id);selected=id;selectedEdge=null;paneOpen=!!open;
      // Keep the actual pointer target and loaded images alive between the two taps.
      host.querySelectorAll('.p-node').forEach(el=>{const chosen=multi.has(el.dataset.id);el.classList.toggle('selected',chosen);el.setAttribute('aria-pressed',String(chosen));});
      drawEdges();drawQuick();const status=host.querySelector('#policy-selection-status');if(status&&!connectMode)status.textContent=T`${getState().policies.length}个节点 · 已选${multi.size}个`;
      drawPane();updateToolbar();
    }
    function parentItems(id,groupId,mode) {
      const state=getState();
      const layoutOnly=mode==='layout';
      const candidates=layoutOnly?P.layoutParentChoices(state,id,groupId):P.parentChoices(state,id,groupId);
      const empty=layoutOnly?T('不连接'):groupId?T('组内起点（承接组外依赖）'):T('无前置国策');
      return [['',empty],...candidates.map(p=>[p.id,p.id===groupId?T`${p.title}（连接整个组的外框）`:p.title])];
    }
    function parentFields(id,groupId,parentId,layoutParentId,pendingMode=''){
      const mode=pendingMode||(layoutParentId?'layout':'dependency');
      const anchorId=pendingMode?'':layoutParentId||parentId||'';
      return '<div class="p-parent-relation">'+select(T('前置国策'),'parentId',parentItems(id,groupId,mode),anchorId)+select(T('连接方式'),'parentMode',[['dependency',T('父子依赖')],['layout',T('仅连接')]],mode)+'</div>';
    }
    function updateParentOptions(form,id,preferred=form.elements.parentId.value){
      const parent=form.elements.parentId;
      const items=parentItems(id,form.elements.groupId.value||null,form.elements.parentMode.value);
      const anchorId=items.some(([value])=>value===preferred)?preferred:'';
      parent.innerHTML=options(items,anchorId);
      return anchorId;
    }
    function placementValues(fields){
      const anchorId=fields.parentId||null;
      const layoutOnly=fields.parentMode==='layout';
      return {groupId:fields.groupId||null,parentId:layoutOnly||anchorId===fields.groupId?null:anchorId,layoutParentId:layoutOnly?anchorId:null};
    }
    function colorField(label, name, value) {
      return T`<label class="p-field"><span>${label}</span><div class="p-color-input"><input type="color" name="${name}_picker" aria-label="${label}选色" value="${value === 'auto' ? '#b6b5a9' : value}"><input name="${name}" aria-label="${label}色值" value="${esc(value)}" placeholder="auto或#RRGGBB" maxlength="7"></div></label>`;
    }
    function drawPane() {
      const pane=host&&host.querySelector('.p-inspector');if(!pane)return;
      const n=current();pane.classList.toggle('open',!!n&&paneOpen);if(!n||!paneOpen){pane.innerHTML='';return;}
      const oldForm=pane.querySelector('#policy-properties'),sameNode=oldForm&&oldForm.dataset.id===n.id;
      const oldScroll=sameNode?pane.querySelector('.p-inspector-scroll').scrollTop:0,expanded=sameNode?[...pane.querySelectorAll('details[data-editor-section]')].map(d=>({key:d.dataset.editorSection,open:d.open})):[];
      const pendingMode=sameNode?oldForm.dataset.pendingParentMode:'';
      const s=getState(),cs=colorStyle(n),top=P.isTopGroup(s,n),peers=P.peers(s,n),index=peers.findIndex(p=>p.id===n.id),refs=s.policyAssociations.filter(l=>l.from===n.id||l.to===n.id);
      const details = (key, title, html, open = false) => optionFold(title, html,
        'data-editor-section="' + key + '" ' + (open ? 'open' : ''));
      const invalid=new Set(P.descendants(s,n.id)),groupItems=[['',T('不分组')],...s.policies.filter(p=>p.kind==='group'&&!invalid.has(p.id)).map(p=>[p.id,p.title])];
      const extraParents=n.kind==='group'?details('extra-parents',T('其他上级（可多选）'),T`<input type="hidden" name="additionalParentsEnabled" value="1">${P.extraParentChoices(s,n).filter(p=>p.id!==n.layoutParentId).map(p=>'<label class="p-check"><input type="checkbox" name="additionalParentIds" value="'+p.id+'" '+(n.additionalParentIds.includes(p.id)?'checked':'')+'><span>'+esc(p.title)+(p.kind==='group'?T(' · 国策组'):'')+'</span></label>').join('')}<p class="p-small">这些上级参与点亮和失约判定，连线接到组外框。取消勾选即可解除该线。</p>`,n.additionalParentIds.length>0):'';
      const disconnect=n.layoutParentId?button(T('解除仅连接'),'delete-edge','data-edge-kind="layout" data-id="'+n.id+'"'):n.parentId?button(T('解除与上级的连接'),'delete-edge','data-edge-kind="parent" data-id="'+n.id+'"'):'';
      const row=(key,glyph,title,html)=>'<details class="p-ed-row" data-editor-section="'+key+'"><summary>'+icon(glyph)+'<b>'+esc(title)+'</b><small data-row-value="'+key+'"></small></summary><div class="p-ed-row-body">'+html+'</div></details>';
      const isPolicy=n.kind==='policy';
      const parent=row('parent','layout',T('位置与分组'),T`${parentFields(n.id,n.groupId,n.parentId,n.layoutParentId,pendingMode)+select(n.kind==='group'?T('放进哪个大组'):T('属于哪个国策组'),'groupId',groupItems,n.groupId||'')+extraParents}<div class="p-sibling-order">${button(T('左移'),'move-left',index<=0?'disabled':'')}<span>同级第 ${index+1} / ${peers.length} 项</span>${button(T('右移'),'move-right',index>=peers.length-1?'disabled':'')}</div>${disconnect}`);
      const stateActions=isPolicy&&['draft','inactive'].includes(n.status)?button(n.status==='inactive'?T('重新点亮'):T.as('点亮','Light'),'activate','','check','primary'):isPolicy&&n.status==='active'?button(T.as('熄灭','Put out'),'fail',T('aria-label="熄灭这条国策"')):n.status==='frozen'?button(T('检查后继续'),'thaw','','check'):'';
      const budget=top?T`<div class="p-ed-card p-tolerance-row" data-editor-section="tolerance"><label for="policy-group-tolerance">整个组的容错<small>允许组内熄灭几条</small></label><input id="policy-group-tolerance" aria-label="允许组内熄灭几条" name="tolerance" type="number" min="0" max="1000" value="${n.tolerance}"><span>条</span></div>`:'';
      const save=T`<footer class="p-save-row" data-editor-section="finish">${button(T('归档'),'archive',T('aria-label="归档国策"'),'archive')}${button(T('删除'),'delete',T('aria-label="删除国策"'),'trash','danger')}<button type="submit" class="p-button primary">完成编辑</button></footer>`;
      const colors='<div class="p-ed-colors" data-editor-section="colors"><span class="p-ed-label">'+T('品质')+'</span><div class="p-quality-picker">'+s.policySettings.qualities.map(q=>'<button type="button" data-p="quality" data-quality="'+esc(q.id)+'" aria-pressed="'+(n.qualityId===q.id&&n.followQuality)+'" class="p-quality-choice '+(q.finish==='prismatic'?'prismatic ':'')+(n.qualityId===q.id&&n.followQuality?'on':'')+'" style="--quality:'+q.color+'"><i></i><span>'+esc(T.data(q.name))+'</span></button>').join('')+'</div></div>';
      const images=row('images','image',T('图标／图片'),(n.imageIds.length?'<div class="p-image-gallery">'+n.imageIds.map(id=>T`<div><img data-media="${esc(id)}" alt="节点图片"><button type="button" class="p-icon" data-p="remove-image" data-media="${esc(id)}" aria-label="移除此图片">${icon('close')}</button></div>`).join('')+'</div>':'')+'<div class="p-inline-actions">'+button(T('从图标库选择'),'choose-icon','','image')+button(T('上传图片'),'image','','plus')+'</div>'+(n.imageIds.length ? select(T('图片怎么摆'),'imageMode',[['icon',T('图标放在标题上方')],['banner',T('作为横幅插图')],['background',T('铺作卡片背景')]],n.imageMode)+'<div class="p-form-pair">'+input(T('上方图片宽度'),'imageSize',n.imageSize,'type="number" min="32" max="160"')+select(T('图片适配'),'imageFit',[['contain',T('显示完整图片')],['cover',T('填满区域')]],n.imageFit)+input(T('横幅最大高度（88为自动）'),'imageHeight',n.imageHeight,'type="number" min="60" max="400"')+input(T('背景图片浓度 / %'),'imageOpacity',n.imageOpacity,'type="number" min="0" max="65"')+'</div>' : ''));
      const style=row('style','palette',T('颜色与样式'),'<div class="p-form-pair">'+colorField(T('自选主色'),'color',cs.color)+select(T('卡片用色'),'colorStyle',[['solid',T('主色铺满卡片')],['tint',T('浅色卡片，彩色描边')]],n.colorStyle)+'</div>'+check(T('跟随上级的颜色'),'inheritColor',n.inheritColor)+'<div class="p-form-pair">'+input(T('字号'),'fontSize',n.fontSize,'type="number" min="12" max="40"')+select(T('字重'),'fontWeight',[[400,T('常规')],[600,T('中等')],[700,T('粗体')],[800,T('加粗')]],n.fontWeight)+input(T('卡片宽度'),'width',n.width,'type="number" min="150" max="600"')+select(T('卡片形状'),'shape',[['round',T('圆角')],['square',T('方角')],['pill',T('大圆角')]],n.shape)+colorField(T('卡片底色'),'fill',n.fill)+colorField(T('边框'),'borderColor',n.borderColor)+colorField(T('文字'),'textColor',n.textColor)+colorField(T('连线'),'lineColor',n.lineColor)+input(T('线条粗细'),'lineWidth',n.lineWidth,'type="number" min="1" max="8"')+'</div><div class="p-inline-actions">'+button(T('复制样式'),'copy-style')+button(T('粘贴样式'),'paste-style',clipboardStyle?'':'disabled')+button(T('应用到下级'),'branch-style')+'</div>');
      const references=row('references','link',T('参考连线'),refs.map(l=>{const other=P.node(s,l.from===n.id?l.to:l.from);return '<div class="p-reference-row"><span>'+esc(other.title)+'</span>'+button(T('删除连线'),'delete-edge','data-edge-kind="association" data-id="'+l.id+'"')+'</div>';}).join('')+button(T('添加参考连线'),'associate','','plus'));
      const extraRuntime=(s.policySettings.freezeEnabled?button(T('暂时停用这一支'),'freeze'):'')+(n.levelRules.length>n.reinforcement?button(T('增加一层保障'),'reinforce','','star'):'')+(n.timerMinutes?button(n.timer?T('取消这次时限'):T('开始这次限时'),'timer'):'');
      const protection=isPolicy?row('reinforcement','shield',T('保障与限时'),area(T('每增加一层保障，需要做到什么（一行一层）'),'levelRules',n.levelRules.join('\n'),'rows="3"')+select(T('没做到时怎么扣保障'),'releaseMode',[['base',T('用完保障，保留基础规则')],['one',T('只扣一层保障')]],n.releaseMode)+input(T('触发后多少分钟内完成（0为不限时）'),'timerMinutes',n.timerMinutes,'type="number" min="0" max="10080"')+(extraRuntime?'<div class="p-inline-actions">'+extraRuntime+'</div>':'')):'';
      const more=row('advanced','more',T('更多'),select(T('名片类型'),'kind',[['policy',T('国策')],['group',T('国策组')],['note',T('便签')]],n.kind)+(isPolicy?check(T('被动规则：没有触发时不用做'),'passive',n.passive):'')+'<div class="p-inline-actions">'+button(T('复制这一支'),'copy-branch')+'</div>');
      pane.innerHTML='<form id="policy-properties" class="p-editor" data-id="'+n.id+'" style="--node-color:'+cs.color+'"><header class="p-inspector-head"><div class="p-ed-top"><span class="p-state-label '+(n.status==='active'?'lit':'')+'">'+stateLabel(n)+'</span>'+stateActions+ib(T('关闭节点编辑'),'close-pane','','close')+'</div><input class="p-ed-title" name="title" aria-label="'+T('名称')+'" value="'+esc(n.title)+'" placeholder="'+T('给它起个名字')+'" maxlength="100" required></header><div class="p-inspector-scroll"><div class="p-ed-card">'+area(n.kind==='group'?T('这组共同的要求（可选）'):T('具体要做到什么'),'rule',n.rule,'maxlength="2000" rows="2"')+area(T('补充信息（可选）'),'notes',P.infoText(n),T('maxlength="12000" rows="2" placeholder="想到什么写什么：原因、场景、提醒……"'))+'</div>'+budget+colors+'<div class="p-ed-list">'+parent+images+style+protection+references+more+'</div></div>'+save+'</form>';
      paintRowValues(n);pane.querySelectorAll('.p-ed-card textarea').forEach(growText);
      const form=pane.querySelector('#policy-properties');if(pendingMode)form.dataset.pendingParentMode=pendingMode;form._baseline=propertyValues(form);expanded.forEach(saved=>{const d=pane.querySelector('details[data-editor-section="'+saved.key+'"]');if(d)d.open=saved.open;});pane.querySelector('.p-inspector-scroll').scrollTop=oldScroll;hydrateImages(pane);
    }
    function stateLabel(n){
      const s=getState(),held=n.kind==='policy'&&['active','frozen'].includes(n.status)?P.maintenance(n).current:0;
      if(n.kind==='group'){const h=P.groupHealth(s,n);return T`国策组 · 熄灭 ${h.failed} / ${h.total} · 容错 ${h.tolerance}`;}
      return (n.status==='active'&&n.kind==='policy'?icon('check'):'')+(n.kind==='note'?T('便签'):stateNames[n.status])+(held?T` · ${held} 天`:'');
    }
    // The list shows what each setting holds now, so it can be read without opening it.
    function paintRowValues(n){
      const pane=host&&host.querySelector('.p-inspector');if(!pane)return;
      const s=getState(),title=id=>{const p=s.policies.find(p=>p.id===id);return p?p.title:'';},refs=s.policyAssociations.filter(l=>l.from===n.id||l.to===n.id).length;
      const values={parent:title(n.parentId||n.layoutParentId)||title(n.groupId)||T('根节点'),images:n.imageIds.length?T`${n.imageIds.length} 张`:T('无'),style:n.inheritColor?T('跟随上级'):n.followQuality?T('跟随品质'):T('自定义'),references:refs?T`${refs} 条`:T('无'),reinforcement:[n.levelRules.length?T`保障 ${n.reinforcement}/${n.levelRules.length}`:'',n.timerMinutes?T`${n.timerMinutes} 分钟`:''].filter(Boolean).join(' · ')||T('未设置'),advanced:''};
      pane.querySelectorAll('[data-row-value]').forEach(el=>{el.textContent=values[el.dataset.rowValue]||'';});
    }
    function growText(el){if(!el.scrollHeight)return;el.style.height='auto';el.style.height=Math.min(260,el.scrollHeight+2)+'px';}
    function updateLiveInfo(){
      const n=current(),pane=host&&host.querySelector('.p-inspector.open');if(!n||!pane)return;
      const label=pane.querySelector('.p-state-label');if(label){label.classList.toggle('lit',n.status==='active');label.innerHTML=stateLabel(n);}
      paintRowValues(n);
    }
    function updateToolbar() {
      if (!host) return;
      [['undo', !undoStack.length], ['redo', !redoStack.length], ['child', !selected], ['properties', !selected]].forEach(([name, disabled]) => host.querySelectorAll('[data-p="' + name + '"]').forEach(b => b.disabled = disabled));
    }
    function archivedEntry(id) {
      return getState().policyLibrary.find(entry => entry.id === id && !entry.deletedAt);
    }
    function archiveSelection(entry) {
      if (!entry) return T('<span>双击国策查看归档详情</span>');
      const attrs = 'data-entry="' + esc(entry.id) + '"';
      return '<strong>' + esc(entry.node.title) + '</strong>' + button(T('详情'),'library-details',attrs) +
        button(T('恢复'),'restore-library',attrs) + button(T('删除'),'delete-library',attrs,'','danger');
    }
    function selectLibrary(entry) {
      librarySelected = entry.id;
      host.querySelectorAll('.p-bin-node').forEach(card => {
        const chosen = card.dataset.entry === entry.id;
        card.classList.toggle('selected',chosen);
        card.setAttribute('aria-pressed',String(chosen));
      });
      const footer = host.querySelector('.p-bin-selection');
      if (footer) footer.innerHTML = archiveSelection(entry);
    }
    function showArchiveDetails(entry) {
      const held = P.maintenance(entry.node, entry.archivedAt);
      const when = new Date(entry.archivedAt);
      const localTime = new Intl.DateTimeFormat(T.locale, {
        year:'numeric',month:T.lang==='en'?'short':'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false
      }).format(when);
      ctx.showDialog(entry.node.title, T`<dl class="archive-details"><div><dt>归档原因</dt><dd class="archive-reason">${esc(String(entry.reason || '').trim() || T('未填写'))}</dd></div><div><dt>归档时间</dt><dd><time datetime="${when.toISOString()}">${esc(localTime)}</time></dd></div><div><dt>维持记录</dt><dd>本轮 ${held.current} 天 · 累计 ${held.total} 天</dd></div><div><dt>失约次数</dt><dd>${entry.node.failureCount || 0} 次</dd></div></dl>`, null, false, 'dialog');
    }
    function archiveTime(at,withYear){
      const d=new Date(at),now=new Date(),opts={month:T.lang==='en'?'short':'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false};
      if(withYear||d.getFullYear()!==now.getFullYear())opts.year='numeric';
      return new Intl.DateTimeFormat(T.locale,opts).format(d);
    }
    function libraryForest(s){
      // Rebuild the archived parent/child outline. Parents are looked up in the
      // same archive batch first, so a branch archived together stays together.
      const entries=s.policyLibrary.filter(e=>!e.deletedAt);
      const find=(e,id)=>!id?null:entries.find(p=>p.id!==e.id&&p.node.id===id&&p.batchId===e.batchId)||entries.find(p=>p.id!==e.id&&p.node.id===id);
      const parentOf=new Map();
      entries.forEach(e=>{const ids=[e.originalParentId===undefined?e.node.parentId:e.originalParentId,...(e.originalAdditionalParentIds||e.node.additionalParentIds||[]),e.originalGroupId===undefined?e.node.groupId:e.originalGroupId];
        const p=ids.map(id=>find(e,id)).find(Boolean);if(p)parentOf.set(e.id,p.id);});
      // Break any cycle left by old data so every entry is reachable once.
      parentOf.forEach((_,id)=>{const seen=new Set([id]);let cur=parentOf.get(id);while(cur){if(seen.has(cur)){parentOf.delete(id);break;}seen.add(cur);cur=parentOf.get(cur);}});
      const kids=new Map();entries.forEach(e=>{const p=parentOf.get(e.id);if(p){if(!kids.has(p))kids.set(p,[]);kids.get(p).push(e);}});
      kids.forEach(list=>list.sort((a,b)=>(a.node.order||0)-(b.node.order||0)));
      const roots=entries.filter(e=>!parentOf.has(e.id)).sort((a,b)=>b.archivedAt-a.archivedAt);
      return {entries,roots,kids};
    }
    function originalPlaceText(s,entry){
      const parentId=entry.originalParentId===undefined?entry.node.parentId:entry.originalParentId,groupId=entry.originalGroupId===undefined?entry.node.groupId:entry.originalGroupId;
      const parts=[];
      if(parentId){const live=s.policies.find(n=>n.id===parentId||(entry.originalParentOriginId&&n.originId===entry.originalParentOriginId));const archived=!live&&s.policyLibrary.some(e=>!e.deletedAt&&e.node.id===parentId);parts.push(T`原在「${live?live.title:entry.originalParentTitle||T('已移除的国策')}」下${live?'':archived?T('（也在国策库）'):T('（已不在树上）')}`);}
      if(groupId){const live=s.policies.find(n=>n.kind==='group'&&(n.id===groupId||(entry.originalGroupOriginId&&n.originId===entry.originalGroupOriginId)));parts.push(T`原属「${live?live.title:entry.originalGroupTitle||T('已移除的组')}」组${live?'':T('（已不在树上）')}`);}
      return parts.length?parts.join(' · '):T('原在根节点');
    }
    function archiveItem(s,entry,kids,depth){
      const style=colorStyle(entry.node),open=librarySelected===entry.id,held=P.maintenance(entry.node,entry.archivedAt),rule=String(entry.node.rule||entry.node.notes||'').trim();
      const reason=String(entry.reason||'').trim(),children=kids.get(entry.id)||[],attrs='data-entry="'+esc(entry.id)+'"';
      const search=(entry.node.title+' '+rule+' '+reason).toLowerCase();
      return T`<li class="p-arc-item${open?' open':''}" ${attrs} data-search="${esc(search)}" style="--node-color:${style.color}"><button type="button" class="p-arc-card" ${attrs} aria-expanded="${open}"><span class="p-arc-title"><strong>${esc(entry.node.title)}</strong>${children.length?T`<small>${children.length} 个下级</small>`:''}</span>${rule?'<span class="p-arc-rule">'+esc(rule)+'</span>':''}<span class="p-arc-meta"><span>累计 ${held.total} 天</span><span>失约 ${entry.node.failureCount||0} 次</span></span></button><div class="p-arc-more"${open?'':' hidden'}><dl><div><dt>归档原因</dt><dd>${esc(reason||T('未填写'))}</dd></div><div><dt>归档时间</dt><dd>${esc(archiveTime(entry.archivedAt,true))}</dd></div><div><dt>维持天数</dt><dd>本轮 ${held.current} 天 · 累计 ${held.total} 天</dd></div><div><dt>原来位置</dt><dd>${esc(originalPlaceText(s,entry))}</dd></div></dl><div class="p-arc-actions">${button(T('恢复'),'restore-library',attrs,'undo','primary')}${button(T('删除'),'delete-library',attrs,'','danger')}</div></div>${children.length?'<ul class="p-arc-children">'+children.map(c=>archiveItem(s,c,kids,depth+1)).join('')+'</ul>':''}</li>`;
    }
    // ---- 2.11 library as a card slot: browse every policy as a card, and drag
    // archived ones from a slot under the canvas straight back onto the tree ----
    let libraryMode = 'cards', libraryFilter = 'all', slotOpen = false, slotDrag = null;
    const libEntries = s => s.policyLibrary.filter(e => !e.deletedAt).sort((a, b) => b.archivedAt - a.archivedAt);
    function cardMark(n) {
      const media = n.imageIds && n.imageIds[0];
      return '<span class="lib-mark" style="--node-color:' + P.getColor(getState(), n) + '">' + (media ? '<img data-media="' + esc(media) + '" alt="">' : icon(n.kind === 'group' ? 'folder' : 'star')) + '</span>';
    }
    function libraryCard(entry) {
      const n = entry.node, rule = String(n.rule || n.notes || '').trim(), held = P.maintenance(n, entry.archivedAt), branch = P.libraryBranch(getState(), entry.id).length;
      return T`<button type="button" class="lib-card off-tree" data-lib="entry" data-entry="${esc(entry.id)}" data-search="${esc((n.title + ' ' + rule + ' ' + (entry.reason || '')).toLowerCase())}" style="--node-color:${P.getColor(getState(), n)}"><span class="lib-top">${cardMark(n)}<span class="lib-tag off">还没上树</span></span><strong>${esc(n.title)}</strong>${rule ? '<span class="lib-rule">' + esc(rule) + '</span>' : ''}<span class="lib-meta">累计 ${held.total} 天 · 失约 ${n.failureCount || 0} 次${branch > 1 ? T` · 连同 ${branch - 1} 个下级` : ''}</span></button>`;
    }
    function treeCard(n) {
      const rule = String(n.rule || '').trim(), held = P.maintenance(n), label = n.status === 'active' ? T('已点亮') : n.status === 'frozen' ? T.as('暂停', 'Paused') : stateNames[n.status];
      return T`<button type="button" class="lib-card on-tree state-${n.status}" data-lib="node" data-id="${esc(n.id)}" data-search="${esc((n.title + ' ' + rule).toLowerCase())}" style="--node-color:${P.getColor(getState(), n)}"><span class="lib-top">${cardMark(n)}<span class="lib-tag on">${esc(label)}</span></span><strong>${esc(n.title)}</strong>${rule ? '<span class="lib-rule">' + esc(rule) + '</span>' : ''}<span class="lib-meta">在国策树上${['active', 'frozen'].includes(n.status) ? T` · ${held.current} 天` : ''}${n.reinforcement ? T` · 强化 +${n.reinforcement}` : ''}</span></button>`;
    }
    function drawLibrary(body) {
      if (libraryMode === 'outline') return drawLibraryOutline(body);
      const s = getState(), entries = libEntries(s), onTree = s.policies.filter(n => n.kind === 'policy');
      const cards = (libraryFilter === 'tree' ? [] : entries.map(libraryCard)).concat(libraryFilter === 'off' ? [] : onTree.map(treeCard));
      const chip = (key, label, count) => '<button type="button" class="lib-chip" data-p="lib-filter" data-filter="' + key + '" aria-pressed="' + (libraryFilter === key) + '">' + label + ' <small>' + count + '</small></button>';
      body.innerHTML = T`<section class="lib-page"><div class="lib-head"><div><h2>国策库</h2><span>${entries.length + onTree.length} 项国策</span></div><div class="lib-modes" role="radiogroup" aria-label="显示方式">${[['cards', T('卡片')], ['outline', T('归档关系')]].map(([k, n]) => '<button type="button" role="radio" data-p="lib-mode" data-mode="' + k + '" aria-checked="' + (libraryMode === k) + '">' + n + '</button>').join('')}</div></div><label class="lib-search">${icon('search')}<input type="search" id="library-card-search" placeholder="搜索名称、规则或归档原因" autocomplete="off"></label><div class="lib-chips">${chip('all', T('全部'), entries.length + onTree.length)}${chip('off', T('还没上树'), entries.length)}${chip('tree', T('在树上'), onTree.length)}</div>${cards.length ? T`<div class="lib-grid">${cards.join('')}</div><p class="lib-none" hidden>没有匹配的国策</p>` : '<div class="p-arc-empty">' + (libraryFilter === 'off' ? T('国策库里的国策都已经上树了。') : T('还没有国策。')) + '</div>'}${entries.length ? T('<p class="lib-hint">在国策树页点「国策库」打开卡槽，把还没上树的国策直接拖到树上。</p>') : ''}</section>`;
      hydrateImages(body);
      const grid = body.querySelector('.lib-grid');
      if (grid) grid.addEventListener('click', e => { const card = e.target.closest('.lib-card'); if (!card) return; if (card.dataset.lib === 'entry') libraryCardDialog(card.dataset.entry); else showOnTree(card.dataset.id); });
      const search = body.querySelector('#library-card-search');
      if (search) search.addEventListener('input', () => { const q = search.value.trim().toLowerCase(); let shown = 0; body.querySelectorAll('.lib-card').forEach(c => { const hit = !q || c.dataset.search.includes(q); c.hidden = !hit; if (hit) shown++; }); const none = body.querySelector('.lib-none'); if (none) none.hidden = shown > 0; });
    }
    function showOnTree(id) {
      view = 'tree'; renderView(); paintCultivation();
      const n = getState().policies.find(x => x.id === id); if (!n) return;
      selectNode(id, false, false); requestAnimationFrame(() => centerOn(n));
    }
    function libraryCardDialog(entryId) {
      const entry = archivedEntry(entryId); if (!entry) return;
      const held = P.maintenance(entry.node, entry.archivedAt), rule = String(entry.node.rule || '').trim();
      ctx.showDialog(entry.node.title, T`${rule ? '<p class="lib-dialog-rule">' + esc(rule) + '</p>' : ''}<dl class="archive-details"><div><dt>归档原因</dt><dd class="archive-reason">${esc(String(entry.reason || '').trim() || T('未填写'))}</dd></div><div><dt>归档时间</dt><dd>${esc(archiveTime(entry.archivedAt, true))}</dd></div><div><dt>维持记录</dt><dd>本轮 ${held.current} 天 · 累计 ${held.total} 天</dd></div><div><dt>失约次数</dt><dd>${entry.node.failureCount || 0} 次</dd></div><div><dt>原来位置</dt><dd>${esc(originalPlaceText(getState(), entry))}</dd></div></dl><div class="dialog-actions"><button type="button" class="button danger" data-libdlg="delete">删除</button><button type="button" class="button" data-libdlg="slot">去树上拖放</button><button type="button" class="button primary" data-libdlg="restore">恢复…</button></div>`, null, false, 'dialog');
      const box = document.getElementById('dialog');
      box.querySelectorAll('[data-libdlg]').forEach(b => b.addEventListener('click', async () => {
        try {
          const what = b.dataset.libdlg;
          if (what === 'restore') restoreLibrary(entryId);
          else if (what === 'delete') await actionByName('delete-library', { dataset: { entry: entryId } });
          else { ctx.closeDialog(); slotOpen = true; view = 'tree'; renderView(); paintCultivation(); }
        } catch (error) { ctx.toast(error.message); }
      }));
    }
    function drawSlot() {
      const stage = host && host.querySelector('.p-stage'), workspace = host && host.querySelector('.p-workspace'); if (!workspace) return;
      let slot = workspace.querySelector('.p-slot');
      const toggle = host.querySelector('[data-p="slot"]'); if (toggle) toggle.setAttribute('aria-pressed', String(slotOpen));
      const open = slotOpen && view === 'tree';
      if (stage && stage.classList) stage.classList.toggle('has-slot', open); if (workspace.classList) workspace.classList.toggle('has-slot', open);
      if (!open) { if (slot && typeof slot.remove === 'function') slot.remove(); return; }
      const entries = libEntries(getState());
      const html = T`<div class="p-slot-head"><strong>国策库 · 还没上树 <small>${entries.length}</small></strong><span>按住卡片拖到国策上=挂到它下面，拖到空白处=作为根节点</span>${ib(T('收起国策库'), 'slot', '', 'close')}</div>${entries.length ? '<div class="p-slot-cards">' + entries.map(e => { const n = e.node, branch = P.libraryBranch(getState(), e.id).length; return T`<div class="slot-card" role="button" tabindex="0" data-entry="${esc(e.id)}" style="--node-color:${P.getColor(getState(), n)}" aria-label="${esc(n.title)}：按住拖到树上，点按查看">${cardMark(n)}<strong>${esc(n.title)}</strong><small>${branch > 1 ? T`连同 ${branch - 1} 个下级` : T`累计 ${P.maintenance(n, e.archivedAt).total} 天`}</small></div>`; }).join('') + '</div>' : T('<p class="p-slot-empty">国策库里的国策都已经上树了</p>')}`;
      if (!slot) { slot = document.createElement('div'); slot.className = 'p-slot'; workspace.appendChild(slot); bindSlot(slot); }
      slot.innerHTML = html; hydrateImages(slot);
    }
    function bindSlot(slot) {
      slot.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { e.stopPropagation(); actionByName(b.dataset.p, b).catch(error => ctx.toast(error.message)); } });
      slot.addEventListener('keydown', e => { const card = e.target.closest('.slot-card'); if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); libraryCardDialog(card.dataset.entry); } });
      slot.addEventListener('pointerdown', e => {
        const card = e.target.closest('.slot-card'); if (!card || e.button > 0) return;
        slotDrag = { card, id: card.dataset.entry, pointerId: e.pointerId, x: e.clientX, y: e.clientY, started: false, target: null, root: false, timer: setTimeout(() => { if (slotDrag && !slotDrag.started) startSlotDrag(e.clientX, e.clientY); }, 320) };
      });
      slot.addEventListener('pointermove', e => {
        const d = slotDrag; if (!d || d.pointerId !== e.pointerId) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.started) { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { clearTimeout(d.timer); slotDrag = null; return; } if (dy < -10 && Math.abs(dy) > Math.abs(dx)) startSlotDrag(e.clientX, e.clientY); else return; }
        e.preventDefault(); moveSlotDrag(e.clientX, e.clientY);
      });
      const end = async e => {
        const d = slotDrag; if (!d || d.pointerId !== e.pointerId) return; clearTimeout(d.timer); slotDrag = null;
        if (!d.started) { if (e.type === 'pointerup') libraryCardDialog(d.id); return; }
        const { target, root } = d; finishSlotGhost(d);
        if (e.type !== 'pointerup' || (!target && !root)) return;
        try { await dropEntry(d.id, target); } catch (error) { ctx.toast(error.message); }
      };
      slot.addEventListener('pointerup', end); slot.addEventListener('pointercancel', end);
    }
    function startSlotDrag(x, y) {
      const d = slotDrag; if (!d || d.started) return; d.started = true;
      try { d.card.setPointerCapture(d.pointerId); } catch (_) {}
      const r = d.card.getBoundingClientRect(), ghost = d.card.cloneNode(true);
      ghost.classList.add('slot-ghost'); ghost.style.width = r.width + 'px'; d.dx = x - r.left; d.dy = y - r.top; d.ghost = ghost;
      document.body.appendChild(ghost); d.card.classList.add('slot-lifted'); host.querySelector('.p-stage')?.classList.add('slot-dragging');
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {}
      moveSlotDrag(x, y);
    }
    function moveSlotDrag(x, y) {
      const d = slotDrag; if (!d || !d.ghost) return;
      d.ghost.style.transform = 'translate(' + (x - d.dx) + 'px,' + (y - d.dy) + 'px) rotate(-2deg)';
      const under = document.elementFromPoint(x, y), stage = host.querySelector('.p-stage');
      const node = under && under.closest('.p-stage .p-node'), inSlot = under && under.closest('.p-slot');
      const target = node && !node.classList.contains('p-drag-ghost') ? node.dataset.id : null, root = !target && !inSlot && !!under && !!stage && stage.contains(under);
      if (target !== d.target) { host.querySelectorAll('.p-node.slot-target').forEach(el => el.classList.remove('slot-target')); if (node && target) node.classList.add('slot-target'); }
      d.target = target; d.root = root; if (stage) stage.classList.toggle('slot-root', root);
      d.ghost.dataset.hint = target ? T`挂到「${(getState().policies.find(n => n.id === target) || {}).title}」下面` : root ? T('作为根节点放回') : T('松手取消');
      d.ghost.classList.toggle('will-drop', !!(target || root));
    }
    function finishSlotGhost(d) {
      if (d.ghost) d.ghost.remove(); d.card.classList.remove('slot-lifted');
      const stage = host && host.querySelector('.p-stage'); if (stage) stage.classList.remove('slot-dragging', 'slot-root');
      host && host.querySelectorAll('.p-node.slot-target').forEach(el => el.classList.remove('slot-target'));
    }
    async function dropEntry(entryId, targetId) {
      const s = getState(), entry = archivedEntry(entryId); if (!entry) return;
      const target = targetId && s.policies.find(n => n.id === targetId), branch = P.libraryBranch(s, entryId).length > 1, before = new Set(s.policies.map(n => n.id));
      await perform({ type: 'policy_restore_library', entryId, branch, parentId: target && target.kind !== 'group' ? target.id : null, groupId: target && target.kind === 'group' ? target.id : null, keepHierarchy: branch, keepGroups: false, keepReferences: false });
      const made = getState().policies.find(n => !before.has(n.id) && n.originId === entry.node.originId) || getState().policies.find(n => !before.has(n.id));
      drawSlot();
      if (made) { selectNode(made.id, false, false); requestAnimationFrame(() => centerOn(made)); }
      ctx.toast(target ? T`已挂到「${target.title}」下面，点亮后生效` : T('已作为根节点放回树上，点亮后生效'));
    }
    function centerOn(n) {
      const stage = host && host.querySelector('.p-stage'), world = host && host.querySelector('.p-world'); if (!stage || !world) return;
      const v = viewNode(n), h = dimensions(v).height; camera.scale = Math.max(camera.scale, .6);
      camera.x = stage.clientWidth / 2 - (v.x + v.width / 2) * camera.scale; camera.y = stage.clientHeight * .4 - (v.y + h / 2) * camera.scale;
      if (!reducedMotion()) { world.classList.add('is-anchoring'); setTimeout(() => world.classList.remove('is-anchoring'), 480); }
      applyCamera(); drawMinimap(); saveCamera();
    }
    function drawLibraryOutline(body){
      if(binSizeObserver)binSizeObserver.disconnect();if(binGeometryFrame!=null){cancelAnimationFrame(binGeometryFrame);binGeometryFrame=null;}
      const s=getState(),{entries,roots,kids}=libraryForest(s);if(!entries.some(e=>e.id===librarySelected))librarySelected=null;
      const size=root=>{let n=1;(kids.get(root.id)||[]).forEach(c=>n+=size(c));return n;};
      const branches=roots.map(root=>{const total=size(root);
        return T`<article class="p-arc-branch"><header class="p-arc-branch-head"><span>${esc(archiveTime(root.archivedAt))} 归档</span>${total>1?T`<span>整支 ${total} 条</span>`:''}<span class="p-arc-place">${esc(originalPlaceText(s,root))}</span></header><ul class="p-arc-tree">${archiveItem(s,root,kids,0)}</ul></article>`;}).join('');
      body.innerHTML=T`<section class="p-arc-page"><div class="lib-modes outline-switch" role="radiogroup" aria-label="显示方式"><button type="button" role="radio" data-p="lib-mode" data-mode="cards" aria-checked="false">卡片</button><button type="button" role="radio" data-p="lib-mode" data-mode="outline" aria-checked="true">归档关系</button></div><div class="p-arc-head"><div><h2>国策库</h2><span>${entries.length} 条归档${roots.length&&roots.length!==entries.length?T` · ${roots.length} 支`:''}</span></div>${entries.length?T('<label class="p-arc-search"><span class="visually-hidden">搜索国策库</span><input type="search" id="library-search" placeholder="搜索名称、规则或原因" autocomplete="off"></label>'):''}</div>${entries.length?T`<p class="p-arc-hint">点开一条查看归档原因、维持天数，并可恢复或删除。恢复默认带上整支下级并回到原位置。</p><div class="p-arc-list">${branches}</div><p class="p-arc-none" hidden>没有匹配的归档国策</p>`:T('<div class="p-arc-empty">还没有归档的国策。<br>在国策树里打开一条国策，点「归档」即可移到这里。</div>')}</section>`;
      const list=body.querySelector('.p-arc-list');
      if(list)list.addEventListener('click',e=>{
        if(e.target.closest('[data-p]'))return;const card=e.target.closest('.p-arc-card');if(!card)return;
        const id=card.dataset.entry,next=librarySelected===id?null:id;librarySelected=next;
        list.querySelectorAll('.p-arc-item').forEach(item=>{const open=item.dataset.entry===next;item.classList.toggle('open',open);item.querySelector(':scope>.p-arc-card').setAttribute('aria-expanded',String(open));item.querySelector(':scope>.p-arc-more').hidden=!open;});
      });
      const search=body.querySelector('#library-search');
      if(search)search.addEventListener('input',()=>{
        const q=search.value.trim().toLowerCase();let shown=0;
        body.querySelectorAll('.p-arc-branch').forEach(branch=>{const hit=!q||[...branch.querySelectorAll('.p-arc-item')].some(item=>item.dataset.search.includes(q));branch.hidden=!hit;if(hit)shown++;});
        body.querySelector('.p-arc-none').hidden=shown>0;
      });
    }
    function drawInsights(body) {
      const s = getState(), m = P.insights(s), owned = P.ownedPolicies(s), failures = new Map(); s.policyEvents.filter(e => ['violated','archived'].includes(e.type) && owned(e)).forEach(e => failures.set(e.originId, { title: e.title, count: (failures.get(e.originId) || { count: 0 }).count + 1 }));
      body.innerHTML = T`<section class="p-subpage"><h2>国策实践统计</h2><div class="p-stat-grid">${[[T('已点亮'), m.active], [T('冻结 / 待复验'), m.frozen + ' / ' + m.reviews], [T('近14天达标'), m.passes], [T('近14天违反'), m.failures], [T('被动国策'), m.passive], [T('有强化储备'), m.strengthened], [T('国策库'), m.library], [T('已结束轮次'), m.runs]].map(([label, value]) => '<div><span>' + label + '</span><strong>' + value + '</strong></div>').join('')}</div><h3>自己需要回顾的节点</h3>${[...failures.values()].sort((a, b) => b.count - a.count).slice(0, 12).map(r => T`<div class="p-summary-row"><strong>${esc(r.title)}</strong><span>${r.count}次违反记录</span></div>`).join('') || T('<p class="p-small">暂无违反记录。</p>')}<p class="p-small">这里只统计你的实际记录，国策内容和修改方向由你自己决定。</p></section>`;
    }
    function drawLinks(body) {
      const s = getState(), targets = s.chains.filter(c => !c.archived).map(c => [c.id, T`链条 · ${c.name}`]).concat(s.nodes.filter(n => n.nodeType === 'group' && !n.archived).map(n => [n.id, T`任务群 · ${n.name}`]));
      body.innerHTML = T`<section class="p-subpage"><h2>自己的任务联动</h2><form id="policy-link-form" class="p-link-form">${select(T('国策节点'), 'nodeId', [['', T('请选择')], ...s.policies.filter(n => n.kind === 'policy').map(n => [n.id, n.title])], '')}${select(T('关联任务'), 'targetId', [['', T('请选择')], ...targets], '')}${select(T('触发事件'), 'trigger', [['task_completed', T('任务完成')], ['task_interrupted', T('任务中断')], ['group_cycle_completed', T('任务群完成一轮')], ['policy_executed', T('国策确认达标')]], 'task_completed')}${select(T('产生的动作'), 'effect', [['mark_done', T('标记国策达标')], ['mark_failed', T('标记国策违反')], ['prompt_start', T('提示开始任务')], ['prompt_reserve', T('提示预约任务')]], 'mark_done')}${select(T('执行方式'), 'mode', [['confirm', T('先提示确认')], ['auto', T('自动执行国策判定')]], 'confirm')}<button class="p-button primary" type="submit">新增联动</button></form><div class="p-link-list">${s.policyLinks.map(l => { const n = s.policies.find(n => n.id === l.nodeId), task = s.chains.find(c => c.id === l.targetId) || s.nodes.find(c => c.id === l.targetId); return '<article class="p-link-row"><div><strong>' + esc(n ? n.title : T('已移除国策')) + ' ↔ ' + esc(task ? task.name : T('已归档任务')) + '</strong><p>' + esc({ task_completed: T('任务完成'), task_interrupted: T('任务中断'), group_cycle_completed: T('群组完成'), policy_executed: T('国策达标') }[l.trigger]) + ' → ' + esc({ mark_done: T('国策达标'), mark_failed: T('国策违反'), prompt_start: T('提示开始'), prompt_reserve: T('提示预约') }[l.effect]) + ' · ' + (l.mode === 'auto' ? T('自动') : T('需确认')) + (l.enabled ? '' : T(' · 已停用')) + '</p></div>' + button(T('移除'), 'unlink', attr(l.id)) + '</article>'; }).join('') || T('<div class="p-empty-list">还没有联动，按自己的需要配置。</div>')}</div></section>`;
    }
    function drawSettings(body) {
      const config = getState().policySettings;
      const colors = '<div id="policy-quality-settings">' + config.qualities.map(q =>
        T`<div class="p-quality-row" data-quality="${esc(q.id)}" data-finish="${esc(q.finish||'solid')}"><input class="p-quality-name" aria-label="分类名称${esc(T.data(q.name))}" value="${esc(T.data(q.name))}" maxlength="30" required><input type="color" class="p-quality-color" aria-label="分类颜色${esc(T.data(q.name))}" value="${q.color}">${ib(T`移除分类${esc(T.data(q.name))}`,'remove-quality','data-quality="' + esc(q.id) + '"','close')}</div>`
      ).join('') + '</div>' + button(T('添加分类'),'add-quality','','plus');
      const freeze = check(T('允许暂时停用'),'freezeEnabled',config.freezeEnabled) +
        area(T('适用条件'),'freezeRule',config.freezeRule,'rows="2" maxlength="600"');
      body.innerHTML = T`<section class="p-subpage"><h2>国策设置</h2><form id="policy-settings-form" class="p-settings-form">${select(T('点亮限制'),'mode',[['strict',T('每天最多点亮一条')],['free',T('不限')]],config.mode)}${check(T('显示参考线'),'showAssociations',config.showAssociations)}${optionFold(T('分类配色'),colors)}${optionFold(T.as('暂时停用', 'Pausing'),freeze)}<div class="p-form-submit"><button type="submit" class="p-button primary">保存</button></div></form></section>`;
    }
    // Interaction and export methods are defined below.
    function updateSaveStatus(message) { const el = host && host.querySelector('#policy-save-status'); if (el) el.textContent = message; }
    function propertyValues(form) {
      const fields=new FormData(form),d=Object.fromEntries(fields),patch={};
      ['title', 'rule', 'kind', 'shape', 'color', 'fill', 'textColor', 'borderColor', 'lineColor', 'lineStyle', 'releaseMode', 'imageMode', 'imageFit', 'colorStyle'].forEach(k => { if (d[k] != null) patch[k] = d[k]; });
      ['fontSize', 'fontWeight', 'width', 'lineWidth', 'imageHeight', 'tolerance', 'timerMinutes', 'imageSize', 'imageOpacity'].forEach(k => { if (d[k] != null) patch[k] = Number(d[k]); });
      Object.assign(patch,placementValues(d),{relation:'branch'});
      if(form.dataset.pendingParentMode&&!d.parentId){
        // Keep the saved link while the other mode is waiting for a valid anchor.
        const saved=getState().policies.find(n=>n.id===form.dataset.id);
        if(saved&&(saved.groupId||null)===patch.groupId){
          patch.parentId=saved.parentId||null;
          patch.layoutParentId=saved.layoutParentId||null;
        }
      }
      if(d.additionalParentsEnabled==='1')patch.additionalParentIds=fields.getAll('additionalParentIds').filter(id=>id!==patch.parentId&&id!==patch.layoutParentId);
      patch.inheritColor = d.inheritColor === 'on'; patch.passive = d.passive === 'on';
      patch.levelRules = String(d.levelRules || '').split('\n').map(x => x.trim()).filter(Boolean);
      if (d.notes != null) patch.notes = d.notes;
      return patch;
    }
    async function saveProperties(form, changedName = '') {
      const id = form.dataset.id, original = getState().policies.find(n => n.id === id); if (!original) return;
      const values = propertyValues(form), baseline = form._baseline || values, patch = {};
      Object.keys(values).forEach(k => { if (JSON.stringify(values[k]) !== JSON.stringify(baseline[k])) patch[k] = values[k]; });
      if (patch.notes !== undefined && original.customFields.length) patch.customFields = [];
      if (changedName === 'color') { patch.followQuality = false; patch.inheritColor = false; }
      if (patch.title !== undefined && !patch.title.trim()) throw new Error(T('名称不能为空，修改尚未保存'));
      const changed = Object.keys(patch).some(k => JSON.stringify(patch[k]) !== JSON.stringify(original[k])); if (!changed) return;
      updateSaveStatus(T('正在保存…'));
      try { await perform({ type: 'policy_edit', id, patch }, true, !['parentId','parentMode','additionalParentIds','groupId','kind','color','inheritColor'].includes(changedName)); if (form.isConnected) { const latest = propertyValues(form); Object.keys(values).forEach(k => { if (JSON.stringify(latest[k]) === JSON.stringify(values[k])) baseline[k] = P.clone(values[k]); }); form._baseline = baseline; } updateSaveStatus(T('已保存在本机')); }
      catch (error) { if (!form.isConnected && getState().policies.some(n => n.id === id)) { selected = id; paneOpen = true; drawPane(); const restored = host.querySelector('#policy-properties'); Object.entries(patch).forEach(([key, value]) => { const el = restored && restored.elements.namedItem(key); if (el && typeof value !== 'object') { if (el.type === 'checkbox') el.checked = !!value; else el.value = value; } }); } updateSaveStatus(T('未保存的输入已暂留，请检查后再次保存')); throw error; }
    }
    async function add(kind='policy',parentId=null,point=null) {
      const parent=parentId?P.node(getState(),parentId):null,label=kind==='group'?T('国策组'):kind==='note'?T('便签'):T('国策'),qualities=getState().policySettings.qualities;
      const defaultQ=parent?colorStyle(parent).quality:qualities.find(q=>q.id==='rare'),defaultColor=parent?P.getColor(getState(),parent):defaultQ?defaultQ.color:'#39c85a';
      const defaultParent=parentId||'',defaultGroup=parent?(parent.kind==='group'?parent.id:parent.groupId||''):'';
      const placement=parentFields(null,defaultGroup||null,defaultParent,null)+select(T('属于哪个国策组'),'groupId',[['',T('不分组')],...getState().policies.filter(n=>n.kind==='group').map(n=>[n.id,n.title])],defaultGroup);
      const colorHtml=T`<section class="p-new-colors"><strong>卡片配色</strong><input type="hidden" name="qualityId" value="${esc(defaultQ?defaultQ.id:'')}"><div class="p-quality-picker">${qualities.map(q=>'<button type="button" data-new-quality="'+q.id+'" class="p-quality-choice '+(q.finish==='prismatic'?'prismatic ':'')+'" style="--quality:'+q.color+'"><i></i>'+esc(T.data(q.name))+'</button>').join('')}</div>${colorField(T('自选颜色'),'color',defaultColor)}</section>`;
      const imageHtml=T`<div class="p-inline-actions">${button(T('从图标库选择'),'new-icon','','image')}<span class="p-new-icon-name" role="status"></span></div><input type="hidden" name="iconId"><label class="p-field"><span>上传图片（可选）</span><input type="file" name="imageFile" accept="image/png,image/jpeg,image/webp,image/gif"></label>`;
      ctx.form(T`添加${label}`,input(T('名称'),'title','',T('required maxlength="100" placeholder="给它起个名字"'))+area(kind==='group'?T('这组共同的要求（可选）'):T('具体要做到什么'),'rule','','maxlength="2000" rows="2"') + optionFold(T('位置与分组'),placement) +
        optionFold(T('配色与图片'),colorHtml+imageHtml),T('确定添加'),async d=>{
        const q=qualities.find(q=>q.id===d.qualityId),node={kind,title:d.title.trim(),rule:d.rule,...placementValues(d),x:0,y:0,imageMode:'icon',qualityId:q?q.id:'',followQuality:!!q,color:q?q.color:d.color,inheritColor:false},media=[];
        const libraryIcon=getState().policyIcons.find(i=>i.id===d.iconId&&!i.deletedAt);if(libraryIcon)node.imageIds=[libraryIcon.mediaId];
        if(d.imageFile&&d.imageFile.size){const image=await S.addImage(d.imageFile);media.push(image);node.imageIds=[image.id];}
        const count=getState().policies.length;await perform({type:'policy_create',node,media},true);selected=getState().policies[count].id;multi=new Set([selected]);paneOpen=false;ctx.closeDialog();refresh();fit();ctx.toast(T`${label}已添加`);
      },'dialog');
      const form=document.querySelector('#modal-form');
      function paint() {
        form.querySelectorAll('[data-new-quality]').forEach(button => {
          const chosen = button.dataset.newQuality === form.elements.qualityId.value;
          button.classList.toggle('on', chosen);
          button.setAttribute('aria-pressed', String(chosen));
        });
      }
      form.addEventListener('click',e=>{
        const qButton=e.target.closest('[data-new-quality]');
        if(qButton){const q=qualities.find(q=>q.id===qButton.dataset.newQuality);form.elements.qualityId.value=q.id;form.elements.color.value=q.color;paint();}
        if(e.target.closest('[data-p="new-icon"]'))iconsUI.openPicker(icon=>{
          if(!form.isConnected)return;
          form.elements.iconId.value=icon.id;
          form.elements.imageFile.value='';
          form.querySelector('.p-new-icon-name').textContent=icon.name;
        });
      });
      form.addEventListener('input',e=>{if(e.target.name==='color_picker'){form.elements.color.value=e.target.value;form.elements.qualityId.value='';}else if(e.target.name==='color')form.elements.qualityId.value='';paint();});
      for(const name of ['groupId','parentMode'])form.elements[name].addEventListener('change',()=>updateParentOptions(form,null));
      form.elements.imageFile.addEventListener('change',()=>{if(form.elements.imageFile.files.length){form.elements.iconId.value='';form.querySelector('.p-new-icon-name').textContent='';}});paint();
    }
    async function undo(redo = false) {
      const from = redo ? redoStack : undoStack, to = redo ? undoStack : redoStack; if (!from.length) return;
      const snapshot = from[from.length - 1], before = P.editorSnapshot(getState());
      await ctx.commit({ type: 'policy_restore_editor', snapshot }, false); from.pop(); to.push(before);
      if (!getState().policies.some(n => n.id === selected)) { selected = null; multi.clear(); paneOpen = false; }
      refresh();
    }
    function confirmActivate() {
      const n = current(); P.activationAllowed(getState(), n, Date.now());
      ctx.form(T`点亮「${n.title}」`, '<p>' + esc(n.rule) + '</p>' + check(T('我确认今天已经做到了这条国策的要求'), 'verified', false) + '<p class="small-muted">' + (getState().policySettings.mode === 'strict' ? T('每天最多点亮一条。还没点亮的内容可以随时改。') : T('当前为自由模式。')) + '</p>', T('正式点亮'), async d => { await perform({ type: 'policy_activate', id: n.id, verified: d.verified === 'on' }); ctx.closeDialog(); ctx.toast(T('已点亮，保留今天的实践记录')); }, 'dialog');
    }
    function confirmFailure(archive=false){
      const n=current(),ids=P.descendants(getState(),n.id),scope=archive&&n.kind==='group'?select(T('归档范围'),'scope',[['group',T('仅归档这个组，保留下面的国策')],['branch',T('归档这个组和整条分支')]],'group'):'';
      const description = archive ? (n.kind === 'group' ? '' : ids.length > 1 ? T`这一条和 ${ids.length-1} 条下级将移入国策库。` : '') :
        T('此国策和依赖它的下级将熄灭，卡片仍留在树上。');
      ctx.form(T`${archive?T('归档'):T.as('熄灭', 'Put out')}「${n.title}」`,scope+(description?'<p>'+description+'</p>':'')+area(T('原因（选填）'),'reason','','rows="2" maxlength="600"'),archive?T('确定归档'):T('确定熄灭'),async d=>{const known=new Set(getState().policyEvents.map(e=>e.id));await perform({type:archive?'policy_archive':'policy_fail',id:n.id,reason:d.reason,groupOnly:d.scope==='group'});ctx.closeDialog();if(archive){selected=null;multi.clear();paneOpen=false;}refresh();const loss=!archive&&getState().policyEvents.find(e=>!known.has(e.id)&&['violated','reinforcement_used'].includes(e.type)&&lossValue(e)>0);if(loss)reviewForm(loss.id,true);},'dialog');
    }
    function confirmFreeze() {
      const n = current(), until = new Date(Date.now() + 86400000); until.setMinutes(until.getMinutes() - until.getTimezoneOffset());
      const value = until.toISOString().slice(0, 16), ids = P.descendants(getState(), n.id).filter(id => P.node(getState(), id).status === 'active');
      ctx.form(T('暂时停用这一支'), T`<p>${esc(n.title)} · ${ids.length}条已点亮国策</p>${input(T('何时检查恢复'), 'until', value, 'type="datetime-local" required')}${area(T('这次暂停的原因和依据'), 'rule', getState().policySettings.freezeRule, 'maxlength="600" rows="3" required')}`, T('确定暂时停用'), async d => { await perform({ type: 'policy_freeze', id: n.id, ids, until: new Date(d.until).getTime(), rule: d.rule }); ctx.closeDialog(); }, 'dialog');
    }
    function confirmThaw() {
      const n=current(),all=P.descendants(getState(),n.id).map(id=>P.node(getState(),id)).filter(p=>p.status==='frozen'),nodes=all.filter(p=>p.kind!=='group');
      ctx.form(T('检查哪些国策可以继续'), T`<p>勾选本次已重新满足的国策。未勾选项会按你的规则判定，父节点回退会影响其后续依赖。</p>${nodes.map(p => '<label class="check-label"><input type="checkbox" name="pass_' + p.id + '"><span>' + esc(p.title) + '</span></label>').join('')}`, T('确定检查结果'), async d => { await perform({ type: 'policy_thaw', id: n.id, ids: all.map(n=>n.id), passedIds: nodes.filter(n => d['pass_' + n.id] === 'on').map(n => n.id) }); ctx.closeDialog(); }, 'dialog');
    }
    function restoreLibrary(entryId) {
      const s = getState(), entry = archivedEntry(entryId);
      if (!entry) return;
      const oldParentId = entry.originalParentId === undefined ? entry.node.parentId : entry.originalParentId;
      const oldGroupId = entry.originalGroupId === undefined ? entry.node.groupId : entry.originalGroupId;
      const oldParent = s.policies.find(n => n.id === oldParentId || (entry.originalParentOriginId && n.originId === entry.originalParentOriginId));
      const oldGroup = s.policies.find(n => n.kind === 'group' && (n.id === oldGroupId || (entry.originalGroupOriginId && n.originId === entry.originalGroupOriginId)));
      const parentsFor = group => [['',group ? T('组内起点') : T('根节点')],
        ...P.parentChoices(s,null,group).map(n => [n.id,n.title + (n === oldParent ? T('（原上级）') : '')])];
      const groups = [['',T('不分组')],...s.policies.filter(n => n.kind === 'group')
        .map(n => [n.id,n.title + (n === oldGroup ? T('（原组）') : '')])];
      const count = P.libraryBranch(s,entryId).length;
      // A parent's archived children come back with it by default.
      const scope = count > 1 ? select(T('范围'),'scope',[['branch',T`整支 · ${count} 条（含下级）`],['one',T('仅这一条')]],'branch') : '';
      const originalText = originalPlaceText(s,entry);
      const lost = (oldParentId && !oldParent) || (oldGroupId && !oldGroup);
      const place = select(T('恢复到'),'place',[['original',T('原位置')],['custom',T('自选位置')]],'original') +
        '<p class="p-restore-note" data-place-note>' + esc(originalText) + (lost ? T('。原来的上级或组已不在树上，这部分会放到根节点。') : T('。')) +
        (count > 1 ? T('下级之间的父子关系、原分组和参考线一并保留。') : '') + '</p>';
      const custom = '<div class="p-restore-custom" hidden>' +
        select(T('恢复到组'),'groupId',groups,'') + select(T('前置国策'),'parentId',parentsFor(null),'') +
        (scope ? '<div class="branch-restore-options">' + check(T('保留父子关系'),'keepHierarchy',true) +
          check(T('保留原分组'),'keepGroups',false) + '</div>' : '') +
        check(T('恢复参考线'),'keepReferences',false) + '</div>';
      ctx.form(T`恢复「${entry.node.title}」`,T`${scope + place + custom}<p class="small-muted">恢复后为候选状态，需重新点亮。</p>`,T('恢复'),async data => {
        const before = new Set(getState().policies.map(n => n.id)), branch = data.scope ? data.scope === 'branch' : false, original = data.place !== 'custom';
        await perform(original ? {type:'policy_restore_library',entryId,branch,original:true} : {
          type:'policy_restore_library',entryId,branch,
          parentId:data.parentId || null, groupId:data.groupId || null,
          keepHierarchy:branch && data.keepHierarchy === 'on',keepGroups:branch && data.keepGroups === 'on',
          keepReferences:data.keepReferences === 'on'
        });
        ctx.closeDialog();
        view = 'tree';
        const restored = getState().policies.find(n => !before.has(n.id) && n.originId === entry.node.originId) ||
          getState().policies.find(n => !before.has(n.id));
        selected = restored?.id || null;
        multi = new Set(selected ? [selected] : []);
        paneOpen = false;
        renderView();
        if (restored) fit(restored);
        ctx.toast(original ? T('已恢复到原位置') : T('已恢复为候选'));
      },'dialog');
      const form = document.querySelector('#modal-form');
      const sync = () => {
        const isCustom = form.elements.place.value === 'custom', branch = !form.elements.scope || form.elements.scope.value === 'branch';
        form.querySelector('.p-restore-custom').hidden = !isCustom;
        form.querySelector('[data-place-note]').hidden = isCustom;
        const opts = form.querySelector('.branch-restore-options'); if (opts) opts.hidden = !branch;
      };
      form.elements.place.addEventListener('change', sync);
      form.elements.scope?.addEventListener('change', sync);
      form.elements.groupId.addEventListener('change', () => {
        const group = form.elements.groupId.value || null;
        const parent = form.elements.parentId, previous = parent.value, items = parentsFor(group);
        parent.innerHTML = options(items,items.some(([item]) => item === previous) ? previous : '');
      });
      sync();
    }
    function canvasMenu() {
      const n = current();
      const html = '<div class="p-menu">' + button(T('左移选中国策'),'move-left',!n||P.peers(getState(),n)[0].id===n.id?'disabled':'')+button(T('右移选中国策'),'move-right',!n||P.peers(getState(),n).slice(-1)[0].id===n.id?'disabled':'')+button(T('新增国策组'), 'add-group', '', 'folder') + button(T('新增便签'), 'add-note', '', 'edit') + button(T('搜索国策'), 'search', '', 'search') + button(T('导出SVG'), 'export-svg', '', 'download') + button(T('导出PNG'), 'export-png', '', 'download') + button(T('添加参考连线'), 'associate', n ? '' : 'disabled', 'link') + '</div>';
      ctx.showDialog(T('画布操作'), html, null, false, 'dialog');
      const d = document.getElementById('dialog'); d.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', async () => { const action = b.dataset.p; ctx.closeDialog(); try { await actionByName(action, b); } catch (e) { ctx.toast(e.message); } }));
    }
    async function actionByName(action, b) {
      const n = current(), s = getState();
      if(action==='cultivation'){cultivationDialog();return;}
      if(action==='slot'){slotOpen=!slotOpen;drawSlot();return;}
      if(action==='lib-mode'){libraryMode=b.dataset.mode==='outline'?'outline':'cards';renderView();return;}
      if(action==='lib-filter'){libraryFilter=b.dataset.filter;renderView();return;}
      if(action==='library-details'){const entry=archivedEntry(b.dataset.entry);if(entry)showArchiveDetails(entry);}
      else if(action==='bin-fit'){if(binView)binView.fit();}
      else if(action==='bin-zoom-in'||action==='bin-zoom-out'){if(binView)binView.zoom(action==='bin-zoom-in'?1.2:1/1.2);}
      else if (action === 'view') { selectedEdge=null; paneOpen=false; connectMode=''; view=b.dataset.view; renderView(); }
      else if(action==='more-views')moreViews();
      else if(action==='delete-library'){
        const old=s.policyLibrary.find(e=>e.id===b.dataset.entry);if(!old)return;const size=P.libraryBranch(s,old.id).length;
        ctx.form(T`永久删除「${old.node.title}」`,T`${size>1?select(T('范围'),'scope',[['one',T('仅这一条')],['branch',T`整支 · ${size} 条`]],'one'):''}<p>删除后无法恢复。</p>`,T('确认永久删除'),async d=>{await perform({type:'policy_delete_library',entryId:old.id,branch:d.scope==='branch'});undoStack=[];redoStack=[];ctx.closeDialog();ctx.toast(T('所选记录已永久删除'));},'dialog');
      }
      else if(action==='move-left'||action==='move-right'){await perform({type:'policy_reorder',id:n.id,direction:action==='move-left'?-1:1},true);}
      else if(action==='choose-icon'){iconsUI.openPicker(async icon=>{const previous=s.policyMedia.find(m=>m.id===n.imageIds[0]),next=s.policyMedia.find(m=>m.id===icon.mediaId),patch={imageIds:[icon.mediaId,...n.imageIds.slice(1).filter(id=>id!==icon.mediaId)].slice(0,30),imageMode:'icon'};if(!n.imageIds.length||n.imageSize===P.imageDefaults(previous).imageSize)patch.imageSize=P.imageDefaults(next).imageSize;await perform({type:'policy_edit',id:n.id,patch},true);});}
      else if(action==='clear-edge'){selectedEdge=null;draw();}
      else if(action==='delete-edge')await deleteEdge(b.dataset.edgeKind||selectedEdge?.kind,b.dataset.id||selectedEdge?.id);
      else if (action === 'add') await add();
      else if (action === 'child') { if (n) await add('policy', n.id); }
      else if (action === 'add-group') await add('group', n ? n.id : null);
      else if (action === 'add-note') await add('note', n ? n.id : null);
      else if (action === 'undo') await undo(false);
      else if (action === 'redo') await undo(true);
      else if (action === 'fit') fit();
      else if (action === 'properties') { if (n) { paneOpen = true; drawPane(); } }
      else if (action === 'close-pane') { paneOpen = false; drawPane(); }
      else if (action === 'menu') canvasMenu();
      else if (action === 'search') { host.querySelector('.p-toolbar').classList.add('search-open'); host.querySelector('#policy-search').focus(); }
      else if (action === 'zoom-in' || action === 'zoom-out') zoomAt(action === 'zoom-in' ? 1.2 : 1 / 1.2);
      else if (action === 'collapse') { const target = P.node(s, b.dataset.id || selected); await perform({ type: 'policy_edit', id: target.id, patch: { collapsed: !target.collapsed } }, true); }
      else if (action === 'quality') { if (n) { const q = s.policySettings.qualities.find(q => q.id === b.dataset.quality); await perform({ type: 'policy_edit', id: n.id, patch: { qualityId: q.id, followQuality: true, inheritColor: false, color: q.color } }, true); } }
      else if (action === 'copy-style') { if (n) { clipboardStyle = {}; ['width', 'fontSize', 'fontWeight', 'shape', 'color', 'fill', 'textColor', 'borderColor', 'lineColor', 'lineStyle', 'lineWidth', 'qualityId', 'followQuality', 'colorStyle', 'imageMode', 'imageSize', 'imageFit', 'imageOpacity', 'imageHeight'].forEach(k => clipboardStyle[k] = n[k]); ctx.toast(T('已复制节点样式')); } }
      else if (action === 'paste-style' || action === 'branch-style') {
        const style = action === 'branch-style' ? Object.fromEntries(['fontSize', 'fontWeight', 'shape', 'color', 'fill', 'textColor', 'borderColor', 'lineColor', 'lineStyle', 'lineWidth', 'qualityId', 'followQuality', 'colorStyle', 'imageMode', 'imageSize', 'imageFit', 'imageOpacity'].map(k => [k, n[k]])) : clipboardStyle;
        if (!style || !n) return;
        const ids = action === 'branch-style' ? P.descendants(s, n.id) : [...multi], before = P.editorSnapshot(s);
        for (const id of ids) await ctx.commit({ type: 'policy_edit', id, patch: Object.assign({}, style, { inheritColor: false }) }, false);
        undoStack.push(before); redoStack = []; refresh();
      }
      else if (action === 'image') { if (!n) return; host.querySelector('#policy-image-file').dataset.nodeId = n.id; host.querySelector('#policy-image-file').click(); }
      else if (action === 'remove-image') { if (n) await perform({ type: 'policy_edit', id: n.id, patch: { imageIds: n.imageIds.filter(id => id !== b.dataset.media) } }, true); }
else if (action === 'activate') confirmActivate();
      else if (action === 'done') await perform({ type: 'policy_done', id: n.id });
      else if (action === 'not-triggered') await perform({ type: 'policy_not_triggered', id: n.id });
      else if (action === 'fail') confirmFailure(false);
      else if(action==='archive')confirmFailure(true);
      else if(action==='delete'){
        if(!n)return;const ids=P.descendants(s,n.id);
        const scope=n.kind==='group'?select(T('删除范围'),'scope',[['group',T('仅删除这个组，保留下面的国策')],['branch',T('删除这个组和整条分支')]],'group'):'';
        ctx.form(T('删除国策'),T`<p><strong>${esc(n.title)}</strong></p>${scope}<p>${n.kind==='group'?T`仅删除组时，下面的国策留在树上，保留内部父子关系，相邻排列但不再属于这个组。选择整支则连同${ids.length-1}条下级删除。`:T`删除这条国策及${ids.length-1}条下级。`}删除无法恢复。</p>`,T('确认删除'),async d=>{await perform({type:'policy_delete',id:n.id,groupOnly:d.scope==='group'});undoStack=[];redoStack=[];selected=null;multi.clear();paneOpen=false;ctx.closeDialog();refresh();ctx.toast(T('所选内容已删除'));},'dialog');
      }
      else if (action === 'remove-inactive') { await perform({ type: 'policy_remove_inactive', id: n.id }); selected = null; multi.clear(); paneOpen = false; refresh(); }
      else if (action === 'reinforce') {
        ctx.form(T('强化自己的国策'), T`<p>第${n.reinforcement + 1}级：${esc(n.levelRules[n.reinforcement])}</p>${check(T('我确认已经满足本级强化条件'), 'verified', false)}`, T('确认强化'), async d => { await perform({ type: 'policy_reinforce', id: n.id, verified: d.verified === 'on' }); ctx.closeDialog(); }, 'dialog');
      }
      else if (action === 'freeze') confirmFreeze();
      else if (action === 'thaw') confirmThaw();
      else if (action === 'timer') await perform({ type: 'policy_timer', id: n.id, stop: !!n.timer });
      else if(action==='associate'){
        if(!n)return;const targets=s.policies.filter(p=>p.id!==n.id);if(!targets.length){ctx.toast(T('再添加一张名片后，就能连接参考线'));return;}
        ctx.form(T('添加参考连线'),select(T('连接到哪张名片'),'to',targets.map(p=>[p.id,p.title]),targets[0].id)+input(T('这条线表示什么（可选）'),'label','','maxlength="100"'),T('确定连线'),async d=>{await perform({type:'policy_associate',from:n.id,to:d.to,label:d.label},true);ctx.closeDialog();ctx.toast(T('参考连线已添加'));},'dialog');
      }
      else if(action==='connect'){if(!n)return;connectMode='parent';paneOpen=false;drawPane();draw();}
      else if (action === 'cancel-connect') { connectMode = ''; draw(); }
      else if (action === 'make-root') { await perform({ type: 'policy_reparent', id: selected, parentId: null }, true); connectMode = ''; draw(); }
      else if (action === 'copy-branch') { const count = s.policies.length; await perform({ type: 'policy_copy_branch', id: n.id }, true); selected = getState().policies[count].id; multi = new Set([selected]); refresh(); }
      else if (action === 'restore-library') restoreLibrary(b.dataset.entry);
      else if (action === 'unlink') await perform({ type: 'policy_unlink', id: b.dataset.id });
      else if (action === 'add-quality') {
        const target = host.querySelector('#policy-quality-settings'), id = P.uid(); target.insertAdjacentHTML('beforeend', T`<div class="p-quality-row" data-quality="${id}"><input class="p-quality-name" aria-label="新分类名称" value="我的分类" maxlength="30" required><input type="color" class="p-quality-color" aria-label="新分类颜色" value="#64938b">${ib(T('移除此分类'), 'remove-quality', 'data-quality="' + id + '"', 'close')}</div>`);
      }
      else if (action === 'remove-quality') { const row = b.closest('.p-quality-row'); if (host.querySelectorAll('.p-quality-row').length <= 1) throw new Error(T('至少保留一种分类色')); row.remove(); }
      else if (action === 'export-svg' || action === 'export-png') await exportCanvas(action === 'export-svg' ? 'svg' : 'png');
    }
    async function onClick(e) {
      const b = e.target.closest('[data-p]'); if (!b || b.disabled) return;
      lastNodeTap=null;selectionIntent++;
      e.stopPropagation(); try { await flushProperties(); await actionByName(b.dataset.p, b); } catch (error) { updateSaveStatus(T('修改未保存')); ctx.toast(error.message); }
    }
    async function onChange(e) {
      const el = e.target;
      try {
        if (el.id === 'policy-image-file') {
          const id = el.dataset.nodeId || selected, files = Array.from(el.files || []); el.value = '';
          for (const file of files) { updateSaveStatus(T('正在保存图片…')); const media = await S.addImage(file); await perform({ type: 'policy_media', id, media }, true); } updateSaveStatus(T('图片与节点已保存在本机'));
        } else if (el.closest('#policy-properties')) {
          const form = el.closest('form'); let name = el.name || '';
          if (name.endsWith('_picker')) { name = name.slice(0, -7); form.querySelector('[name="' + name + '"]').value = el.value; }
          if(name==='groupId'||name==='parentMode'){
            const mode=form.elements.parentMode.value;
            let preferred=form.elements.parentId.value;
            if(name==='parentMode'&&!preferred){
              const saved=getState().policies.find(n=>n.id===form.dataset.id);
              if(saved)preferred=(mode==='layout'?saved.layoutParentId:saved.parentId)||'';
            }
            const anchorId=updateParentOptions(form,form.dataset.id,preferred);
            if(anchorId)delete form.dataset.pendingParentMode;
            else form.dataset.pendingParentMode=mode;
          }else if(name==='parentId')delete form.dataset.pendingParentMode;
          clearTimeout(propertyTimer); await saveProperties(form, name);
        }
      } catch (error) { updateSaveStatus(T('修改未保存')); ctx.toast(error.message); }
    }
    let propertyTimer;
    async function flushProperties() {
      clearTimeout(propertyTimer); if (!host || !host.isConnected) return;
      const form = host.querySelector('#policy-properties'); if (form) await saveProperties(form);
      const settings = host.querySelector('#policy-settings-form');
      if (settings) { const d = Object.fromEntries(new FormData(settings)), qualities = Array.from(settings.querySelectorAll('.p-quality-row')).map(r => ({ id: r.dataset.quality, name: qualityName(r), color:r.querySelector('.p-quality-color').value,...(r.dataset.finish==='prismatic'?{finish:'prismatic'}:{}) })), patch = { mode: d.mode, freezeEnabled: d.freezeEnabled === 'on', freezeRule: d.freezeRule, showAssociations: d.showAssociations === 'on', qualities }; if (Object.keys(patch).some(k => JSON.stringify(patch[k]) !== JSON.stringify(getState().policySettings[k]))) await ctx.commit({ type: 'policy_settings', patch }, false); }
    }
    function onInput(e) {
      if (e.target.id === 'policy-search') { search = e.target.value; draw(); }
      else if (e.target.closest('#policy-properties')) { if (e.target.matches('.p-ed-card textarea')) growText(e.target); updateSaveStatus(T('编辑中…')); clearTimeout(propertyTimer); const form = e.target.closest('form'), name = e.target.name; propertyTimer = setTimeout(() => { if (form.isConnected) saveProperties(form, name).catch(error => { updateSaveStatus(T('修改未保存')); ctx.toast(error.message); }); }, 450); }
    }
    async function onSubmit(e) {
      e.preventDefault();
      try {
        if(e.target.id==='policy-properties'){await saveProperties(e.target);paneOpen=false;drawPane();}
        else if (e.target.id === 'policy-settings-form') {
          const d = Object.fromEntries(new FormData(e.target)), qualities = Array.from(e.target.querySelectorAll('.p-quality-row')).map(r => ({ id: r.dataset.quality, name: qualityName(r), color:r.querySelector('.p-quality-color').value,...(r.dataset.finish==='prismatic'?{finish:'prismatic'}:{}) }));
          await perform({ type: 'policy_settings', patch: { mode: d.mode, freezeEnabled: d.freezeEnabled === 'on', freezeRule: d.freezeRule, showAssociations: d.showAssociations === 'on', qualities } }); ctx.toast(T('已保存自己的国策设置'));
        } else if (e.target.id === 'policy-link-form') {
          const link = Object.fromEntries(new FormData(e.target)); await perform({ type: 'policy_link', link }); ctx.toast(T('联动已保存'));
        }
      } catch (error) { ctx.toast(error.message); }
    }
    async function onPaste(e) {
      const files = Array.from((e.clipboardData && e.clipboardData.files) || []).filter(f => f.type.startsWith('image/'));
      if (!files.length || !selected) return; e.preventDefault(); const id = selected;
      try { for (const file of files) { const media = await S.addImage(file); await perform({ type: 'policy_media', id, media }, true); } } catch (error) { ctx.toast(error.message); }
    }
    let suppressClick = false;
    function bindGestures() {
      const stage = host.querySelector('.p-stage');
      stage.addEventListener('pointerdown', pointerDown); stage.addEventListener('pointermove', pointerMove); stage.addEventListener('pointerup', pointerUp); stage.addEventListener('pointercancel', pointerUp);
      stage.addEventListener('lostpointercapture', e => { if (e.target === stage) pointerUp(e); });
      stage.addEventListener('click',canvasClick);stage.addEventListener('dblclick',canvasDoubleClick);
      stage.addEventListener('contextmenu', e => { if (e.target.closest('.p-node') || drag) e.preventDefault(); });
      stage.addEventListener('wheel', e => { if (e.target.closest('.p-inspector')) return; e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * .0017), e.clientX - r.left, e.clientY - r.top,true); }, { passive: false });
      const map = stage.querySelector('.p-minimap'); map.addEventListener('click', e => { e.stopPropagation(); const rect = map.getBoundingClientRect(), b = bounds(), ratio = Math.min(145 / Math.max(b.w, 200), 85 / Math.max(b.h, 100)), x = (e.clientX - rect.left) * 160 / rect.width, y = (e.clientY - rect.top) * 100 / rect.height; camera.x = stage.clientWidth / 2 - (b.x + (x - 8) / ratio) * camera.scale; camera.y = stage.clientHeight / 2 - (b.y + (y - 8) / ratio) * camera.scale; applyCamera(); drawMinimap(); saveCamera(); });
    }
    function pointerPoint(event) {
      return { x: event.clientX, y: event.clientY, type: event.pointerType };
    }
    function twoFingerPanEnabled() {
      return getState().settings?.policyTwoFingerPan === true;
    }
    function canTrackPointer(points, event) {
      const first = points.values().next().value;
      return !first || (points.size === 1 && first.type === 'touch' && event.pointerType === 'touch');
    }
    function beginPinch(stage, view, a, b) {
      const rect = stage.getBoundingClientRect();
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      return {
        kind: 'pinch', moved: true, camera: { ...view }, cx, cy,
        mx: cx - rect.left, my: cy - rect.top,
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        pan: twoFingerPanEnabled()
      };
    }
    function cameraAfterPinch(start, a, b, min, max) {
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const scale = Math.max(min, Math.min(max, start.camera.scale * distance / start.distance));
      const dx = start.pan ? (a.x + b.x) / 2 - start.cx : 0;
      const dy = start.pan ? (a.y + b.y) / 2 - start.cy : 0;
      const ratio = scale / start.camera.scale;
      return {
        scale, x: start.mx + dx - (start.mx - start.camera.x) * ratio,
        y: start.my + dy - (start.my - start.camera.y) * ratio
      };
    }
    function pointerDown(e) {
      if (drag && !drag.ghost.isConnected) abortDrag();
      if (drag) return;
      if (e.button != null && e.button !== 0) return;
      if (e.target.closest('[data-p],.p-minimap,.p-quick-actions') ||
          (e.pointerType !== 'touch' && e.target.closest('[data-edge-kind]'))) return;
      if (!canTrackPointer(pointers, e)) return;
      const stage = host.querySelector('.p-stage');
      pointers.set(e.pointerId, pointerPoint(e));
      if (pointers.size === 2) {
        cancelHold();
        lastNodeTap = null; selectionIntent++; suppressClick = true;
        clearTimeout(interactionTimer);
        setInteracting(true);
        pointers.forEach((_, id) => stage.setPointerCapture(id));
        const [a, b] = pointers.values();
        gesture = beginPinch(stage, camera, a, b);
        return;
      }
      suppressClick = false;
      const tapOnly = e.pointerType === 'touch' && twoFingerPanEnabled();
      gesture = {
        kind: tapOnly ? 'tap' : 'pan', sx: e.clientX, sy: e.clientY, moved: false,
        threshold: e.pointerType === 'touch' ? 12 : e.pointerType === 'pen' ? 8 : 4,
        camera: { ...camera }
      };
      const card = e.target.closest('.p-node');
      if (card && !connectMode) armHold(e, card);
    }
    function pointerMove(e) {
      if (drag && e.pointerId === drag.pointerId) { pointers.set(e.pointerId, pointerPoint(e)); dragMove(e); return; }
      if (!pointers.has(e.pointerId) || !gesture) return;
      pointers.set(e.pointerId, pointerPoint(e));
      if (gesture.kind === 'pinch' && pointers.size >= 2) {
        const [a, b] = pointers.values();
        camera = cameraAfterPinch(gesture, a, b, .15, 3);
        scheduleFrame();
        return;
      }
      const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
      if (!gesture.moved && Math.hypot(dx, dy) < gesture.threshold) return;
      cancelHold();
      if (!gesture.moved) { lastNodeTap = null; selectionIntent++; }
      gesture.moved = true;
      if (gesture.kind !== 'pan') return;
      clearTimeout(interactionTimer);
      setInteracting(true);
      const stage = host.querySelector('.p-stage'); if (!stage.hasPointerCapture(e.pointerId)) stage.setPointerCapture(e.pointerId);
      camera.x = gesture.camera.x + dx; camera.y = gesture.camera.y + dy; scheduleFrame();
    }
    function pointerUp(e) {
      cancelHold();
      if (drag && e.pointerId === drag.pointerId) {
        pointers.delete(e.pointerId); gesture = null; suppressClick = true;
        finishDrag(e.type === 'pointercancel' || e.type === 'lostpointercapture').catch(error => ctx.toast(error.message));
        return;
      }
      if (!pointers.delete(e.pointerId) || !gesture) return;
      const cancelled = e.type === 'pointercancel' || e.type === 'lostpointercapture';
      if (cancelled) { lastNodeTap = null; selectionIntent++; }
      const ended = gesture;
      if (ended.kind === 'pinch' && pointers.size === 1) {
        const remaining = pointers.values().next().value;
        gesture = { kind: ended.pan ? 'tap' : 'pan', sx: remaining.x, sy: remaining.y, camera: { ...camera }, moved: true };
        return;
      }
      gesture = null; suppressClick = ended.moved || cancelled;
      try {
        if (ended.moved && interacting) finishInteraction();
      } catch (error) { ctx.toast(error.message); draw(); }
    }
    // ---- Long-press a card to rearrange the tree, like icons on a phone home
    // screen. Beside a card: line up with it. Rest on a card: become its
    // subordinate. Rest inside a group frame: join the group. Rest on empty
    // canvas: move to the outermost level. Every target is checked by
    // P.dropCheck, so the tree rules still decide what is allowed.
    // Once a spot is accepted, the tree re-arranges in place: other cards slide
    // aside and a dashed card shows where this one will land. Lifting the
    // finger applies exactly that preview; resting at the old place undoes it.
    const HOLD_MS = 420, DWELL = { before: 240, after: 240, child: 520, into: 620, root: 760 };
    let hold = null, drag = null;
    function cancelHold() { if (hold) { clearTimeout(hold.timer); hold = null; } }
    function armHold(e, card) {
      cancelHold();
      if (connectMode || view !== 'tree') return;
      hold = { id: card.dataset.id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(beginDrag, HOLD_MS) };
    }
    const quoted = id => '"' + String(id).replace(/["\\]/g, '\\$&') + '"';
    const cardSelector = id => '.p-nodes .p-node[data-id=' + quoted(id) + ']';
    const frameSelector = id => '.p-group-frame[data-id=' + quoted(id) + ']';
    function beginDrag() {
      const h = hold; hold = null;
      if (!h || !host || !host.isConnected || !gesture || gesture.moved || gesture.kind === 'pinch' || pointers.size !== 1 || !pointers.has(h.pointerId)) return;
      const stage = host.querySelector('.p-stage'), el = stage && stage.querySelector(cardSelector(h.id)), s = getState(), n = s.policies.find(p => p.id === h.id);
      if (!el || !n) return;
      const rect = el.getBoundingClientRect(), scale = Math.max(.42, Math.min(1, camera.scale * .86));
      const blocked = new Set(P.descendants(s, n.id));
      const boxes = Array.from(stage.querySelectorAll('.p-nodes .p-node')).map(card => ({ id: card.dataset.id, x: parseFloat(card.style.left) || 0, y: parseFloat(card.style.top) || 0, w: card.offsetWidth, h: card.offsetHeight, group: card.classList.contains('p-group-caption') }));
      const frames = [...(fixedPositions.frames || new Map()).values()].map(f => ({ ...f }));
      const ghost = el.cloneNode(true);
      ghost.classList.remove('selected', 'drop-pending', 'drop-armed');
      ghost.classList.add('p-drag-ghost');
      ['tabindex', 'role', 'aria-pressed', 'aria-label', 'data-id'].forEach(name => ghost.removeAttribute(name));
      ghost.setAttribute('aria-hidden', 'true');
      Object.assign(ghost.style, { left: '0px', top: '0px', width: el.offsetWidth + 'px' });
      const offsetX = (h.x - rect.left) / rect.width * el.offsetWidth, offsetY = (h.y - rect.top) / rect.height * el.offsetHeight;
      ghost.style.transformOrigin = offsetX + 'px ' + offsetY + 'px';
      stage.appendChild(ghost);
      const marker = document.createElement('div'); marker.className = 'p-drop-marker'; marker.hidden = true;
      host.querySelector('.p-world').appendChild(marker);
      const hint = document.createElement('div'); hint.className = 'p-drag-hint'; hint.setAttribute('role', 'status');
      hint.innerHTML = '<span></span><small></small><i></i>'; stage.appendChild(hint);
      drag = { id: n.id, pointerId: h.pointerId, sx: h.x, sy: h.y, cx: h.x, cy: h.y, scale, offsetX, offsetY,
        stageRect: stage.getBoundingClientRect(), base: { boxes, frames }, boxes, frames, blocked, ghost, marker, hint,
        pending: null, committed: null, freeze: null, checks: new Map(), loop: null, moved: false };
      // The copy starts exactly over the card, then lifts and shrinks a little.
      const stageBox = drag.stageRect;
      drag.ghostNow = { x: h.x - stageBox.left - offsetX, y: h.y - stageBox.top - offsetY, s: camera.scale, r: 0, lift: 0 };
      stage.classList.add('is-dragging'); el.classList.add('drag-source');
      blocked.forEach(id => { if (id === n.id) return; const card = stage.querySelector(cardSelector(id)); if (card) card.classList.add('drag-carried'); });
      try { stage.setPointerCapture(h.pointerId); } catch (_) {}
      gesture.kind = 'drag'; suppressClick = true; lastNodeTap = null; selectionIntent++;
      try { if (navigator.vibrate) navigator.vibrate(14); } catch (_) {}
      setInteracting(true); positionGhost(); updateDrop();
      drag.loop = requestAnimationFrame(dragTick);
    }
    const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function positionGhost() {
      // The lifted copy floats just above the finger and trails it slightly,
      // tilting with the direction of travel; dragTick eases it each frame.
      const d = drag, now = d.ghostNow, x = d.cx - d.stageRect.left - d.offsetX, y = d.cy - d.stageRect.top - d.offsetY;
      d.ghostTarget = { x, y, s: d.scale, lift: 18 };
      if (reducedMotion()) Object.assign(now, { x, y, s: d.scale, r: 0, lift: 18 });
      renderGhost();
    }
    function renderGhost() {
      const d = drag, g = d.ghostNow;
      d.ghost.style.transform = 'translate(' + g.x.toFixed(1) + 'px,' + (g.y - g.lift).toFixed(1) + 'px) rotate(' + g.r.toFixed(2) + 'deg) scale(' + g.s.toFixed(3) + ')';
    }
    function easeGhost() {
      const d = drag, g = d.ghostNow, t = d.ghostTarget;
      if (!t || reducedMotion()) return;
      const lastX = g.x;
      g.x += (t.x - g.x) * .34; g.y += (t.y - g.y) * .34; g.s += (t.s - g.s) * .22; g.lift += (t.lift - g.lift) * .22;
      const tilt = Math.max(-7, Math.min(7, (g.x - lastX) * .45));
      g.r += (tilt - g.r) * .2;
      renderGhost();
    }
    function dragMove(e) {
      const d = drag;
      d.cx = e.clientX; d.cy = e.clientY;
      if (!d.moved && Math.hypot(d.cx - d.sx, d.cy - d.sy) > 6) d.moved = true;
      positionGhost(); updateDrop();
    }
    function dropTarget() {
      // Hit-testing uses what is on screen, including a previewed arrangement.
      const d = drag, wx = (d.cx - d.stageRect.left - camera.x) / camera.scale, wy = (d.cy - d.stageRect.top - camera.y) / camera.scale;
      const shown = d.boxes.filter(b => !b.hidden), card = shown.find(b => wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h);
      if (card) {
        if (card.id === d.id) return { mode: 'self', targetId: d.id };
        const rx = (wx - card.x) / card.w, edge = card.group ? .18 : .26;
        return { mode: rx < edge ? 'before' : rx > 1 - edge ? 'after' : card.group ? 'into' : 'child', targetId: card.id, box: card };
      }
      // The gap between two neighbours also means "line up here".
      const near = shown.filter(b => b.id !== d.id && wy >= b.y && wy <= b.y + b.h)
        .map(b => ({ b, gap: wx < b.x ? b.x - wx : wx - (b.x + b.w), side: wx < b.x ? 'before' : 'after' }))
        .filter(o => o.gap <= 24).sort((a, b) => a.gap - b.gap)[0];
      if (near) return { mode: near.side, targetId: near.b.id, box: near.b };
      const frame = d.frames.filter(f => !d.blocked.has(f.id) && wx >= f.x && wx <= f.x + f.width && wy >= f.y && wy <= f.y + f.height)
        .sort((a, b) => a.width * a.height - b.width * b.height)[0];
      if (frame) return { mode: 'into', targetId: frame.id, frame };
      return { mode: 'root', targetId: null };
    }
    function checkDrop(t) {
      if (t.mode === 'self') return null;
      const key = t.mode + ':' + (t.targetId || '');
      if (!drag.checks.has(key)) {
        const message = P.dropCheck(getState(), { id: drag.id, mode: t.mode, targetId: t.targetId });
        drag.checks.set(key, message ? { soft: /没有变化|已经在|^Position unchanged|^Already/.test(message), text: message } : null);
      }
      return drag.checks.get(key);
    }
    function updateDrop() {
      const d = drag, now = performance.now();
      if (d.freeze) {
        // Right after the tree re-arranges, keep the result until the finger
        // moves on, so shifted cards cannot set off a chain of new targets.
        if (Math.hypot(d.cx - d.freeze.x, d.cy - d.freeze.y) < 16 && camera.x === d.freeze.camX && camera.y === d.freeze.camY) return;
        d.freeze = null;
      }
      const t = dropTarget(), key = t.mode + ':' + (t.targetId || '');
      if (!d.pending || d.pending.key !== key) { d.pending = Object.assign(t, { key, since: now, armed: false, error: checkDrop(t) }); paintDrop(); }
      const p = d.pending, wait = DWELL[p.mode];
      if (wait == null || p.armed || !d.moved || now - p.since < wait) return;
      p.armed = true;
      if (!p.error) commitDrop(p);
      else if (p.error.soft) commitDrop(null);
      paintDrop();
    }
    function commitDrop(t) {
      const d = drag;
      if ((d.committed ? d.committed.key : '') === (t ? t.key : '')) return;
      d.committed = t ? { mode: t.mode, targetId: t.targetId, key: t.key } : null;
      showPreview(t ? P.dropPreview(getState(), { id: d.id, mode: t.mode, targetId: t.targetId }, Object.fromEntries(heights)) : null);
      // The view follows the card being moved: its slot (or its home, when the
      // preview is undone) settles under the finger, and the cards it pushes
      // aside slide away around it. The canvas glides in step with the cards.
      const slot = d.boxes.find(b => b.id === d.id && !b.hidden);
      if (slot) {
        const wx = (d.cx - d.stageRect.left - camera.x) / camera.scale, wy = (d.cy - d.stageRect.top - camera.y) / camera.scale;
        const dx = wx - (slot.x + d.offsetX), dy = wy - (slot.y + d.offsetY);
        if (Math.abs(dx) > .5 || Math.abs(dy) > .5) {
          const world = host.querySelector('.p-world');
          camera.x += dx * camera.scale; camera.y += dy * camera.scale;
          world.classList.add('is-anchoring'); clearTimeout(d.anchorTimer);
          d.anchorTimer = setTimeout(() => world.classList.remove('is-anchoring'), 520);
          applyCamera();
        }
      }
      d.freeze = { x: d.cx, y: d.cy, camX: camera.x, camY: camera.y };
      try { if (navigator.vibrate) navigator.vibrate(t ? 10 : 6); } catch (_) {}
    }
    function showPreview(layout) {
      // Slide every card and frame to where it would stand after the drop.
      const d = drag, stage = host.querySelector('.p-stage');
      stage.classList.toggle('is-previewing', !!layout);
      const wx = (d.cx - d.stageRect.left - camera.x) / camera.scale, wy = (d.cy - d.stageRect.top - camera.y) / camera.scale;
      const wave = (x, y, w, h) => reducedMotion() ? '0ms' : Math.round(Math.min(120, Math.hypot(x + w / 2 - wx, y + h / 2 - wy) * .1)) + 'ms';
      d.boxes = d.base.boxes.map(b => {
        const el = stage.querySelector(cardSelector(b.id)), to = layout && layout.get(b.id);
        if (el) {
          const shown = d.boxes.find(o => o.id === b.id) || b;
          el.style.transitionDelay = b.id === d.id ? '0ms' : wave(shown.x, shown.y, b.w, b.h);
          const dx = to ? to.x - b.x : 0, dy = to ? to.y - b.y : 0;
          el.style.transform = dx || dy ? 'translate(' + dx + 'px,' + dy + 'px)' : '';
          el.classList.toggle('preview-hidden', !!layout && !to);
          if (b.id === d.id) el.classList.toggle('is-landing', !!to);
        }
        return to ? Object.assign({}, b, { x: to.x, y: to.y }) : Object.assign({}, b, { hidden: !!layout });
      });
      d.frames = d.base.frames.map(f => {
        const next = (layout && layout.frames && layout.frames.get(f.id)) || f, el = stage.querySelector(frameSelector(f.id));
        if (el) Object.assign(el.style, { transitionDelay: wave(f.x, f.y, f.width, f.height), left: next.x + 'px', top: next.y + 'px', width: next.width + 'px', height: next.height + 'px' });
        return Object.assign({}, next);
      });
    }
    function dropTitle(id) { const n = getState().policies.find(p => p.id === id); return n ? T`「${n.title}」` : ''; }
    function dropMessage(t, done) {
      const name = dropTitle(t.targetId), did = done ? T('已') : '';
      if (t.mode === 'before' || t.mode === 'after') return T`${did}排到${name}${t.mode === 'before' ? T('前面') : T('后面')}`;
      if (t.mode === 'child') return T`${did}成为${name}的下级`;
      if (t.mode === 'into') return T`${did}放进${name}`;
      return T`${did}移到最外层${done ? '' : T('，作为独立的根国策')}`;
    }
    function paintDrop() {
      const d = drag, p = d.pending, c = d.committed, stage = host.querySelector('.p-stage');
      stage.querySelectorAll('.drop-pending,.drop-armed,.drop-invalid').forEach(el => el.classList.remove('drop-pending', 'drop-armed', 'drop-invalid'));
      stage.classList.remove('drop-root-pending', 'drop-root-armed');
      d.marker.hidden = true; d.marker.className = 'p-drop-marker';
      const hard = !!(p && p.error && !p.error.soft), waiting = !!(p && !p.armed && !p.error && DWELL[p.mode] != null && d.moved), same = !!(p && c && p.key === c.key);
      if (p && (hard || waiting || same)) {
        const state = hard ? 'drop-invalid' : same ? 'drop-armed' : 'drop-pending';
        if (p.mode === 'before' || p.mode === 'after') {
          if (!same) {
            const b = p.box;
            Object.assign(d.marker.style, { left: (p.mode === 'before' ? b.x - 22 : b.x + b.w + 16) + 'px', top: b.y + 'px', height: b.h + 'px' });
            d.marker.hidden = false; if (hard) d.marker.classList.add('invalid');
          }
        } else if (p.mode === 'child' || p.mode === 'into') {
          const card = p.mode === 'child' || p.box ? stage.querySelector(cardSelector(p.targetId)) : null, frame = p.mode === 'into' ? stage.querySelector(frameSelector(p.targetId)) : null;
          [card, frame].forEach(el => { if (el) el.classList.add(state); });
        } else if (p.mode === 'root' && !hard) stage.classList.add(same ? 'drop-root-armed' : 'drop-root-pending');
      }
      let main, sub = '', tone = '';
      if (hard) { main = T`这里不行：${p.error.text}`; tone = 'invalid'; sub = c ? T('松手仍放到虚线处') : T('松手取消'); }
      else if (waiting) { main = T`停一下 · ${dropMessage(p, false)}`; sub = c ? T('现在松手：放到虚线处') : ''; }
      else if (c) { main = T`松手：${dropMessage(c, false)}`; tone = 'armed'; sub = ''; }
      else { main = d.moved ? T('拖到卡片两侧排序，停在卡片上成为下级') : T('拖动到想放的位置'); sub = d.moved ? T('放回原处即可取消') : ''; }
      const line = d.hint.querySelector('span');
      if (line.textContent !== main) { line.textContent = main; line.classList.remove('swap'); void line.offsetWidth; line.classList.add('swap'); }
      const small = d.hint.querySelector('small'); small.textContent = sub; small.hidden = !sub;
      d.hint.className = 'p-drag-hint' + (tone ? ' ' + tone : '');
      // Over its own landing box the lifted copy turns see-through.
      d.ghost.classList.toggle('over-slot', !!(p && (p.mode === 'self' || (c && p.key === c.key))));
      const bar = d.hint.querySelector('i');
      bar.style.animation = 'none';
      if (waiting) { void bar.offsetWidth; bar.style.animation = 'p-dwell ' + DWELL[p.mode] + 'ms linear forwards'; }
    }
    function dragTick() {
      if (!drag) return;
      const d = drag, r = d.stageRect, band = 46, top = 18;
      const push = (p, lo, hi) => p < lo + band ? Math.ceil((lo + band - p) / band * top) : p > hi - band ? -Math.ceil((p - (hi - band)) / band * top) : 0;
      // Edge panning starts only after the pointer has left the edge band once,
      // so picking up a card near the border does not slide the canvas away.
      const inBand = d.cx < r.left + band || d.cx > r.right - band || d.cy < r.top + band || d.cy > r.bottom - band;
      if (!inBand) d.edgeReady = true;
      const vx = d.edgeReady ? push(d.cx, r.left, r.right) : 0, vy = d.edgeReady ? push(d.cy, r.top, r.bottom) : 0;
      if (vx || vy) { camera.x += vx; camera.y += vy; applyCamera(); }
      if (vx || vy || (d.pending && !d.pending.armed)) updateDrop();
      easeGhost();
      d.loop = requestAnimationFrame(dragTick);
    }
    function resetPreview(stage) {
      if (!stage) return;
      stage.classList.remove('is-previewing');
      stage.querySelectorAll('.p-nodes .p-node').forEach(el => { el.style.transitionDelay = el.style.transform && !reducedMotion() ? Math.round(Math.random() * 40) + 'ms' : '0ms'; el.style.transform = ''; el.classList.remove('preview-hidden', 'is-landing'); });
      (fixedPositions.frames || new Map()).forEach(f => { const el = stage.querySelector(frameSelector(f.id)); if (el) Object.assign(el.style, { left: f.x + 'px', top: f.y + 'px', width: f.width + 'px', height: f.height + 'px' }); });
    }
    function landGhost(d, box) {
      // Glide the lifted copy onto its final spot (or back home), then fade.
      const g = d.ghost;
      if (!g.isConnected || !box || reducedMotion()) { g.remove(); return; }
      const s = camera.scale, x = camera.x + box.x * s, y = camera.y + box.y * s;
      g.style.transition = 'transform .3s cubic-bezier(.2,.9,.3,1), opacity .2s ease .16s, box-shadow .3s ease';
      g.classList.add('is-settling');
      g.style.transform = 'translate(' + (x - d.offsetX + d.offsetX * s).toFixed(1) + 'px,' + (y - d.offsetY + d.offsetY * s).toFixed(1) + 'px) rotate(0deg) scale(' + s + ')';
      g.style.opacity = '0';
      setTimeout(() => g.remove(), 380);
    }
    function clearDragVisuals(d, keepPreview = false, landing = null) {
      cancelAnimationFrame(d.loop); clearTimeout(d.anchorTimer);
      landGhost(d, landing);
      d.marker.remove();
      d.hint.classList.add('is-leaving'); setTimeout(() => d.hint.remove(), 200);
      const stage = host && host.querySelector('.p-stage'), world = host && host.querySelector('.p-world');
      if (world) world.classList.remove('is-anchoring');
      if (!stage) return;
      stage.classList.remove('drop-root-pending', 'drop-root-armed');
      stage.querySelectorAll('.drag-source,.drag-carried,.drop-pending,.drop-armed,.drop-invalid').forEach(el => el.classList.remove('drag-source', 'drag-carried', 'drop-pending', 'drop-armed', 'drop-invalid'));
      if (!keepPreview) resetPreview(stage);
      // Let cards slide back before the drag-only transitions switch off.
      setTimeout(() => { if (!drag) stage.classList.remove('is-dragging'); }, keepPreview ? 0 : 600);
    }
    const homeBox = d => d.base.boxes.find(b => b.id === d.id);
    function abortDrag() { cancelHold(); if (!drag) return; const d = drag; drag = null; gesture = null; pointers.delete(d.pointerId); clearDragVisuals(d, false, homeBox(d)); if (interacting) finishInteraction(); }
    function settleFinal(d) {
      // The pointer may have rested long enough since the last frame.
      const p = d.pending, wait = p && DWELL[p.mode];
      if (!p || p.armed || wait == null || !d.moved || performance.now() - p.since < wait) return;
      if (!p.error) d.committed = { mode: p.mode, targetId: p.targetId, key: p.key };
      else if (p.error.soft) d.committed = null;
    }
    async function finishDrag(cancelled) {
      const d = drag; if (!d) return; drag = null;
      if (!cancelled) settleFinal(d);
      const c = cancelled || !d.moved ? null : d.committed;
      clearDragVisuals(d, !!c, c ? d.boxes.find(b => b.id === d.id) : homeBox(d)); finishInteraction();
      if (cancelled) return;
      if (!d.moved) { selectNode(d.id, false, false); return; }
      if (!c) {
        const p = d.pending;
        if (p && p.error && !p.error.soft) ctx.toast(T`没有移动：${p.error.text}`);
        else if (p && !p.armed && !p.error && DWELL[p.mode] != null) ctx.toast(T('停留片刻再松手才会放入，已复原'));
        return;
      }
      const stage = host && host.querySelector('.p-stage');
      try {
        await flushProperties();
        await perform({ type: 'policy_drop', id: d.id, mode: c.mode, targetId: c.targetId }, true);
      } catch (error) { resetPreview(stage); draw(); throw error; }
      finally { if (stage) stage.classList.remove('is-previewing'); }
      selectNode(d.id, false, false);
      const placed = host && host.querySelector(cardSelector(d.id));
      if (placed && !reducedMotion()) { placed.classList.add('just-dropped'); setTimeout(() => placed.classList.remove('just-dropped'), 1000); }
      ctx.toast(T`${dropMessage(c, true)}，可撤销`);
    }
    async function canvasClick(e) {
      if(e.target.closest('[data-p],.p-minimap,.p-zoom'))return;
      if(suppressClick){suppressClick=false;return;}
      const edge=e.target.closest('[data-edge-kind]'),el=e.target.closest('.p-node');
      const intent=++selectionIntent,id=el&&el.dataset.id,at=Number.isFinite(e.timeStamp)&&e.timeStamp>0?e.timeStamp:Date.now();
      const gap=lastNodeTap?at-lastNodeTap.at:Infinity,open=!!id&&(e.detail>=2||!!lastNodeTap&&lastNodeTap.id===id&&gap>=0&&gap<=500);
      if(id&&!connectMode)lastNodeTap=open?null:{id,at};else lastNodeTap=null;
      try{
        await flushProperties();
        if(intent!==selectionIntent||!host||!host.isConnected||view!=='tree')return;
        if(edge){selectedEdge={kind:edge.dataset.edgeKind,id:edge.dataset.edgeId};paneOpen=false;drawPane();draw();return;}
        if(el){if(connectMode){await perform(connectMode==='associate'?{type:'policy_associate',from:selected,to:id}:{type:'policy_reparent',id:selected,parentId:id},true);connectMode='';draw();return;}
          selectNode(id,e.shiftKey,open);
        }else{if(connectMode)return;selected=null;multi.clear();selectedEdge=null;paneOpen=false;lastNodeTap=null;draw();drawPane();updateToolbar();}
      }catch(error){ctx.toast(error.message);}
    }
    async function canvasDoubleClick(e){
      if(connectMode||suppressClick||e.target.closest('[data-p],[data-edge-kind]'))return;
      const el=e.target.closest('.p-node');if(!el)return;const id=el.dataset.id,intent=++selectionIntent;lastNodeTap=null;
      try{await flushProperties();if(intent===selectionIntent&&host&&host.isConnected&&view==='tree')selectNode(id,false,true);}catch(error){ctx.toast(error.message);}
    }
    async function deleteEdge(kind,id){
      if(!id)return;
      if(kind==='layout'){
        await perform({type:'policy_edit',id,patch:{layoutParentId:null}},true);
        selectedEdge=null;
        refresh();
        ctx.toast(T('已解除这条仅连接，可以撤销'));
        return;
      }
      if(kind==='additional'){const [nodeId,parentId]=id.split(':'),n=P.node(getState(),nodeId);await perform({type:'policy_edit',id:nodeId,patch:{additionalParentIds:n.additionalParentIds.filter(p=>p!==parentId)}},true);selectedEdge=null;refresh();ctx.toast(T('已解除这条上级连接，可以撤销'));return;}
      if(kind==='parent')ctx.form(T('解除上下级连接'),T('<p>只断开这条线，国策和记录都会保留。</p>'),T('确定解除'),async()=>{await perform({type:'policy_reparent',id,parentId:null},true);selectedEdge=null;ctx.closeDialog();refresh();},'dialog');
      else{await perform({type:'policy_remove_association',id},true);selectedEdge=null;refresh();ctx.toast(T('参考连线已删除，可以撤销'));}
    }
    function moreViews(){
      ctx.showDialog(T('更多国策功能'),'<div class="p-menu">'+[['insights',T('查看统计')],['links',T('任务联动（可选）')],['settings',T('国策设置与配色')]].map(([id,label])=>button(label,'view','data-view="'+id+'"')).join('')+'</div>',null,false,'dialog');
      document.querySelector('#dialog').querySelectorAll('[data-p]').forEach(b=>b.addEventListener('click',async()=>{ctx.closeDialog();await actionByName('view',b);}));
    }
    function setInteracting(active){
      clearTimeout(interactionTimer);if(active)clearTimeout(cameraTimer);
      if(interacting===active)return;interacting=active;const stage=host&&host.querySelector('.p-stage');if(stage)stage.classList.toggle('is-interacting',active);
      if(!active){for(const [el,visible]of deferredLights)if(el.isConnected)el.classList.toggle('light-visible',visible);deferredLights.clear();if(geometryPending){geometryPending=false;scheduleGeometry();}}
    }
    function finishInteraction(){if(frame!=null){cancelAnimationFrame(frame);frame=null;}applyCamera();drawMinimap();setInteracting(false);saveCamera();}
    function scheduleFrame() { if (frame != null) return; frame = requestAnimationFrame(at => { frame = null;if(!host||!host.isConnected||view!=='tree')return;applyCamera();if(!interacting||at-minimapFrameAt>=32){drawMinimap();minimapFrameAt=at;} }); }
    let cameraTimer;
    function saveCamera() { clearTimeout(cameraTimer); const value = { ...camera }, source = getState().createdAt; cameraTimer = setTimeout(() => { if (camera && getState().createdAt === source) {const task=ctx.saveCamera?ctx.saveCamera(value,source):ctx.commit({ type: 'policy_settings', patch: { camera: value } }, false);Promise.resolve(task).catch(e => ctx.toast(e.message));} }, 180); }
    function zoomAt(factor, px, py, deferred=false) {
      const stage = host.querySelector('.p-stage'); if (!stage) return;
      px = px == null ? stage.clientWidth / 2 : px; py = py == null ? stage.clientHeight / 2 : py;
      const next = Math.max(.15, Math.min(3, camera.scale * factor)), wx = (px - camera.x) / camera.scale, wy = (py - camera.y) / camera.scale;
      camera = { x: px - wx * next, y: py - wy * next, scale: next };
      if(deferred){setInteracting(true);scheduleFrame();interactionTimer=setTimeout(finishInteraction,120);}else{applyCamera();drawMinimap();saveCamera();}
    }
    async function exportCanvas(format) {
      const s=getState(),nodes=P.visible(s).map(viewNode);if(!nodes.length)throw new Error(T('先建立自己的国策树再导出'));
      const b=bounds(),pad=35,width=Math.ceil(b.w+pad*2),height=Math.ceil(b.h+pad*2),ox=pad-b.x,oy=pad-b.y;
      const measure=document.createElement('canvas').getContext('2d'),family=getComputedStyle(host).fontFamily;const wrap=(text,width,size,weight=400)=>{measure.font=weight+' '+size+'px '+family;const lines=[];let row='';for(const ch of String(text||'')){if(ch==='\n'){lines.push(row);row='';}else if(row&&measure.measureText(row+ch).width>width){lines.push(row);row=ch;}else row+=ch;}if(row)lines.push(row);return lines;};
      let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><defs><linearGradient id="ultra-rainbow"><stop offset="0" stop-color="#6fe8dd"/><stop offset=".33" stop-color="#fff0af"/><stop offset=".66" stop-color="#ee94d4"/><stop offset="1" stop-color="#8baeff"/></linearGradient></defs><rect width="100%" height="100%" fill="'+(document.documentElement.dataset.theme==='dark'?'#222a25':'#faf9f3')+'"/><g transform="translate('+ox+' '+oy+')">';
      [...(fixedPositions.frames||new Map()).values()].forEach(f=>{const g=P.node(s,f.id),c=P.getColor(s,g);svg+='<rect x="'+f.x+'" y="'+f.y+'" width="'+f.width+'" height="'+f.height+'" rx="16" fill="'+c+'" fill-opacity=".04" stroke="'+c+'" stroke-width="2" stroke-dasharray="7 5"/>';});
      const ids=new Set(nodes.map(n=>n.id));
      nodes.forEach(n=>{if(n.parentId&&ids.has(n.parentId))svg+='<path d="'+edgePath(P.node(s,n.parentId),n,n.lineStyle)+'" fill="none" stroke="'+(n.lineColor==='auto'?(document.documentElement.dataset.theme==='dark'?'#a6b6ac':'#606c64'):n.lineColor)+'" stroke-width="'+n.lineWidth+'" '+''+'/>';});
      nodes.forEach(n=>{if(ids.has(n.layoutParentId))svg+='<path d="'+edgePath(P.node(s,n.layoutParentId),n)+'" fill="none" stroke="'+layoutEdgeColor()+'" stroke-width="'+n.lineWidth+'" stroke-dasharray="5 5"/>';});
      nodes.forEach(n=>(n.additionalParentIds||[]).forEach(id=>{if(ids.has(id))svg+='<path d="'+edgePath(P.node(s,id),n,n.lineStyle)+'" fill="none" stroke="#738078" stroke-width="'+n.lineWidth+'"/>';}));
      if(s.policySettings.showAssociations)s.policyAssociations.forEach(l=>{if(ids.has(l.from)&&ids.has(l.to))svg+='<path d="'+edgePath(P.node(s,l.from),P.node(s,l.to),'reference')+'" fill="none" stroke="'+l.color+'" stroke-width="1.5" stroke-dasharray="5 5"/>';});
      for(const n of nodes){
        if(n.kind==='group'){
          const cs=colorStyle(n),d=dimensions(n),health=P.groupHealth(s,n);svg+='<g transform="translate('+n.x+' '+n.y+')">';
          if(n.imageIds.length){const data=await S.readDataURL((await S.getMedia(n.imageIds[0])).blob);svg+='<image x="6" y="5" width="22" height="22" preserveAspectRatio="xMidYMid meet" href="'+data+'"/>';}
          wrap(n.title,n.width-82,13,700).forEach((line,i)=>{svg+='<text x="34" y="'+(19+i*18)+'" font-family="'+esc(family)+'" font-size="13" font-weight="700" fill="'+cs.text+'">'+esc(line)+'</text>';});
          svg+=T`<text x="6" y="${d.height-4}" font-family="${esc(family)}" font-size="10" fill="${cs.text}">${esc(stateNames[n.status])} · 容错 ${health.failed} / ${health.tolerance}</text></g>`;continue;
        }
        const cs=colorStyle(n),d=dimensions(n),meta=s.policyMedia.find(m=>m.id===n.imageIds[0]),frame=P.imageFrame(n,meta),artwork=meta&&(meta.width/meta.height>1.2||meta.width/meta.height<.83),rx=n.shape==='square'?2:n.shape==='pill'?26:12,iconTop=n.imageIds.length&&n.imageMode==='icon',center=!!iconTop,tx=center?n.width/2:12;
        const text=(line,y,size,weight=400)=>'<text x="'+tx+'" y="'+y+'" text-anchor="'+(center?'middle':'start')+'" font-family="'+esc(family)+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+cs.text+'">'+esc(line)+'</text>';
        let data='';if(n.imageIds.length)data=await S.readDataURL((await S.getMedia(n.imageIds[0])).blob);
        const image=(x,y,w,h,opacity=1,align='xMidYMid')=>'<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="'+align+' '+(n.imageFit==='cover'?'slice':'meet')+'" opacity="'+opacity+'" href="'+data+'"/>';
        svg+='<g transform="translate('+n.x+' '+n.y+')"><defs><clipPath id="clip-'+n.id+'"><rect width="'+n.width+'" height="'+d.height+'" rx="'+rx+'"/></clipPath></defs><rect width="'+n.width+'" height="'+d.height+'" rx="'+rx+'" fill="'+cs.fill+'" stroke="'+(cs.prismatic?'url(#ultra-rainbow)':cs.border)+'" stroke-width="2"/>';
        if(data&&n.imageMode==='background'){
          const contain=n.imageFit==='contain',bw=contain?(artwork?n.width*.88:Math.min(96,n.width*.44)):n.width,bh=contain&&!artwork?Math.min(96,d.height*.72):d.height,bx=contain&&!artwork?n.width-10-bw:n.width-bw;
          svg+='<defs><linearGradient id="bg-fade-'+n.id+'"><stop offset=".04" stop-color="white" stop-opacity="0"/><stop offset=".76" stop-color="white"/></linearGradient><mask id="bg-mask-'+n.id+'"><rect width="'+n.width+'" height="'+d.height+'" fill="url(#bg-fade-'+n.id+')"/></mask></defs><g clip-path="url(#clip-'+n.id+')" mask="url(#bg-mask-'+n.id+')">'+image(bx,(d.height-bh)/2,bw,bh,n.imageOpacity/100,'xMaxYMid')+'</g>';
        }
        svg+='<text x="14" y="24" font-family="'+esc(family)+'" font-size="10" fill="'+cs.text+'">'+esc(n.kind==='group'?(P.isTopGroup(s,n)?T('国策组'):T('子组')):n.kind==='note'?T('便签'):n.status==='active'?T`已点亮·${P.maintenance(n).current}天`:stateNames[n.status])+'</text>';
        if(cs.quality)svg+='<text x="'+(n.width-14)+'" y="24" text-anchor="end" font-family="'+esc(family)+'" font-size="10" fill="'+cs.text+'">'+esc(cs.quality.name)+'</text>';
        let y=43;if(iconTop){svg+=image((n.width-frame.width)/2,31,frame.width,frame.height);y=31+frame.height+22;}
        wrap(n.title,n.width-28,n.fontSize,n.fontWeight).forEach(line=>{svg+=text(line,y,n.fontSize,n.fontWeight);y+=n.fontSize*1.2;});y+=2;
        wrap(n.rule,n.width-28,12).forEach(line=>{svg+=text(line,y,12);y+=16.2;});
        if(data&&n.imageMode==='banner')svg+=image(12,y+3,frame.width,frame.height);
        svg+='</g>';
      }
      svg+='</g></svg>';const stamp=P.day(Date.now());
      if(format==='svg'){await ctx.downloadFile(T`链序_我的国策_${stamp}.svg`,new Blob([svg],{type:'image/svg+xml'}));return;}
      const image=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error(T('导图图片生成失败，可以先保存SVG')));i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);});
      const ratio=Math.min(1.5,8192/width,8192/height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error(T('PNG生成失败，请试用SVG'));await ctx.downloadFile(T`链序_我的国策_${stamp}.png`,blob);
    }
    function keyboard(e){
      if(e.key==='Escape'&&drag){e.preventDefault();abortDrag();return;}
      if(!host||!host.isConnected||view!=='tree'||document.querySelector('dialog[open]'))return;
      if(e.target.closest('input,textarea,select,button,a,summary,[contenteditable=true]'))return;
      const mod=e.ctrlKey||e.metaKey;let action='';
      if(e.key==='Escape'){back();return;}
      if(mod&&e.key.toLowerCase()==='z')action=e.shiftKey?'redo':'undo';
      else if(mod&&e.key.toLowerCase()==='y')action='redo';
      else if((e.key==='Enter'||e.key==='F2')&&selected)action='properties';
      else if(e.key==='Delete'&&selectedEdge){e.preventDefault();deleteEdge(selectedEdge.kind,selectedEdge.id).catch(error=>ctx.toast(error.message));return;}
      if(action){e.preventDefault();actionByName(action,{dataset:{}}).catch(error=>ctx.toast(error.message));}
    }
    document.addEventListener('keydown', keyboard);
    document.addEventListener('visibilitychange', () => { if(host)host.classList.toggle('motion-paused',document.hidden);if (document.hidden) flushProperties().catch(error => ctx.toast(error.message)); });
    document.addEventListener('keyup', e => { if (e.code === 'Space') { space = false; if (host) { const s = host.querySelector('.p-stage'); if (s) s.classList.remove('panning'); } } });
    window.addEventListener('resize', () => { if (host && host.isConnected && view === 'tree') { clearTimeout(resizing); resizing = setTimeout(() => { scheduleGeometry();applyCamera(); drawMinimap(); }, 150); } });
    function back(){if(!host||!host.isConnected)return false;if(selectedEdge){selectedEdge=null;draw();return true;} if (connectMode) { connectMode = ''; draw(); return true; } if (paneOpen) { paneOpen = false; drawPane(); return true; } if (view !== 'tree') { view = 'tree'; renderView(); return true; } return false; }
    function leave(){if(slotDrag){clearTimeout(slotDrag.timer);finishSlotGhost(slotDrag);slotDrag=null;}if(host&&host.isConnected&&view==='tree'&&host.querySelector('.p-stage .p-node')){keptRoot=host;keptKey=pageKey();}else keptRoot=null;abortDrag();selectionIntent++;if(interacting)finishInteraction();clearTimeout(interactionTimer);if(frame!=null){cancelAnimationFrame(frame);frame=null;}minimapCache=null;if(sizeObserver)sizeObserver.disconnect();if(binSizeObserver)binSizeObserver.disconnect();if(binGeometryFrame!=null){cancelAnimationFrame(binGeometryFrame);binGeometryFrame=null;}if(geometryFrame!=null){cancelAnimationFrame(geometryFrame);geometryFrame=null;}if(lightObserver)lightObserver.disconnect();selectedEdge=null;lastNodeTap=null;gesture=null;connectMode='';paneOpen=false;pointers.clear();}
    function reset(){leave();keptRoot=null;clearTimeout(propertyTimer); clearTimeout(cameraTimer); if (frame != null) cancelAnimationFrame(frame); gesture = null; pointers.clear(); selected = null; multi.clear(); view = 'tree'; libraryDeleted=false;librarySelected=null;binCamera=null;undoStack = []; redoStack = []; camera = null; paneOpen = false; heights.clear(); fixedPositions.clear(); }
    return { page, mount, refresh, back, reset, leave, selectNode, flush: flushProperties };
  }
  global.LianxuPolicyUI = { create };
})(typeof globalThis === 'object' ? globalThis : this);
