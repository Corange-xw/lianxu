(async function () {
  'use strict';
  const T = globalThis.LianxuT;
  const C = window.LianxuCore, P = window.LianxuPolicy, S = window.LianxuStorage, KEY = 'corange.lianxu.state.v2', PREVIOUS = 'corange.lianxu.before-import.v2', CAMERA_KEY='corange.lianxu.policy-camera.v1';
  const app = document.getElementById('app'), dialog = document.getElementById('dialog');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const glyphs = {
    focus: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    link: '<g transform="rotate(-45 12 12)"><rect x="1.2" y="7.2" width="13.2" height="9.6" rx="4.8"/><rect x="9.6" y="7.2" width="13.2" height="9.6" rx="4.8"/></g>',
    group: '<rect x="2" y="3" width="8" height="6" rx="1"/><rect x="14" y="3" width="8" height="6" rx="1"/><rect x="8" y="16" width="8" height="6" rx="1"/><path d="M6 9v4h12V9m-6 4v3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    list: '<rect x="3" y="4" width="5" height="5" rx="1"/><rect x="3" y="15" width="5" height="5" rx="1"/><path d="M12 5h9m-9 3h7m-7 8h9m-9 3h7"/>',
    records: '<path d="M5 3h14v18H5V3Zm4 5h6m-6 4h6m-6 4h4"/>',
    settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>',
    play: '<path d="m8 5 11 7-11 7V5Z"/>', pause: '<path d="M8 5v14m8-14v14"/>',
    check: '<path d="m5 12 4 4L19 6"/>', arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    trophy: '<path d="M8 3h8v5a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 1v6m-4 3h8m-6-3h4v3"/>',
    restart: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', up: '<path d="m6 15 6-6 6 6"/>', left: '<path d="m15 6-6 6 6 6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4m8-4v4"/><circle cx="8.5" cy="14.5" r=".6" fill="currentColor"/><circle cx="12" cy="14.5" r=".6" fill="currentColor"/><circle cx="15.5" cy="14.5" r=".6" fill="currentColor"/>',
    folder: '<path d="M3 6h7l2 2h9v12H3V6Z"/>', unit: '<circle cx="12" cy="12" r="6"/>',
    archive: '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8m-10 4h6"/>',
    scale: '<path d="M12 3v17m-5 1h10M4 7h16M5 7l-4 7h8L5 7Zm14 0-4 7h8l-4-7Z"/>',
    star: '<path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1.1 6.2-5.7-3-5.7 3 1.1-6.2L3.2 9.6l6.3-.9L12 3Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="m9 3 6 0-1 6 4 4v2H6v-2l4-4-1-6Zm3 12v7"/>',
    leaf: '<path d="M20 4c-9-1-16 3-16 10a6 6 0 0 0 6 6c7 0 11-7 10-16ZM5 20 16 9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    edit: '<path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4"/>',
    grip: '<circle cx="8" cy="5" r="1"/><circle cx="16" cy="5" r="1"/><circle cx="8" cy="12" r="1"/><circle cx="16" cy="12" r="1"/><circle cx="8" cy="19" r="1"/><circle cx="16" cy="19" r="1"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>', upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v5h16v-5"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="' + esc(name) + '">' + (glyphs[name] || glyphs.link) + '</svg>';
  const button = (label, action, attrs = '', style = '', glyph = '') => '<button type="button" class="button ' + style + '" data-action="' + action + '" ' + attrs + '>' + (glyph ? icon(glyph) : '') + label + '</button>';
  const smallIcon = (name, action, label, attrs = '') => '<button type="button" class="icon-button" data-action="' + action + '" aria-label="' + esc(label) + '" title="' + esc(label) + '" ' + attrs + '>' + icon(name) + '</button>';
  const kindOptions = (selected = '', create = false, all = false) => C.categories(state).filter(c => all || !c.archived || c.id === selected).map(c => [c.id, T.data(c.name) + (c.archived ? T('（已停用）') : '')]).concat(create ? [['__new__', T('＋ 自定义分类')]] : []);
  function options(items, selected) { return items.map(([value, name]) => '<option value="' + esc(value) + '" ' + (String(value) === String(selected) ? 'selected' : '') + '>' + esc(name) + '</option>').join(''); }
  function goalOptions(value, custom = false) { const values = C.GOALS.slice(); if (!custom && !values.includes(Number(value))) values.push(Number(value)); return options(values.map(n => [n, T`${n}分钟`]).concat(custom ? [['custom', T('自定义')]] : []), custom && !C.GOALS.includes(Number(value)) ? 'custom' : value); }
  const duration = C.formatDuration;
  const targetLabel = c => c.durationless ? T`自由时长 · 最低${c.minimumMinutes || 0}分` : T`${c.goalMinutes}分钟`;
  const dateFormatter = new Intl.DateTimeFormat(T.locale, { month: T.lang === 'en' ? 'short' : 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const clockFormatter = new Intl.DateTimeFormat(T.locale, { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateTime = at => dateFormatter.format(new Date(at));
  const timeOf = at => clockFormatter.format(new Date(at));
  const dialogBackStack = [];
  let savedRaw = null, eligibilityTimer, appliedAppearance = '', nativeAppearance = '', renderedDay = '', state, storageProblem = '', toastTimer, dialogHandler = null, previousFocus = null, lastResult = null, pendingImport = null, hasPrevious = false, saveQueue = Promise.resolve();
  const routes = ['focus', 'chains', 'groups', 'policies', 'records', 'settings'];
  let route = routes.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'focus';
  let draft = { chainId: '', task: '', kind: '', goalMinutes: 0, runKey: '' };
  let chainType = 'all', archivedChains = false, chainPage = 0, selectedNodeId = '', showArchivedNodes = false, groupView = 'cards', lastRoute = '';
  let recordTab='tasks',recordFiltersOpen=false,recordToolsOpen=false;
  let recordFilter = { tier: 'all', chainId: 'all', kind: 'all', type: 'all' }, recordPage = 0;
  const collapsed = new Set(),recordExpanded=new Set();
  try { const raw = await S.load(KEY); state = raw ? C.validateState(JSON.parse(raw), true) : C.initial(); await S.seed(KEY, state); savedRaw = JSON.stringify(state); hasPrevious = !!(await S.load(PREVIOUS)); }
  catch (error) { storageProblem = T`本机数据未通过读取检查，请从备份恢复：${error.message}`; state = C.initial(); }
  function validCamera(v){return v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.scale)&&v.scale>=.15&&v.scale<=3;}
  try{const pref=JSON.parse(await S.load(CAMERA_KEY)||'null');if(pref&&pref.createdAt===state.createdAt&&validCamera(pref.camera))state.policySettings.camera={...pref.camera};}catch(_){/* A stale view preference must not block the actual library. */}
  function rememberPolicyCamera(value,source){
    if(storageProblem||source!==state.createdAt||!validCamera(value))return Promise.resolve();
    const camera={x:value.x,y:value.y,scale:value.scale};
    const task=saveQueue.then(()=>{if(!storageProblem&&source===state.createdAt){state.policySettings.camera=camera;return S.putRaw(CAMERA_KEY,JSON.stringify({createdAt:source,camera}));}});
    saveQueue=task.catch(()=>{});return task;
  }
  let syncUI=null, groupFlow=null;
  async function replaceShared(next){const task=saveQueue.then(async()=>{if(storageProblem)throw new Error(T('请先恢复有效备份'));if(state.session||state.groupRun||state.groupReservation)throw new Error(T('本机有未结算任务，请稍后合并'));if(next.revision!==state.revision)throw new Error(T('本机内容刚刚变化，请重新合并'));next=C.validateState(next,true);next.revision=state.revision+1;const raw=await S.commit(KEY,next,state.revision);state=next;savedRaw=raw;resetViewsAfterImport();render();});saveQueue=task.catch(()=>{});return task;}
  function activeChains() { return C.sortedChains(state); }
  function chain(id) { return state.chains.find(c => c.id === id); }
  function selectedNode() { const n = state.nodes.find(n => n.id === selectedNodeId); return n && (showArchivedNodes || !n.archived) ? n : null; }
  function save(action) {
    const task = saveQueue.then(async () => {
      if (storageProblem) throw new Error(T('数据处于保护模式，请先恢复有效备份'));
      const next = C.apply(state, action); if(syncUI)syncUI.record(next,state);let nextRaw;
      try { nextRaw = await S.commit(KEY, next, state.revision); }
      catch (error) { if (error.currentRaw) { state = C.validateState(JSON.parse(error.currentRaw), true); savedRaw = error.currentRaw; render(); throw new Error(T('其他窗口已更新记录，已刷新，请重新操作')); } throw error; }
      state = next; savedRaw = nextRaw; updatePrompts(); scheduleEligibility();if(syncUI)syncUI.afterSaved();
    });
    saveQueue = task.catch(() => {}); return task;
  }
  async function transact(action, message = '') { await save(action); render(); if (message) toast(message); }
  function updatePrompts() { const chip = app.querySelector('.prompt-chip'); if (chip) { const n = state.policyPrompts.filter(p => !p.resolvedAt).length; if (n) chip.lastChild.textContent = T`国策联动 ${n}`; else chip.remove(); } const actions = null; if (!actions) return; const count = state.policyPrompts.length, el = actions.querySelector('.header-policy-prompts'); if (!count) { if (el) el.remove(); } else if (el) el.textContent = T`联动 ${count}`; else actions.insertAdjacentHTML('afterbegin', T`<button class="link-button header-policy-prompts" data-action="policy-prompts">联动 ${count}</button>`); }
  const policyUI = window.LianxuPolicyUI.create({ getState: () => state, saveCamera:rememberPolicyCamera, commit: async (a, repaint = false) => { await save(a); if (repaint) render(); }, toast, dateTime, form, showDialog, closeDialog, downloadFile });
  syncUI=await window.LianxuSyncUI.create({getState:()=>state,replace:replaceShared,render,toast,form,closeDialog,download});
  groupFlow=window.LianxuGroupFlow.create(dialog,{save,toast,refresh: id => { const root=dialog.dataset.groupId, top=dialog.scrollTop; groupDetail(root); dialog.scrollTop=top; const handle=Array.from(dialog.querySelectorAll('[data-flow-grip]')).find(el=>el.dataset.flowGrip===id); if(handle)handle.focus({preventScroll:true}); render(); }});
  function toast(message) { const el = document.getElementById('toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 4200); }
  function setTheme() {
    const dark = state.settings.theme === 'dark' || (state.settings.theme === 'system' && matchMedia('(prefers-color-scheme:dark)').matches), palette = state.settings.palette || 'green';
    const key = palette + ':' + dark; if (key === appliedAppearance) return;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.dataset.palette = palette;
    if (window.LianxuAndroid && window.LianxuAndroid.setAppearance) {
      const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      if (key !== nativeAppearance) { window.LianxuAndroid.setAppearance(background, dark); nativeAppearance = key; }
    }
    appliedAppearance = key;
  }
  function resolveDraft() {
    const step = state.groupRun ? state.groupRun.queue[state.groupRun.index] : null;
    if (step) { const key = state.groupRun.id + ':' + state.groupRun.index; if (draft.runKey !== key) draft = { chainId: step.chainId, task: step.task, kind: step.kind, goalMinutes: step.goalMinutes, runKey: key }; }
    else if (draft.runKey) draft = { chainId: '', task: '', kind: '', goalMinutes: 0, runKey: '' };
    let c = chain(draft.chainId); if (!c || c.archived) {
      const available=activeChains(),ids=new Set(available.map(c=>c.id)),recent=state.events.find(e=>ids.has(e.chainId)&&['reserved','reservation_success','focus_success','focus_failed'].includes(e.type));
      c=chain(state.settings.lastChainId);if(!c||c.archived)c=recent?chain(recent.chainId):available.find(c=>c.tier==='ordinary')||available[0];
      draft={chainId:c?c.id:'',task:'',kind:c?c.kind:'',goalMinutes:c?c.goalMinutes:0,runKey:''};
    }
    if (c) { if (!draft.kind) draft.kind = c.kind; if (!draft.goalMinutes) draft.goalMinutes = c.goalMinutes; } return c;
  }
  function captureDraft() { const goal = document.getElementById('focus-goal'), task = document.getElementById('focus-task'), kind = document.getElementById('focus-kind'); if (goal) draft.goalMinutes = Number(goal.value); if (task) draft.task = task.value; if (kind && kind.value !== '__new__') draft.kind = kind.value; }
  async function rememberChain(id){if(state.settings.lastChainId!==id)await save({type:'settings',lastChainId:id});}
  function reservationState(r){return C.reservationOverdue(r)?'late':C.reservationInGrace(r)?'grace':'waiting';}
  function activeReservation() {
    return state.groupReservation || (state.session?.phase === 'reserved' ? state.session : null);
  }
  function reservationRemaining(reservation, now = Date.now()) {
    const seconds = Math.max(0, Math.ceil((reservation.deadline - now) / 1000));
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
  function focusElapsed(session, now = Date.now()) {
    const seconds = Math.floor(C.elapsed(session, now) / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
    const remainder = String(seconds % 60).padStart(2, '0');
    return (hours ? hours + ':' : '') + minutes + ':' + remainder;
  }
  function reservationTiming(reservation) {
    const phase = reservationState(reservation);
    const content = phase === 'waiting'
      ? T`<span>预约剩余</span><strong data-reservation-countdown>${reservationRemaining(reservation)}</strong>`
      : '<strong>' + (phase === 'grace' ? T('缓冲中') : T('缓冲已结束')) + '</strong>';
    const cancel = phase === 'late' || !state.settings.allowReservationCancel ? '' : smallIcon('close', 'cancel-reservation', T('取消预约'), 'data-id="' + esc(reservation.id) + '"');
    const deadline = T`<div class="reservation-deadline">预约截止：<time datetime="${new Date(reservation.deadline).toISOString()}">${esc(dateTime(reservation.deadline))}</time></div>`;
    return '<div class="reservation-tools" data-reservation-state="' + phase + '"><div class="reservation-timing">' + content + '</div>' + deadline + cancel + '</div>';
  }
  function reservationPresets() {
    return '<div class="preset-buttons">' + [5, 10, 15, 30, 45, 60].map(minutes =>
      T`<button type="button" class="button small" data-modal="reservation-preset" data-minutes="${minutes}">${minutes}分</button>`
    ).join('') + '</div>';
  }
  function rememberEndedSession(s) { draft = { chainId: s.chainId, task: '', kind: s.kind, goalMinutes: s.goalMinutes, runKey: '', reservationChainId: s.reservationChainId || draft.reservationChainId || '' }; }
  function resetViewsAfterImport() { recordTab='tasks';draft = { chainId: '', task: '', kind: '', goalMinutes: 0, runKey: '' }; recordFilter = { tier: 'all', chainId: 'all', kind: 'all', type: 'all' }; recordPage = 0; chainPage = 0; chainType = 'all'; archivedChains = false; selectedNodeId = ''; showArchivedNodes = false; collapsed.clear();recordExpanded.clear(); lastResult = null; policyUI.reset(); rememberPolicyCamera(state.policySettings.camera,state.createdAt).catch(error=>toast(error.message)); }
  function changeRoute(next) { captureDraft(); route = next; location.hash = next; render(); }
  function pageSize(kind) { const mobile = window.innerWidth <= 680; return Math.max(2, Math.min(kind === 'chain' ? 8 : 12, Math.floor((window.innerHeight - (mobile ? kind === 'chain' ? 240 : 365 : kind === 'chain' ? 200 : 240)) / (kind === 'chain' ? 94 : 60)))); }
  function empty(title, action = '') { return '<div class="empty"><p>' + title + '</p>' + action + '</div>'; }
  function rail(count, compact = false) {
    const filled = Math.min(count, 8);
    return T`<div class="node-rail ${compact ? 'compact' : ''}" aria-label="连续兑现${count}次">${Array.from({ length: 10 }, (_, i) => '<span class="chain-node ' + (i < filled ? 'on' : '') + '"></span>' + (i < 9 ? '<span class="node-line ' + (i < filled - 1 ? 'on' : '') + '"></span>' : '')).join('')}${count > 8 ? '<span class="rail-more">#' + count + '</span>' : ''}</div>`;
  }
  function minuteNumber(ms) { const n = ms / C.MINUTE; return n >= 10000 ? T`${(n / 10000).toFixed(1)}万` : String(Math.round(n * 10) / 10); }
  function summaryStrip() {
    const { todayMs, todayUnits, totalMs, longest } = C.homeStats(state);
    const todayTime = C.timeDisplay(todayMs), totalTime = C.timeDisplay(totalMs);
    return T`<section class="summary-strip" aria-label="专注统计">${[[T('今日专注'), todayTime.value, todayTime.unit], [T('今日兑现'), todayUnits, T('个任务')], [T('当前最长链'), '#' + longest, T('次连续兑现')], [T('累计投入'), totalTime.value, totalTime.unit]].map(([label, value, unit]) => '<div class="metric"><span class="metric-label">' + label + '</span><strong class="' + (String(value).length > 5 ? 'long-number' : '') + '">' + value + '</strong><span class="metric-unit">' + unit + '</span></div>').join('')}</section>`;
  }
  function homePicker() {
    captureDraft();
    const selected = resolveDraft()?.id;
    const entry = (item, glyph, description, type, color, isSelected = false, disabled = false) =>
      '<button type="button" class="home-picker-entry ' + color + '" data-modal="pick-home" data-kind="' + type + '" data-id="' + esc(item.id) + '"' +
      (isSelected ? ' aria-current="true"' : '') + (disabled ? ' disabled' : '') + '><span class="chain-symbol">' + icon(glyph) +
      '</span><span class="home-picker-entry-text"><strong>' + esc(item.name) + '</strong><small>' + esc(description) + '</small></span>' +
      icon(isSelected ? 'check' : 'right') + '</button>';
    const chains = activeChains().map(c => entry(c, c.tier === 'elite' ? 'star' : c.tier === 'scout' ? 'focus' : 'link',
      C.TIERS[c.tier] + ' · #' + c.streak + ' · ' + targetLabel(c), 'chain', c.color, selected === c.id));
    const groups = C.children(state, null).filter(n => n.nodeType === 'group').map(group => {
      const {queue} = safeQueue(group.id);
      const type = group.oneTime ? T('一次性') : T('可重复');
      return entry(group, 'group', queue.length ? T`${queue.length} 个步骤 · ${type}` : T('尚无可执行步骤'), 'group', '', false, !queue.length);
    });
    const section = (title, items) => items.length ? '<section><h3>' + title + '</h3>' + items.join('') + '</section>' : '';
    showDialog(T('选择链条或任务群'), '<div class="home-picker-options">' + section(T('链条'), chains) + section(T('任务群'), groups) + '</div>', null, false, 'dialog');
  }
  async function pickHome(button) {
    if (state.session || state.groupRun || state.groupReservation) throw new Error(T('请先结算当前任务与排程'));
    const id = button.dataset.id;
    if (button.dataset.kind === 'group') {
      await save({ type: 'begin_group', nodeId: id });
      toast(T`已选择任务群第${state.groupRun.index + 1}步`);
    } else {
      const selected = chain(id);
      if (!selected || selected.archived) throw new Error(T('这条链已不可用'));
      await rememberChain(id);
      if (draft.chainId !== id) draft = { chainId: id, task: selected.defaultTask, kind: selected.kind, goalMinutes: selected.goalMinutes, runKey: '' };
    }
    lastResult = null;
    closeDialog();
    render();
    app.querySelector('#focus-chain:not(:disabled), [data-action="run-order"]')?.focus({preventScroll:true});
  }
  function runOrderDialog(){
    const r=state.groupRun;if(!r)return;const blocked=!!state.session||!!r.pendingStep||!!(r.deadline&&Date.now()>r.deadline),ids=new Set(C.descendants(state,r.rootId)),groups=state.nodes.filter(n=>ids.has(n.id)&&n.nodeType==='group'&&!n.archived),done=new Set(r.completedKeys||[]),disabled=blocked?' disabled':'';
    showDialog(T`执行顺序 · ${r.name}`,T`<p class="small-muted">${state.session?T('先结算正在进行的任务，再选择起点。'):blocked?T('请先处理任务群超时。'):T('可从任意任务或任务组继续。跳过的任务不会自动记为完成。')}</p><div class="run-start-controls"><div class="field"><label for="run-start-group">从任务组开始</label><select id="run-start-group"${disabled}>${options(groups.map(n=>[n.id,C.nodePath(state,n.id).join(' / ')]),r.rootId)}</select></div><button type="button" class="button" data-modal="seek-group-node"${disabled}>从该组继续</button></div><ol class="execution-list seek-list">${r.queue.map((q,i)=>T`<li class="${i===r.index?'current':done.has(q.key)?'done':''}"><span class="step-number">${done.has(q.key)?icon('check'):i+1}</span><div><strong>${esc(q.task)}</strong><span>${esc(q.path.slice(0,-1).join(' / '))}</span><small>${done.has(q.key)?T('已完成'):i===r.index?T('当前步骤'):T('待完成')} · ${targetLabel(q)}</small></div><button type="button" class="button small" data-modal="seek-group-step" data-index="${i}"${disabled}>从这里继续</button></li>`).join('')}</ol>`,null,true,'dialog');
  }
  function runbar() {
    const r = state.groupRun; if (!r) return ''; const next = r.queue[r.index];
    const overdue = r.deadline && Date.now() > r.deadline;
    return '<div class="runbar"><div class="run-index">' + (r.index + 1) + '<small>/' + r.queue.length + '</small></div><div class="run-main"><strong>' + esc(r.name) + '</strong><span>' + (r.pendingStep ? T('该步骤已完成，等待整组超时判定') : T`第${r.index + 1}步 · ${esc(next.task)}`) + (r.deadline ? T` · 整组最晚 ${timeOf(r.deadline)}` : '') + '</span></div>' + button(overdue ? T('超时判定') : T('执行顺序'), overdue ? 'group-window' : 'run-order', overdue && state.session ? T('disabled title="请先结算当前单元"') : '', 'small', overdue ? 'scale' : 'group') + (!state.session ? smallIcon('close', 'end-group', T('取消选择，保留进度')) : '') + '</div>';
  }
  // The reservation chain only bites if its record is in plain sight, so show
  // what is at stake beside the main chain and while a reservation waits.
  function chainPair(c) {
    const item = (label, counter, aux) => T`<span class="chain-pair-item${aux ? ' is-aux' : ''}"><small>${label}</small><b>#${counter.streak}</b><em>最佳 #${counter.best}</em></span>`;
    return '<div class="chain-pair">' + item(T('主链'), c, false) + item(T('预约链'), c.aux, true) + '</div>';
  }
  function auxStake(aux, late) {
    return T`<div class="aux-stake${late ? ' is-late' : ''}"><div class="aux-stake-now"><small>预约链</small><strong>#${aux.streak}</strong></div><div class="aux-stake-paths"><span class="aux-win">${icon('check')}按时开始 → <b>#${aux.streak + 1}</b></span><span class="aux-lose">${icon('close')}失约 → 清零，从 #1 重来${aux.best ? T`（最佳 #${aux.best}）` : ''}</span></div></div>`;
  }
  function auxLossText(aux, mainStreak) {
    const main = mainStreak == null ? '' : T`主链 #${mainStreak} 不受影响。`;
    return (aux.streak ? T`将清空预约链 <b>#${aux.streak}</b>${aux.best ? T`（最佳 #${aux.best}）` : ''}，下次从 #1 重新开始。` : T('预约链目前为 #0，失约会开启新一轮。')) + main;
  }
  function groupAux(r) { const g = r && state.nodes.find(n => n.id === r.nodeId); return g && g.aux ? g.aux : null; }
  // ---- 2.11 home: one dial, one focus chain, one reservation signal ----
  function promptChip() { const n = state.policyPrompts.filter(p => !p.resolvedAt).length; return n ? T`<button type="button" class="prompt-chip" data-action="policy-prompts">${icon('group')}国策联动 ${n}</button>` : ''; }
  function dial({ value, unit, label = '', fraction = 0, tone = 'focus', live = '' }) {
    const r = 100, len = 2 * Math.PI * r, f = Math.max(0, Math.min(1, fraction || 0));
    const ticks = Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, inner = i % 3 ? 84 : 80; return '<line x1="' + (120 + Math.sin(a) * 88).toFixed(1) + '" y1="' + (120 - Math.cos(a) * 88).toFixed(1) + '" x2="' + (120 + Math.sin(a) * inner).toFixed(1) + '" y2="' + (120 - Math.cos(a) * inner).toFixed(1) + '"/>'; }).join('');
    return '<div class="dial tone-' + tone + '"><svg viewBox="0 0 240 240" aria-hidden="true"><circle class="dial-track" cx="120" cy="120" r="' + r + '"/><g class="dial-ticks">' + ticks + '</g><circle class="dial-arc" data-dial-arc data-len="' + len.toFixed(2) + '" cx="120" cy="120" r="' + r + '" stroke-dasharray="' + len.toFixed(2) + '" stroke-dashoffset="' + (len * (1 - f)).toFixed(2) + '" transform="rotate(-90 120 120)"/></svg><div class="dial-center"><strong ' + live + '>' + value + '</strong><span>' + unit + '</span>' + (label ? '<small>' + label + '</small>' : '') + '</div></div>';
  }
  // Keep the whole home page on one screen: whatever the title, receipt or
  // system font size take up, the dial gives way first, then the text tightens.
  function fitHome() {
    const page = route === 'focus' && app.querySelector('.focus-page.v2'), dialEl = page && page.querySelector('.dial'); if (!dialEl) return;
    const active = document.activeElement; if (active && app.contains(active) && active.matches('input,textarea')) return;
    const over = () => page.scrollHeight - page.clientHeight;
    dialEl.style.removeProperty('--dial'); page.classList.remove('is-tight');
    if (over() <= 0) return;
    if (dialEl.offsetHeight - over() < 136) page.classList.add('is-tight');
    const extra = over(); if (extra > 0) dialEl.style.setProperty('--dial', Math.max(108, Math.floor(dialEl.offsetHeight - extra)) + 'px');
  }
  function setDial(fraction) { const arc = app.querySelector('[data-dial-arc]'); if (!arc) return; const len = Number(arc.dataset.len), offset = (len * (1 - Math.max(0, Math.min(1, fraction)))).toFixed(2); if (arc.getAttribute('stroke-dashoffset') !== offset) arc.setAttribute('stroke-dashoffset', offset); }
  function focusFraction(s, now = Date.now()) { const goal = s.durationless ? Math.max(1, s.minimumMinutes || 0) : s.goalMinutes; return C.elapsed(s, now) / (goal * C.MINUTE); }
  function bookingFraction(r, now = Date.now()) { return (r.deadline - now) / ((r.reservationMinutes || 15) * C.MINUTE); }
  function focusPage() {
    const chip = promptChip();
    if (state.groupRun && state.groupRun.pendingStep) return T`<section class="focus-page v2">${chip}${summaryStrip()}${runbar()}<div class="focus-card"><h2>本单元已记录</h2><p class="small-muted">整组完成窗口已过，需要先处理超时，再继续排程或结算整组。</p><div class="focus-cta">${button(T('处理整组超时'), 'group-window', '', 'primary', 'scale')}</div></div></section>`;
    if (state.groupReservation) {
      const r = state.groupReservation, late = C.reservationOverdue(r), phase = reservationState(r);
      return T`<section class="focus-page v2 has-session">${chip}${summaryStrip()}<div class="focus-card"><div class="focus-head"><div class="hero-chain static"><span class="hero-icon tone-res">${icon('group')}</span><span class="hero-text"><strong>${esc(r.name)}</strong><small>任务群预约</small></span></div></div>${dial({ value: late ? T('逾期') : reservationRemaining(r), unit: phase === 'grace' ? T('缓冲中') : late ? T('等待判定') : T('预约剩余'), fraction: late ? 0 : bookingFraction(r), tone: 'res', live: late ? '' : 'data-reservation-countdown' })}<p class="session-line">${esc(r.condition)}</p><p class="small-muted center">预约信号：${esc(r.signal)}</p>${groupAux(r) ? auxStake(groupAux(r), late) : ''}${reservationTiming(r)}<div class="focus-cta">${button(T('判定失约'), 'fail-group-reservation', '', 'ghost', 'scale')}${button(late ? T('处理逾期') : T('满足条件并开始'), late ? 'judge-group-reservation' : 'start-group-reserved', '', 'primary', 'play')}</div></div></section>`;
    }
    const s = state.session, c = s ? chain(s.chainId) : resolveDraft();
    if (!c) return T`<section class="focus-page v2">${chip}<div class="focus-card focus-empty"><span class="hero-icon">${icon('link')}</span><h2>先建一条专注链</h2><p class="small-muted">写下你的专注标志：一旦做了，就用最好的状态完成一次专注。</p><div class="focus-cta">${button(T('新建专注链'), 'create-chain', '', 'primary', 'plus')}</div></div></section>`;
    const level = C.chainLevel(state, c);
    const booked = s ? (s.phase === 'reserved' ? bookingChain() : null) : resolveBooking(c);
    const pairItem = (label, counter, res) => '<span class="home-pair-item' + (res ? ' is-res' : '') + '"><small>' + label + '</small><b>' + (counter ? '#' + counter.streak : '—') + '</b><em>' + (counter ? T`最佳 #${counter.best}` : T('未选')) + '</em></span>';
    const head = '<div class="home-caption"><div class="home-title"><span class="home-title-icon">' + icon(c.tier === 'elite' ? 'star' : 'leaf') + '</span><strong>' + esc(c.name) + '</strong></div><div class="home-badges">' + (c.tier === 'ordinary' ? '' : '<span class="tier-tag">' + C.TIERS[c.tier] + '</span>') + levelPill(level, levelAttrs(c)) + '</div></div>' +
      (s && s.phase !== 'reserved' ? '' : '<div class="home-pair">' + pairItem(T.as('主链', 'Focus'), c, false) + pairItem(T.as('预约链', 'Reservation'), booked ? booked.aux : null, true) + '</div>');
    let body;
    if (!s) {
      const free = c.durationless, goal = draft.goalMinutes || c.goalMinutes, booking = resolveBooking(c), locked = !!state.groupRun;
      const chips = free || locked ? '' : T`<div class="goal-chips" role="group" aria-label="目标时长">${smallIcon('minus', 'goal-step', T('缩短5分钟'), 'data-step="-5"')}${[25, 45, 60, 90].map(m => T`<button type="button" class="goal-chip" data-action="goal-set" data-minutes="${m}" aria-pressed="${goal === m}">${m} 分</button>`).join('')}${smallIcon('plus', 'goal-step', T('延长5分钟'), 'data-step="5"')}</div>`;
      body = T`${dial({ value: '00:00', unit: free ? T`自由时长 · 最低 ${c.minimumMinutes || 0} 分钟` : T`目标 ${goal} 分钟`, fraction: 0, tone: 'focus' })}<input type="hidden" id="focus-goal" value="${goal}">${chips}<div class="task-row"><textarea id="focus-task" maxlength="160" rows="1" placeholder="这一次，准备做什么？" aria-label="本次任务">${esc(draft.task || c.defaultTask)}</textarea><select id="focus-kind" class="kind-chip" aria-label="任务分类" ${locked ? 'disabled' : ''}>${options(kindOptions(draft.kind, true), draft.kind)}</select></div><div class="pair-cards"><button type="button" class="pair-card tone-res" data-action="pick-booking"><span class="pair-icon">${icon('clock')}</span><span class="pair-text"><small>预约信号</small><strong>${booking ? esc(booking.auxiliarySignal) : T('新建预约链')}</strong></span><span class="pair-count">${icon(booking ? 'right' : 'plus')}</span></button><div class="pair-card tone-focus pair-split"><button type="button" class="pair-main" id="focus-chain" data-action="home-picker" aria-haspopup="dialog" aria-label="切换专注链，当前专注标志：${esc(C.launchTrigger(state, c))}" ${locked ? 'disabled' : ''}><span class="pair-icon">${icon('check')}</span><span class="pair-text"><small>专注标志</small><strong>${esc(C.launchTrigger(state, c))}</strong></span></button><button type="button" class="pair-side" data-action="rules" data-id="${c.id}" aria-label="查看「${esc(c.name)}」的判例">${T.as('判例', 'Rules')}</button></div></div><div class="focus-cta">${button(booking ? T`预约 ${booking.reservationMinutes} 分` : T('预约'), 'reserve', '', 'ghost res', 'clock')}${button(T('立即专注'), 'start', '', 'primary', 'play')}</div>`;
    } else {
      const reserved = s.phase === 'reserved', late = reserved && C.overdue(s), paused = s.phase === 'paused';
      const target = s.goalMinutes, free = s.durationless, required = free ? s.minimumMinutes : target <= C.EARLY_MINUTES ? target : target - C.EARLY_MINUTES;
      if (reserved) {
        const b = bookingChain() || c, phase = reservationState(s);
        body = T`${dial({ value: late ? T('逾期') : reservationRemaining(s), unit: phase === 'grace' ? T('缓冲中') : late ? T('等待判定') : T('预约剩余'), label: esc(C.reservationName(b)), fraction: late ? 0 : bookingFraction(s), tone: 'res', live: late ? '' : 'data-reservation-countdown' })}<p class="session-line" title="${esc(s.task)}">${esc(s.task)}</p>${auxStake(b.aux, late)}<div class="aux-contract"><span>预约信号：${esc(s.auxiliarySignal)}</span><span>开始条件：${esc(s.auxiliaryCondition)}</span></div>${reservationTiming(s)}<div class="focus-cta">${button(T('判定失约'), 'fail-reservation', '', 'ghost', 'scale')}${button(late ? T('处理逾期') : T('满足条件并开始'), late ? 'judge-reservation' : 'start-reserved', '', 'primary', late ? 'scale' : 'play')}</div>`;
      } else {
        const eligible = C.canComplete(s), rule = c.rules.find(r => r.id === s.pauseRuleId);
        body = dial({ value: focusElapsed(s), unit: paused ? T('已暂停') : T('已专注'), label: free ? T`自由时长 · 最低 ${required} 分钟` : T`目标 ${target} 分钟`, fraction: focusFraction(s), tone: paused ? 'pause' : 'focus', live: 'data-focus-elapsed role="timer" aria-live="off"' }) +
          '<p class="session-line" title="' + esc(s.task) + '">' + esc(s.task) + '</p><div class="session-meta"><span class="badge">' + esc(T.data(C.categoryName(state, s.kind))) + '</span></div>' +
          '<div id="finish-rule" class="session-notice">' + (paused ? T`暂停不累计时间${rule ? ' · ' + esc(rule.behavior) : ''}` : eligible ? T('已达到可成功结束的门槛') : T`最早成功结束 ${timeOf(C.earliestAt(s))}`) + '</div>' +
          '<div class="focus-cta three">' + button(paused ? T('继续') : T('暂停'), paused ? 'resume' : 'pause', '', 'ghost', paused ? 'play' : 'pause') + button(T('中断'), 'judge-focus', '', 'ghost', 'scale') + button(T('完成'), 'finish', 'id="finish-button" ' + (eligible ? '' : 'disabled'), 'primary', 'check') + '</div>' +
          '<div class="form-note center">' + (free ? T('完成后记录实际投入；最低投入需要做满。') : T('最多提前15分钟；尚未达标时可判定失败。')) + '</div>';
      }
    }
    const receipt = !s && lastResult && (!state.groupRun || lastResult.groupRunId === state.groupRun.id) ? '<div class="receipt" role="status">' + icon(lastResult.success ? 'check' : 'pause') + '<span>' + (lastResult.success ? T`又兑现了一次 · <strong>${duration(lastResult.ms)}</strong>` : T('本次失败 · 不计入专注时长')) + '</span></div>' : '';
    return '<section class="focus-page v2' + (state.groupRun ? ' has-run' : '') + (s ? ' has-session' : '') + '">' + chip + summaryStrip() + runbar() + '<div class="focus-card ' + c.color + '">' + head + receipt + body + '</div></section>';
  }
  function pagination(page, count, size, prefix) { const pages = Math.max(1, Math.ceil(count / size)); return T`<div class="pagination"><span>${page + 1} / ${pages} 页 · ${count}项</span><div>${button(T('上一页'), prefix + '-prev', page <= 0 ? 'disabled' : '', 'small')}${button(T('下一页'), prefix + '-next', page + 1 >= pages ? 'disabled' : '', 'small')}</div></div>`; }
  // ---- 2.11 chains: focus chains and reservation chains are created and managed apart ----
  const SIGNS = [T('戴上降噪耳机'), T('打开台灯'), T('闭眼深呼吸三次'), T('坐到第一排座位'), T('手表换到另一只手'), T('把手机放进抽屉')];
  const SIGNALS = [[T('打响指'), T('没有声音的地方也能用')], [T('拍一下手'), T('一声脆响，倒计时开始')], [T('深呼吸三次'), T('把杂念留在上一秒')], [T('倒一杯水'), T('起身就是开始')], [T('定一个闹钟'), T('到点有声音提醒')], [T('敲两下桌面'), T('像落槌，这件事定了')]];
  let chainRole = 'focus';
  function bookingChain() { const s = state.session; return s ? chain(s.reservationChainId || s.chainId) : null; }
  function bookingFor(c) { return C.reservationChains(state).filter(r => C.isReservation(r) || r.id === c.id); }
  function resolveBooking(c) { if (!c) return null; const list = bookingFor(c), ok = id => id && list.find(r => r.id === id); return ok(draft.reservationChainId) || ok(state.settings.lastReservationChainId) || ok(c.id) || list[0] || null; }
  function chainGlyph(c) { return C.isReservation(c) ? 'clock' : c.tier === 'elite' ? 'star' : c.tier === 'scout' ? 'focus' : 'link'; }
  // attrs turns the badge into a button that opens the full level table.
  function levelPill(level, attrs = '') { const tag = attrs ? 'button' : 'span'; return '<' + tag + (attrs ? ' type="button" ' + attrs : '') + ' class="level-pill lv' + level.level + '">Lv.' + level.level + ' ' + level.name + (attrs ? icon('arrow') : '') + '</' + tag + '>'; }
  function levelAttrs(c, reservation = false, where = 'action') { return 'data-' + where + '="level-info" data-id="' + c.id + '" data-role="' + (reservation ? 'reservation' : 'focus') + '" aria-label="' + esc(T`查看「${reservation ? C.reservationName(c) : c.name}」的等级`) + '"'; }
  function levelLadder(level) {
    const hours = level.unit === 'h';
    return '<ol class="ladder">' + C.CHAIN_LEVELS.map(([name, from], i) => {
      const state = i < level.index ? 'done' : i === level.index ? 'now' : 'todo';
      const side = state === 'done' ? icon('check') : state === 'now' ? T('当前') : T`还差 ${levelValue(from - level.value, level.unit)}`;
      return '<li class="' + state + '"><span class="level-pill lv' + (i + 1) + '">Lv.' + (i + 1) + '</span><b>' + name + '</b><small>' + (hours ? T`${from} 小时起` : T`${from} 次起`) + '</small><em>' + side + '</em></li>';
    }).join('') + '</ol><p class="ladder-note">' + (hours ? T('每次成功的专注，按实际投入的时间累加。失败不加也不减，链条断了等级也不会掉。') : T('每兑现一次预约 +1 次。失约只清零连续次数，累计次数不变，等级不会掉。')) + '</p>';
  }
  function levelDialog(c, reservation) {
    const level = C.chainLevel(state, c, reservation), total = level.unit === 'h' ? T`累计专注 ${levelValue(level.value, 'h')}` : T`累计兑现 ${Math.round(level.value)} 次`;
    showDialog(reservation ? C.reservationName(c) : c.name, '<div class="level-hero"><span class="level-badge lv' + level.level + '"><small>Lv</small>' + level.level + '</span><div><strong>' + level.name + '</strong><span>' + total + '</span>' + levelBar(level) + '</div></div><h3 class="ladder-title">' + T('全部等级') + '</h3>' + levelLadder(level) +
      '<div class="menu-list"><button type="button" class="button" data-modal="chain-detail" data-role="' + (reservation ? 'reservation' : 'focus') + '" data-id="' + c.id + '">' + T('查看整条链') + '</button></div>', null, false, 'dialog');
  }
  function levelValue(v, unit) { return unit === 'h' ? (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10) + 'h' : T`${Math.round(v)}次`; }
  function levelBar(level) { return '<div class="level-track"><i style="width:' + Math.round(level.progress * 100) + '%"></i></div><small class="level-hint">' + (level.max ? T('已到最高等级') : T`距「${level.nextName}」还差 ${levelValue(level.next - level.value, level.unit)}`) + '</small>'; }
  function chainsHead() {
    const current = route === 'groups' ? 'groups' : chainRole;
    const seg = [['focus', T('专注链')], ['reservation', T.as('预约链', 'Reservations')], ['groups', T.as('任务群', 'Task groups')]].map(([k, n]) => '<button type="button" role="radio" aria-checked="' + (current === k) + '" data-action="chain-role" data-role="' + k + '">' + n + '</button>').join('');
    const add = current === 'groups' ? '' : button(T('新建'), current === 'reservation' ? 'create-reservation' : 'create-chain', '', 'primary small', 'plus');
    return T`<div class="page-head"><h1>链条</h1>${add}</div><div class="segmented" role="radiogroup" aria-label="链条类型">${seg}</div>`;
  }
  function chainCard(c) {
    const res = chainRole === 'reservation', counter = res ? c.aux : c, level = C.chainLevel(state, c, res), attrs = 'data-id="' + c.id + '"';
    const sub = res ? T`${(C.isReservation(c) && c.name === c.auxiliarySignal ? '' : T`信号：${esc(c.auxiliarySignal)} · `)}${c.reservationMinutes} 分钟内开始专注` : esc(C.launchTrigger(state, c));
    const use = res || c.archived ? '' : button(T('使用'), 'select-chain', attrs, 'small ghost', 'play');
    return T`<article class="chain-tile ${c.color}${res ? ' is-res' : ''}${c.tier === 'elite' && !res ? ' elite' : ''}${c.archived ? ' is-archived' : ''}"><button type="button" class="chain-tile-main" data-action="chain-detail" data-role="${res ? 'reservation' : 'focus'}" ${attrs}><span class="tile-icon">${icon(res ? 'clock' : chainGlyph(c))}</span><span class="tile-text"><strong>${esc(res ? C.reservationName(c) : c.name)}</strong><small>${sub}</small></span><span class="tile-count"><b>#${counter.streak}</b><small>最佳 #${counter.best}</small></span></button><div class="tile-foot"><button type="button" class="tile-level" ${levelAttrs(c, res)}>${levelPill(level)}<span class="level-track"><i style="width:${Math.round(level.progress * 100)}%"></i></span></button>${!res && c.tier !== 'ordinary' ? '<span class="tier-tag">' + C.TIERS[c.tier] + '</span>' : ''}${c.pinned ? T`<span class="pin-label" title="置顶">${icon('pin')}</span>` : ''}${use}${smallIcon('more', res ? 'reservation-menu' : 'chain-menu', T`管理${c.name}`, attrs)}</div></article>`;
  }
  function chainsPage() {
    const res = chainRole === 'reservation';
    const list = (res ? C.reservationChains(state, true) : C.sortedChains(state, true)).filter(c => !!c.archived === archivedChains && (!c.parentGroupId || archivedChains) && (res || chainType === 'all' || c.tier === chainType));
    const filters = T`<div class="list-filters">${res ? '' : T`<select id="chain-type" class="chip-select" aria-label="链条类型">${options([['all', T('全部类型')], ...Object.entries(C.TIERS)], chainType)}</select>`}<label class="chip-check"><input type="checkbox" id="archived-chains" ${archivedChains ? 'checked' : ''}>已归档</label>${res ? '' : T`<label class="chip-check"><input type="checkbox" id="elite-first" ${state.settings.eliteFirst !== false ? 'checked' : ''}>精锐置顶</label>`}</div>`;
    const intro = res ? T('<p class="list-intro">发出预约信号后，要在倒计时内开始专注。只有你主动承认失约，连续成功才会清零。</p>') : '';
    const body = list.length ? list.map(chainCard).join('') : '<div class="empty-card">' + icon(res ? 'clock' : 'link') + '<p>' + (archivedChains ? T`没有已归档的${res ? T('预约链') : T('专注链')}` : res ? T('还没有预约链。用一个固定的小动作，把“开始”约定下来。') : T('还没有专注链')) + '</p>' + (archivedChains ? '' : button(res ? T('新建预约链') : T('新建专注链'), res ? 'create-reservation' : 'create-chain', '', 'primary', 'plus')) + '</div>';
    return '<section class="chains-page v2">' + chainsHead() + intro + filters + '<div class="chain-list">' + body + '</div></section>';
  }
  function radar(axes) {
    const n = axes.length, R = 54, cx = 120, cy = 86, pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const poly = k => axes.map((_, i) => pt(i, R * k).map(v => v.toFixed(1)).join(',')).join(' ');
    const shape = axes.map((a, i) => pt(i, R * Math.max(.06, Math.min(1, a.value || 0))).map(v => v.toFixed(1)).join(',')).join(' ');
    const labels = axes.map((a, i) => { const [x, y] = pt(i, R + 14), anchor = Math.abs(x - cx) < 4 ? 'middle' : x < cx ? 'end' : 'start', dy = y < cy - 20 ? -12 : 0; return '<text x="' + x.toFixed(1) + '" y="' + (y + dy).toFixed(1) + '" text-anchor="' + anchor + '"><tspan class="r-label">' + esc(a.label) + '</tspan><tspan class="r-value" x="' + x.toFixed(1) + '" dy="13">' + esc(a.text) + '</tspan></text>'; }).join('');
    return '<svg class="radar" viewBox="0 0 240 172" role="img" aria-label="' + esc(axes.map(a => a.label + ' ' + a.text).join(T('，'))) + '">' + [1, .66, .33].map(k => '<polygon class="r-ring" points="' + poly(k) + '"/>').join('') + axes.map((_, i) => { const [x, y] = pt(i, R); return '<line class="r-axis" x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>'; }).join('') + '<polygon class="r-shape" points="' + shape + '"/>' + labels + '</svg>';
  }
  function relRadar(m, all, defs) { return radar(defs.map(([key, label, fmt, absolute]) => { const max = Math.max(1e-9, ...all.map(x => x[key] || 0)); return { label, value: absolute ? m[key] : (m[key] || 0) / max, text: fmt(m[key]) }; })); }
  const WEEKS = 4, recentSince = () => Date.now() - WEEKS * 7 * 864e5;
  function focusMetrics(c) {
    const ev = state.events.filter(e => e.chainId === c.id), ok = ev.filter(e => e.type === 'focus_success'), bad = ev.filter(e => e.type === 'focus_failed'), since = recentSince();
    return { hours: C.chainHours(state, c), rate: ok.length + bad.length ? ok.length / (ok.length + bad.length) : 0, avg: ok.length ? ok.reduce((n, e) => n + (e.elapsedMs || 0), 0) / ok.length / C.MINUTE : 0, weekly: ok.filter(e => e.at >= since).length / WEEKS, streak: c.streak };
  }
  function reservationMetrics(r) {
    const kept = state.events.filter(e => e.reservationChainId === r.id && ['focus_success', 'focus_failed'].includes(e.type)), fails = state.events.filter(e => e.type === 'reservation_failed' && e.chainId === r.id), since = recentSince();
    const waits = kept.filter(e => e.reservedAt && e.startedAt).map(e => (e.startedAt - e.reservedAt) / C.MINUTE), wait = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : null;
    return { kept, fails, wait, speed: wait == null ? 0 : Math.max(0, 1 - wait / Math.max(1, r.reservationMinutes)), rate: r.aux.total + fails.length ? r.aux.total / (r.aux.total + fails.length) : 0, streak: r.aux.streak, total: r.aux.total, weekly: (kept.filter(e => e.at >= since).length + fails.filter(e => e.at >= since).length) / WEEKS };
  }
  function nodeGrid(items) { return '<div class="node-grid">' + items.map(i => '<button type="button" class="node-cell ' + (i.ok ? 'lv' + i.shade : 'fail') + '" data-modal="record-detail" data-id="' + esc(i.id) + '" title="' + esc(i.label) + '" aria-label="' + esc(i.label) + '">' + (i.ok ? '' : icon('close')) + '</button>').join('') + '</div>'; }
  const shadeOf = ms => { const m = (ms || 0) / C.MINUTE; return m >= 90 ? 4 : m >= 60 ? 3 : m >= 30 ? 2 : 1; };
  function recordLine(e, sub) { const ok = e.type === 'focus_success'; return '<button type="button" class="record-line" data-modal="record-detail" data-id="' + esc(e.id) + '"><span class="rl-mark ' + (ok ? 'ok' : 'bad') + '">' + (ok && e.sequence ? '#' + e.sequence : icon(ok ? 'check' : 'close')) + '</span><span class="rl-text"><strong>' + esc(e.task || e.chainName || '') + '</strong><small>' + sub + '</small></span><span class="rl-meta"><b>' + (e.type === 'reservation_failed' ? T('失约') : duration(e.elapsedMs || 0)) + '</b><small>' + recordTime(e, true) + '</small></span></button>'; }
  function ruleColumns(cols) { return '<div class="rule-cols">' + cols.map(([title, list]) => '<div class="rule-col"><h4>' + title + '</h4>' + (list.length ? list.map(r => '<span class="rule-chip">' + esc(r.behavior) + (r.usageCount ? T`<small>${r.usageCount} 次</small>` : '') + '</span>').join('') : T('<span class="rule-empty">还没有</span>')) + '</div>').join('') + '</div>'; }
  function chainDetail(c, role = '') {
    if (!c) throw new Error(T('链条不存在'));
    if (role === 'reservation' || C.isReservation(c)) return reservationDetail(c);
    const level = C.chainLevel(state, c), m = focusMetrics(c), all = C.sortedChains(state, true).map(focusMetrics);
    const records = state.events.filter(e => e.chainId === c.id && ['focus_success', 'focus_failed'].includes(e.type)).slice(0, 60);
    const grid = records.length ? T`${nodeGrid(records.slice().reverse().map(e => ({ id: e.id, ok: e.type === 'focus_success', shade: shadeOf(e.elapsedMs), label: (e.type === 'focus_success' ? '#' + (e.sequence || '') + ' ' : T('中断 ')) + (e.task || '') + ' · ' + duration(e.elapsedMs || 0) + ' · ' + dateTime(e.at) })))}<div class="grid-legend"><span>时长 短</span><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><i class="lv4"></i><span>长</span><i class="fail"></i><span>${T.as('中断', 'Interrupted')}</span></div>` : T('<p class="small-muted">完成第一次专注后，这里会长出第一个节点。</p>');
    const lines = records.slice(0, 6).map(e => recordLine(e, e.type === 'focus_success' ? (e.reservationChainId ? T('经预约开始') : T('直接开始')) : T`中断${e.reason ? ' · ' + esc(e.reason) : ''}`)).join('');
    const rules = C.effectiveRules(state, c);
    showDialog(c.name,
      T`<div class="detail-hero ${c.color}"><span class="tile-icon">${icon(chainGlyph(c))}</span><div class="detail-count"><strong>${c.streak}</strong><span>个连续节点</span></div><div class="detail-level">${levelPill(level, levelAttrs(c, false, 'modal'))}<span class="detail-sub">累计 ${levelValue(m.hours, 'h')} · 最佳 #${c.best} · 第${c.cycle}轮</span>${levelBar(level)}</div></div><div class="detail-ladder" hidden>${levelLadder(level)}</div><div class="radar-box">${relRadar(m, all, [['hours', T('累计时长'), v => levelValue(v, 'h')], ['rate', T('成功率'), v => Math.round(v * 100) + '%', true], ['avg', T('平均时长'), v => T`${Math.round(v)} 分`], ['weekly', T('使用频率'), v => T`每周 ${Math.round(v * 10) / 10} 次`], ['streak', T('链长'), v => '#' + v]])}<p class="radar-note">相对你所有专注链的水平</p></div><section class="detail-section"><h3>整条链</h3>${grid}<div class="record-lines">${lines}</div></section><section class="detail-section"><div class="section-line"><h3>判例 <small>下必为例</small></h3><button type="button" class="link-button" data-modal="rules" data-id="${c.id}">管理</button></div>${ruleColumns([[T('允许暂停'), rules.filter(r => r.actionType === 'pause')], [T('照常计时'), rules.filter(r => r.actionType === 'allow')], [T('提前完成'), rules.filter(r => r.actionType === 'early')]])}</section><div class="detail-contract"><span>专注标志 <strong>${esc(C.launchTrigger(state, c))}</strong></span><span>目标 <strong>${targetLabel(c)}</strong></span><span>分类 <strong>${esc(T.data(C.categoryName(state, c.kind)))}</strong></span><span>类型 <strong>${C.TIERS[c.tier]}</strong></span></div><div class="dialog-actions"><button type="button" class="button" data-modal="edit-chain" data-id="${c.id}">${icon('edit')}编辑</button><button type="button" class="button primary" data-modal="select-chain" data-id="${c.id}" ${state.session || state.groupRun || c.archived ? 'disabled' : ''}>${icon('play')}使用这条链</button></div>`, null, true);
    dialog.dataset.view = 'chain'; dialog.dataset.chainId = c.id;
  }
  function reservationDetail(r) {
    const level = C.chainLevel(state, r, true), m = reservationMetrics(r), all = C.reservationChains(state, true).map(reservationMetrics);
    const items = m.kept.map(e => ({ id: e.id, at: e.at, ok: true, shade: e.reservedAt && e.startedAt ? Math.max(1, 4 - Math.floor(3 * (e.startedAt - e.reservedAt) / (r.reservationMinutes * C.MINUTE))) : 2, label: T`按时开始 · ${e.task || ''} · ${dateTime(e.at)}` })).concat(m.fails.map(e => ({ id: e.id, at: e.at, ok: false, label: T`失约 · ${e.task || ''} · ${dateTime(e.at)}` }))).sort((a, b) => a.at - b.at).slice(-60);
    const lines = m.kept.concat(m.fails).sort((a, b) => b.at - a.at).slice(0, 6).map(e => recordLine(e, e.type === 'reservation_failed' ? T`失约${e.reason ? ' · ' + esc(e.reason) : ''}` : T`按时开始 · ${esc(e.chainName || '')}`)).join('');
    const legacy = !C.isReservation(r);
    showDialog(C.reservationName(r),
      T`<div class="detail-hero tone-res"><span class="tile-icon">${icon('clock')}</span><div class="detail-count"><strong>${r.aux.streak}</strong><span>次连续成功</span></div><div class="detail-level">${levelPill(level, levelAttrs(r, true, 'modal'))}<span class="detail-sub">历史最长 ${r.aux.best} 次 · 累计成功 ${r.aux.total} 次</span>${levelBar(level)}</div></div><div class="detail-ladder" hidden>${levelLadder(level)}</div><div class="radar-box">${relRadar(m, all, [['speed', T('启动速度'), () => m.wait == null ? '—' : T`${Math.round(m.wait)} 分内`, true], ['rate', T('按时率'), v => Math.round(v * 100) + '%', true], ['streak', T('连续成功'), v => T`${v} 次`], ['weekly', T('使用频率'), v => T`每周 ${Math.round(v * 10) / 10} 次`], ['total', T('累计成功'), v => T`${v} 次`]])}<p class="radar-note">相对你所有预约链的水平</p></div><section class="detail-section"><h3>整条链</h3>${items.length ? T`${nodeGrid(items).replace('class="node-grid"', 'class="node-grid res"')}<div class="grid-legend res"><span>开始 慢</span><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><i class="lv4"></i><span>快</span><i class="fail"></i><span>失约</span></div>` : '<p class="small-muted">' + (legacy ? T('旧版本的预约记录没有单独保存，从下一次预约开始在这里显示。') : T('还没有预约记录。发起一次预约并按时开始专注，这条链就有了第 1 次。')) + '</p>'}<div class="record-lines">${lines}</div></section><section class="detail-section"><div class="section-line"><h3>判例 <small>下必为例</small></h3><button type="button" class="link-button" data-modal="rules" data-id="${r.id}">管理</button></div>${ruleColumns([[T('允许逾期开始'), C.currentRules(r, 'reservation')]])}</section><div class="detail-contract"><span>预约信号 <strong>${esc(r.auxiliarySignal)}</strong></span><span>倒计时 <strong>${r.reservationMinutes} 分钟</strong></span>${legacy ? T`<span>来自专注链 <strong>${esc(r.name)}</strong></span>` : ''}</div><div class="dialog-actions">${legacy ? '' : T`<button type="button" class="button" data-modal="edit-chain" data-id="${r.id}">${icon('edit')}编辑</button>`}<button type="button" class="button primary res" data-modal="use-booking" data-id="${r.id}" data-go="1" ${state.session || r.archived ? 'disabled' : ''}>${icon('clock')}用它预约下一次</button></div>`, null, true);
    dialog.dataset.view = 'chain'; dialog.dataset.chainId = r.id;
  }
  function reservationMenu(r) {
    const legacy = !C.isReservation(r);
    showDialog(C.reservationName(r), T`<div class="menu-list"><button class="button" data-modal="reservation-detail" data-id="${r.id}">查看这条预约链</button>${legacy ? T`<p class="small-muted">这条预约链来自旧版本的「${esc(r.name)}」，随这条专注链一起编辑和归档。</p>` : (!r.archived ? T`<button class="button" data-modal="toggle-pin" data-id="${r.id}">${r.pinned ? T('取消置顶') : T.as('置顶', 'Pin')}</button><button class="button" data-modal="edit-chain" data-id="${r.id}">编辑预约链</button><button class="button" data-modal="rules" data-id="${r.id}">查看判例</button><button class="button" data-modal="archive-chain" data-id="${r.id}">归档（可恢复）</button>` : T`<button class="button" data-modal="restore-chain" data-id="${r.id}">恢复预约链</button><button class="button danger" data-modal="purge-chain" data-id="${r.id}">永久删除这条链及记录</button>`)}</div>`);
  }
  function colorsField(selected) { return T`<fieldset class="color-picker"><legend>颜色</legend>${C.COLORS.map(color => '<label class="color-choice ' + color + '"><input type="radio" name="color" value="' + color + '" ' + (selected === color ? 'checked' : '') + '><span class="color-swatch">' + icon('check') + '</span><span>' + colorNames[color] + '</span></label>').join('')}</fieldset>`; }
  function reservationChainForm(r = null) {
    const item = Object.assign({ name: '', auxiliarySignal: SIGNALS[0][0], reservationMinutes: 15, color: 'blue' }, r || {});
    const custom = !SIGNALS.some(([x]) => x === item.auxiliarySignal), presetMinutes = [5, 10, 15, 20, 30];
    const signals = T`<fieldset class="sign-grid"><legend>预约信号</legend>${SIGNALS.map(([x, hint]) => '<label class="sign-choice"><input type="radio" name="signalPreset" value="' + esc(x) + '" ' + (!custom && item.auxiliarySignal === x ? 'checked' : '') + '><span><strong>' + esc(x) + '</strong><small>' + esc(hint) + '</small></span></label>').join('')}<label class="sign-choice"><input type="radio" name="signalPreset" value="" ${custom ? 'checked' : ''}><span><strong>＋ 自定义</strong><small>写下你自己的信号</small></span></label></fieldset>`;
    const minutes = T`<fieldset class="minute-chips"><legend>倒计时<small>信号发出后，要在这段时间内开始专注</small></legend><div>${presetMinutes.map(n => T`<label><input type="radio" name="minutePreset" value="${n}" ${item.reservationMinutes === n ? 'checked' : ''}><span>${n} 分钟</span></label>`).join('')}<label><input type="radio" name="minutePreset" value="custom" ${presetMinutes.includes(item.reservationMinutes) ? '' : 'checked'}><span>自定义</span></label></div></fieldset>`;
    form(r ? T('编辑预约链') : T('新建预约链'), signals + field(T('自定义信号'), 'customSignal', custom ? item.auxiliarySignal : '', T('maxlength="120" placeholder="例如：按下桌上的计时器"')) + field(T('名称'), 'name', item.name, T('maxlength="40" placeholder="留空则用信号做名称"')) + minutes + field(T('自定义分钟'), 'customMinutes', item.reservationMinutes, 'type="number" min="1" max="1440"') + colorsField(item.color) + '<p class="rule-sentence" data-rule-sentence></p>' + (r ? newCycleField() : ''), r ? T('保存') : T('建立这条预约链'), async data => {
      const signal = (data.signalPreset || data.customSignal || '').trim(); if (!signal) throw new Error(T('请选择或写下预约信号'));
      const minutesValue = data.minutePreset === 'custom' ? Number(data.customMinutes) : Number(data.minutePreset);
      await saveContract({ type: r ? 'edit_chain' : 'create_chain', role: 'reservation', chainId: r ? r.id : undefined, name: (data.name || '').trim() || signal.slice(0, 40), auxiliarySignal: signal, reservationMinutes: minutesValue, color: data.color || item.color, confirmNewCycle: data.confirmNewCycle === 'on' });
      closeDialog(); if (!r) { chainRole = 'reservation'; const made = state.chains.filter(x => C.isReservation(x)).sort((a, b) => b.createdAt - a.createdAt)[0]; if (made) { draft.reservationChainId = made.id; await save({ type: 'settings', lastReservationChainId: made.id }); } } render(); toast(r ? T('预约链已保存') : T('预约链已建立'));
    }, 'dialog');
    const editor = dialog.querySelector('#modal-form'); if (editor) { editor.dataset.reservationEditor = '1'; refreshReservationForm(editor); }
  }
  function refreshReservationForm(f) {
    if (!f || !f.dataset.reservationEditor) return;
    const custom = !f.elements.signalPreset.value, cm = f.elements.minutePreset.value === 'custom';
    f.elements.customSignal.closest('.field').hidden = !custom; f.elements.customMinutes.closest('.field').hidden = !cm;
    const signal = f.elements.signalPreset.value || f.elements.customSignal.value.trim() || T('你的信号'), minutes = cm ? f.elements.customMinutes.value || '?' : f.elements.minutePreset.value;
    f.querySelector('[data-rule-sentence]').textContent = T`【${signal}】之后，在 ${minutes} 分钟内开始专注。到点后还有 2 分钟缓冲；只有你承认失约，连续成功才会清零。`;
  }
  function bookingPicker() {
    captureDraft(); const c = resolveDraft(); if (!c) return;
    const current = resolveBooking(c), list = bookingFor(c);
    const items = list.map(r => T`<button type="button" class="home-picker-entry" data-modal="use-booking" data-id="${r.id}"${current && current.id === r.id ? ' aria-current="true"' : ''}><span class="chain-symbol tone-res">${icon('clock')}</span><span class="home-picker-entry-text"><strong>${esc(r.auxiliarySignal)}</strong><small>${esc(C.reservationName(r))} · ${r.reservationMinutes} 分钟 · #${r.aux.streak}</small></span>${icon(current && current.id === r.id ? 'check' : 'right')}</button>`).join('');
    showDialog(T('选择预约信号'), T`<div class="home-picker-options"><section>${items || T('<p class="small-muted">还没有预约链。建一条，用一个固定的小动作把“开始”约定下来。</p>')}</section></div><div class="dialog-actions"><button type="button" class="button primary" data-modal="create-reservation">${icon('plus')}新建预约链</button></div>`, null, false, 'dialog');
  }
  function treeRow(n, depth) {
    const child = C.children(state, n.id), folded = collapsed.has(n.id), selected = n.id === selectedNodeId;
    const details = n.nodeType === 'unit' ? T`${T.data(C.categoryName(state, n.kind))} · ${n.goalMinutes}分` : n.parentId == null ? T('任务群') : T('子组');
    return '<li role="treeitem" aria-selected="' + selected + '" ' + (n.nodeType === 'group' ? 'aria-expanded="' + (!folded) + '"' : '') + '><div class="tree-row ' + (selected ? 'selected' : '') + '" style="--depth:' + depth + '">' + (n.nodeType === 'group' ? smallIcon(folded ? 'right' : 'down', 'toggle-node', (folded ? T('展开') : T('折叠')) + n.name, 'data-id="' + n.id + '"') : '<span class="tree-spacer"></span>') + '<button class="tree-select" data-action="select-node" data-id="' + n.id + '" title="' + esc(n.name) + '">' + icon(n.nodeType === 'group' ? 'folder' : 'unit') + '<span>' + esc(n.name) + '</span></button><span class="tree-meta">' + details + (n.repeat > 1 ? ' ×' + n.repeat : '') + '</span>' + smallIcon('more', 'node-menu', T`管理${n.name}`, 'data-id="' + n.id + '"') + '</div>' + (n.nodeType === 'group' && !folded && child.length ? '<ul role="group">' + child.map(c => treeRow(c, depth + 1)).join('') + '</ul>' : '') + '</li>';
  }
  function treeManagementPage() {
    const roots = C.children(state, null), n = selectedNode();
    const archived = state.nodes.filter(n => n.archived && n.archivedBy === n.id);
    const tree = showArchivedNodes ? archived.map(n => '<div class="archived-row"><span>' + esc(C.nodePath(state, n.id).join(' / ')) + '</span>' + button(T('恢复'), 'restore-node', 'data-id="' + n.id + '"', 'small') + '</div>').join('') : T`<ul role="tree" aria-label="任务群层级">${roots.map(n => treeRow(n, 0)).join('')}</ul>`;
    return T`<section class="tree-page"><div class="toolbar">${button(T('卡片视图'), 'groups-cards', '', 'small', 'group')}<label class="check-label"><input type="checkbox" id="archived-nodes" ${showArchivedNodes ? 'checked' : ''}>已归档</label><span class="toolbar-space"></span>${button(T('新建任务群'), 'create-root', '', 'primary', 'plus')}</div><div class="tree-scroll">${(showArchivedNodes ? archived.length : roots.length) ? tree : empty(showArchivedNodes ? T('没有已归档节点') : T('新建任务群后，可以添加子组和单元'))}</div><div class="tree-actions">${!showArchivedNodes && n ? '<span class="selected-name">' + esc(n.name) + '</span>' + (n.nodeType === 'group' ? button(T('子组'), 'add-subgroup', 'data-id="' + n.id + '"', 'small', 'plus') + button(T('单元'), 'add-unit', 'data-id="' + n.id + '"', 'small', 'plus') + button(T('执行'), 'begin-group', 'data-id="' + n.id + '" ' + (state.session || state.groupRun ? 'disabled' : ''), 'primary small', 'play') : button(T('编辑单元'), 'edit-node', 'data-id="' + n.id + '"', 'small')) : T('<span class="small-muted">选择节点进行管理</span>')}</div></section>`;
  }
  function safeQueue(id) { try { const n=state.nodes.find(n=>n.id===id);return { queue: C.flatten(state, id, {includeArchived:!!n?.archived}), error: '' }; } catch (e) { return { queue: [], error: e.message }; } }
  function previewSteps(queue,limit=3) { return '<div class="flow-preview">' + queue.slice(0, limit).map((q, i) => '<div><span>' + (i + 1) + '</span><strong>' + esc(q.task) + '</strong></div>' + (i < Math.min(limit-1, queue.length - 1) ? icon('arrow') : '')).join('') + (queue.length > limit ? T`<span class="small-muted">＋${queue.length - limit}</span>` : '') + '</div>'; }
  function groupsPage() {
    if (groupView === 'tree') return treeManagementPage();
    const roots = showArchivedNodes ? state.nodes.filter(n => n.archived && n.archivedBy === n.id && n.nodeType === 'group') : C.children(state, null), grid=state.settings.groupCardView==='grid';
    const toggle='<button type="button" class="icon-button view-toggle" data-action="group-card-view" aria-label="'+(grid?T('切换为任务群列表预览'):T('切换为任务群双列预览'))+'" title="'+(grid?T('列表预览'):T('双列预览'))+'" aria-pressed="'+grid+'">'+icon(grid?'list':'grid')+'</button>';
    return T`<section class="cards-page groups-page"><div class="toolbar">${button(T('层级管理'),'groups-tree','','','group')}<div class="toolbar-actions">${button(T('新建任务群'),'create-root','','primary','plus')}${toggle}</div></div><div class="secondary-toolbar"><span class="small-muted">${grid?T('双列预览'):T('列表预览')}</span><label class="check-label"><input type="checkbox" id="archived-nodes" ${showArchivedNodes?'checked':''}>已归档</label></div><div class="group-cards group-collection group-view-${grid?'grid':'list'}">${roots.length?roots.map(n=>{
      const {queue}=safeQueue(n.id),total=queue.reduce((sum,q)=>sum+(q.durationless?q.minimumMinutes:q.goalMinutes),0),current=state.groupRun&&state.groupRun.rootId===n.id,attrs='data-id="'+n.id+'"';
      const label=(n.archived?T('已归档 · '):current?T`第${state.groupRun.index+1}步 · `:'')+(n.oneTime?T('一次性'):T('可重复'));
      return T`<article class="group-card"><div class="chain-card-top"><span class="chain-symbol">${icon('group')}</span><button class="card-title" data-action="group-detail" ${attrs}><h2>${esc(n.name)}</h2></button><div class="card-badges"><span class="badge">${label}</span></div></div><div class="group-totals"><span>群组主链 <b>#${n.streak}</b> · 第${n.cycle}轮</span><span>辅助链 <b>#${n.aux.streak}</b></span><span>步骤 <b>${queue.length}</b>${n.repeat>1?T` · 整组重复${n.repeat}次`:''}</span><span>时长基准 <b>${total}</b>分钟</span></div>${queue.length?previewSteps(queue,grid?2:3):T('<div class="group-empty">添加任务后显示执行顺序</div>')}<div class="card-actions">${button(grid?T('查看'):T('查看流程'),'group-detail',attrs,'','group')}${n.archived?button(T('恢复'),'restore-node',attrs,'','archive'):button(current?T('继续'):T('执行'),current?'continue-group':'begin-group',attrs+' '+(!current&&(state.session||state.groupRun||!queue.length)?'disabled':''),'primary','play')}${smallIcon('more','node-menu',T`管理${n.name}`,attrs)}</div></article>`;
    }).join(''):empty(showArchivedNodes?T('没有已归档任务群'):T('把学习安排串成清楚的步骤'),button(T('新建任务群'),'create-root','','primary','plus'))}</div></section>`;
  }
  function sequenceList(queue, index = -1) {
    return '<ol class="execution-list">' + queue.map((q, i) => '<li class="' + (index < 0 ? '' : i < index ? 'done' : i === index ? 'current' : '') + '"><span class="step-number">' + (index >= 0 && i < index ? icon('check') : i + 1) + '</span><div><strong>' + esc(q.task) + '</strong><span>' + esc(T.data(C.categoryName(state, q.kind))) + ' · ' + targetLabel(q) + (index === i ? T(' · 当前步骤') : '') + '</span><small>' + esc(q.path.slice(0, -1).join(' / ')) + '</small></div></li>').join('') + '</ol>';
  }
  function groupDetail(id) {
    const n = state.nodes.find(x => x.id === id); if (!n || n.nodeType !== 'group') return;
    const { queue, error } = safeQueue(id), positions = new Map(); queue.forEach((q, i) => { const list = positions.get(q.nodeId) || []; list.push(i + 1); positions.set(q.nodeId, list); });
    const locked=!!(state.groupRun||state.groupReservation||n.archived), disabled=locked?' disabled':'';
    const grip=node=>T`<button type="button" class="icon-button flow-grip" data-flow-grip="${node.id}" aria-label="长按拖动${esc(node.name)}，或用上下方向键排序" title="长按拖动排序"${disabled}>${icon('grip')}</button>`;
    const control=(label,action,node,glyph)=>'<button type="button" class="button small" data-modal="'+action+'" data-id="'+node.id+'"'+disabled+'>'+icon(glyph)+label+'</button>';
    const menu=node=>T`<button type="button" class="icon-button flow-menu" data-modal="flow-node-menu" data-id="${node.id}" aria-label="管理${esc(node.name)}">${icon('more')}</button>`;
    function draw(node) {
      if (node.nodeType === 'group') return '<section class="flow-group flow-item" data-flow-item="'+node.id+'"><div class="flow-group-label">'+(node.id!==id?grip(node):icon('group'))+'<button type="button" class="flow-group-title" data-flow-title data-modal="edit-node" data-id="'+node.id+'"'+disabled+'><strong>'+esc(node.name)+'</strong></button>'+(node.repeat>1?'<span class="badge">×'+node.repeat+'</span>':'')+menu(node)+'</div><div class="flow-children" data-flow-parent="'+node.id+'">'+C.children(state,node.id,!!n.archived).filter(c=>!c.archived||c.archivedBy===n.archivedBy).map(draw).join('')+'<div class="flow-add-row">'+control(T('任务'),'unit',node,'plus')+control(T('子组'),'subgroup',node,'group')+'</div></div></section>';
      const c = chain(node.chainId), sequence = positions.get(node.id) || [];
      return '<article class="flow-unit flow-item '+(c?c.color:'jade')+'" data-flow-item="'+node.id+'">'+grip(node)+'<span class="flow-order">'+sequence.slice(0,3).join('·')+(sequence.length>3?'…':'')+'</span><button type="button" class="flow-unit-main" data-modal="edit-node" data-id="'+node.id+'"'+disabled+'><strong data-flow-title>'+esc(node.name)+'</strong><small>'+esc(T.data(C.categoryName(state, node.kind)))+' · '+targetLabel(Object.assign({},c,{goalMinutes:node.goalMinutes}))+'</small></button>'+(node.repeat>1?'<span class="badge">×'+node.repeat+'</span>':'')+menu(node)+'</article>';
    }
    showDialog(T`${n.name} · 任务流程`,T`<p class="small-muted flow-hint">${n.archived?T('已归档，可查看完整流程，恢复后再调整或执行。'):locked?T('执行或预约期间暂不能调整流程。'):T('每个组内都能直接添加。长按六点柄拖动排序，点名称编辑。')}</p><div class="flow-diagram flow-editor">${draw(n)}</div><details class="sequence-details option-fold"><summary>完整执行顺序 · ${queue.length}步</summary><div class="option-fold-body">${queue.length?sequenceList(queue):'<p class="small-muted">'+esc(error)+'</p>'}</div></details><div class="dialog-actions graph-actions"><button class="button primary" data-modal="begin-group" data-id="${n.id}" ${n.archived||state.session||state.groupRun||state.groupReservation||!queue.length?'disabled':''}>${icon('play')}按顺序执行</button></div>`,null,true,'dialog');
    dialog.dataset.view='group';dialog.dataset.groupId=id;
  }

  const eventNames = { rule_edited: T('修改判例'), rule_used: T('引用判例'), reservation_instant: T('触发立即信号'), group_reserved: T('预约任务群'), group_reservation_success: T('任务群预约成功'), group_reservation_failed: T('任务群失约'), group_failed: T('任务群失败'), group_exception: T('任务群时间例外'), focus_success: T.as('完成', 'Finished'), focus_failed: T('失败'), reservation_success: T('预约成功'), reservation_failed: T('预约失约'), rule_added: T('新增判例'), reserved: T('预约'), chain_created: T('新建链'), contract_changed: T('开启新轮'), chain_archived: T('归档链'), chain_restored: T('恢复链'), promoted: T('继任精锐'), paused: T.as('暂停', 'Paused'), group_complete: T('完成任务群'), group_stopped: T('结束排程') };
  // ---- Records: calendar archive (2.9.7) and the original text list ----
  const RECORD_VIEW_KEY = 'corange.lianxu.record-view.v1';
  let recordView = (() => { try { return localStorage.getItem(RECORD_VIEW_KEY) === 'list' ? 'list' : 'calendar'; } catch (_) { return 'calendar'; } })();
  let calendarMode = 'month', calendarCursor = { y: new Date().getFullYear(), m: new Date().getMonth() }, calendarDay = '', calendarSlide = '';
  const WEEKDAYS = [T('日'), T('一'), T('二'), T('三'), T('四'), T('五'), T('六')];
  const dayKey = at => { const d = new Date(at); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const keyDate = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
  // Sessions that crossed midnight show both ends, filed under the start day.
  function recordTime(e, withDate = false) {
    const start = C.recordDayAt(e, state.events), show = withDate ? dateTime : timeOf;
    if (dayKey(start) === dayKey(e.at)) return show(e.at);
    const next = new Date(start); next.setDate(next.getDate() + 1);
    return show(start) + '–' + (dayKey(next.getTime()) === dayKey(e.at) ? T`次日 ${timeOf(e.at)}` : dateTime(e.at));
  }
  function recordDays(list) {
    // One entry per local calendar day: records, settled time and markers.
    const days = new Map();
    list.forEach(e => {
      const key = dayKey(C.recordDayAt(e, state.events));
      let d = days.get(key);
      if (!d) { d = { key, events: [], ms: 0, success: 0, failed: 0, misses: 0, favorites: 0, notes: 0 }; days.set(key, d); }
      d.events.push(e); d.ms += C.creditedMs(e);
      if (e.type === 'focus_success') d.success++;
      if (e.type.endsWith('_failed')) d.failed++;
      if (e.type === 'reservation_failed' || e.type === 'group_reservation_failed') d.misses++;
      if (e.favorite) d.favorites++;
      if (e.annotation) d.notes++;
    });
    days.forEach(d => { d.items = C.recordBuckets(d.events).length; });
    return days;
  }
  function dayLevel(d) {
    if (!d) return 0;
    if (recordTab === 'favorites') return 4;
    const hours = d.ms / 3600000;
    return hours >= 5 ? 5 : hours >= 3 ? 4 : hours >= 2 ? 3 : hours >= 1 ? 2 : 1;
  }
  // Policy changes sit beside the task records: a yellow mark on the day, and
  // the list of what changed when the day is opened.
  let policyDays = new Map();
  function collectPolicyDays() {
    policyDays = new Map();
    if (recordTab === 'favorites') return;
    P.policyChanges(state).forEach(c => { const key = dayKey(c.at); if (!policyDays.has(key)) policyDays.set(key, []); policyDays.get(key).push(c); });
  }
  function policyRows(key) {
    const changes = policyDays.get(key); if (!changes) return '';
    return T`<div class="archive-policies"><strong><i></i>国策变更 <small>${changes.length} 处</small></strong><ul>${changes.map(c => '<li><b class="pc-' + c.type + '">' + c.name + '</b><span>' + esc(c.title) + '</span><time>' + timeOf(c.at) + '</time></li>').join('')}</ul></div>`;
  }
  function longestRun(keys) {
    const sorted = [...keys].sort(); let best = 0, run = 0, last = null;
    sorted.forEach(key => { const t = keyDate(key).getTime(); run = last != null && Math.round((t - last) / 86400000) === 1 ? run + 1 : 1; best = Math.max(best, run); last = t; });
    return best;
  }
  function periodChips(days, label, prefix) {
    const list = [...days.values()], items = list.reduce((n, d) => n + d.items, 0);
    const changed = [...policyDays].filter(([key]) => key.startsWith(prefix)).reduce((n, [, l]) => n + l.length, 0);
    if (!list.length && !changed) return '<p class="cal-summary"><strong>' + label + '</strong> · ' + (recordTab === 'favorites' ? T('还没有收藏') : T('还没有记录')) + '</p>';
    const chips = recordTab === 'favorites'
      ? [[T('收藏'), T`${list.length} 天`], [T('共'), T`${items} 项`], [T('带笔记'), T`${list.reduce((n, d) => n + d.notes, 0)} 条`]]
      : [[T('专注'), T`${list.filter(d => d.success).length} 天`], [T.as('完成', 'Completed'), T`${list.reduce((n, d) => n + d.success, 0)} 次`], [T('投入'), duration(list.reduce((n, d) => n + d.ms, 0))], [T('最长连续'), T`${longestRun(list.filter(d => d.success).map(d => d.key))} 天`], [T('国策变更'), T`${changed} 处`], [T('预约失约'), T`${list.reduce((n, d) => n + d.misses, 0)} 次`]];
    return '<p class="cal-summary"><strong>' + label + '</strong></p><div class="cal-chips">' + chips.map(([k, v]) => '<span><small>' + k + '</small>' + esc(v) + '</span>').join('') + '</div>';
  }
  function monthCells(y, m) {
    const first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay()), cells = [];
    const weeks = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
    for (let i = 0; i < weeks * 7; i++) { const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); cells.push({ key: dayKey(d.getTime()), date: d.getDate(), inMonth: d.getMonth() === m }); }
    return cells;
  }
  function calendarMonth(days) {
    const { y, m } = calendarCursor, today = dayKey(Date.now());
    const cells = monthCells(y, m).map(c => {
      const d = days.get(c.key), level = dayLevel(d), changes = (policyDays.get(c.key) || []).length, marks = (recordTab === 'tasks' && d && d.favorites ? '<i class="cal-star">' + icon('star') + '</i>' : '') + (d && d.notes ? '<i class="cal-note"></i>' : '') + (recordTab === 'tasks' && d && d.misses ? '<i class="cal-miss"></i>' : '');
      const label = T`${(c.inMonth ? '' : T('其他月份 ')) + Number(c.key.slice(5, 7))}月${c.date}日${d ? T`，${d.items}项${d.ms ? T`，投入${duration(d.ms)}` : ''}${d.misses ? T`，预约失约${d.misses}次` : ''}` : T('，无任务记录')}${changes ? T`，国策变更${changes}处` : ''}`;
      return '<button type="button" class="cal-day lvl-' + level + (c.inMonth ? '' : ' is-outside') + (c.key === today ? ' is-today' : '') + (c.key === calendarDay ? ' is-selected' : '') + '" data-action="cal-day" data-day="' + c.key + '" aria-label="' + label + '" aria-pressed="' + (c.key === calendarDay) + '"><span>' + c.date + '</span>' + (d && recordTab === 'favorites' && d.items > 1 ? '<b>' + d.items + '</b>' : '') + (changes ? '<i class="cal-policy"></i>' : '') + (marks ? '<em>' + marks + '</em>' : '') + '</button>';
    }).join('');
    const monthDays = new Map([...days].filter(([key]) => key.startsWith(y + '-' + String(m + 1).padStart(2, '0'))));
    const legend = recordTab === 'favorites' ? T('<span class="cal-legend"><i class="lvl-4"></i>有收藏<small>角标为当天收藏数</small></span>') : T`<div class="cal-legend cal-key" title="按当天成功任务的实际投入"><span class="cal-scale">${[['lvl-1', '&lt;1'], ['lvl-2', '1'], ['lvl-3', '2'], ['lvl-4', '3'], ['lvl-5', '5h+']].map(([k, v]) => '<span><i class="' + k + '"></i>' + v + '</span>').join('')}</span><span class="cal-marks"><span class="cal-legend-policy"><i></i>改了国策</span><span class="cal-legend-miss"><i></i>失约</span></span></div>`;
    return T`<div class="cal-weekdays" aria-hidden="true">${WEEKDAYS.map(w => '<span>' + w + '</span>').join('')}</div><div class="cal-grid ${calendarSlide}" role="group" aria-label="${y}年${m + 1}月">${cells}</div>${legend}${periodChips(monthDays, T`${y}年${m + 1}月`, y + '-' + String(m + 1).padStart(2, '0'))}`;
  }
  function calendarYear(days) {
    const y = calendarCursor.y, now = new Date();
    const months = Array.from({ length: 12 }, (_, m) => {
      const prefix = y + '-' + String(m + 1).padStart(2, '0'), inMonth = [...days.values()].filter(d => d.key.startsWith(prefix));
      const dots = monthCells(y, m).map(c => '<i class="lvl-' + (c.inMonth ? dayLevel(days.get(c.key)) : 0) + (c.inMonth ? '' : ' is-outside') + '"></i>').join('');
      const current = y === now.getFullYear() && m === now.getMonth();
      return T`<button type="button" class="cal-mini${current ? ' is-current' : ''}" data-action="cal-month" data-month="${m}" aria-label="${m + 1}月，${inMonth.length}天有${recordTab === 'favorites' ? T('收藏') : T('记录')}"><strong>${m + 1}月</strong><span class="cal-mini-grid">${dots}</span><small>${inMonth.length ? T`${inMonth.length} 天` : '—'}</small></button>`;
    }).join('');
    const yearDays = new Map([...days].filter(([key]) => key.startsWith(y + '-')));
    return '<div class="cal-year ' + calendarSlide + '">' + months + '</div>' + periodChips(yearDays, T`${y}年`, y + '-');
  }
  function recordDayPanel(days, bucketHTML) {
    const fav = recordTab === 'favorites';
    if (calendarDay) {
      const d = days.get(calendarDay), date = keyDate(calendarDay);
      const meta = d ? T`${d.items} 项${d.ms ? T` · 投入 ${duration(d.ms)}` : ''}${d.failed ? T` · 失败/失约 ${d.failed}` : ''}` : fav ? T('这一天没有收藏') : T('这一天没有记录');
      return T`<div class="archive-day-head"><div><strong>${date.getMonth() + 1}月${date.getDate()}日 周${WEEKDAYS[date.getDay()]}</strong><small>${meta}</small></div>${smallIcon('close', 'cal-clear', T('回到整月档案'))}</div>${policyRows(calendarDay)}${d ? '<div class="archive-rows">' + C.recordBuckets(d.events).map(bucketHTML).join('') + '</div>' : policyDays.has(calendarDay) ? '' : '<div class="archive-empty">' + icon(fav ? 'star' : 'calendar') + '<p>' + (fav ? T('在记录详情里点“收藏”，它就会出现在对应日期。') : T('这一天没有完成、失败或开启新轮的记录。')) + '</p></div>'}`;
    }
    const { y, m } = calendarCursor, prefix = y + '-' + String(m + 1).padStart(2, '0');
    const taskDays = [...days.values()].filter(d => d.key.startsWith(prefix));
    const list = taskDays.concat([...policyDays.keys()].filter(key => key.startsWith(prefix) && !days.has(key)).map(key => ({ key, events: [], items: 0, ms: 0 }))).sort((a, b) => b.key.localeCompare(a.key));
    const head = T`<div class="archive-day-head"><div><strong>${m + 1}月${fav ? T('收藏档案') : T('记录')}</strong><small>${list.length ? T`${taskDays.length} 天 · ${list.reduce((n, d) => n + d.items, 0)} 项 · 点日期只看当天` : T`这个月还没有${fav ? T('收藏') : T('记录')}`}</small></div></div>`;
    if (!list.length) return head + '<div class="archive-empty">' + icon(fav ? 'star' : 'calendar') + '<p>' + (fav ? T('重要的任务和笔记收藏后，会按日期归档在这里。') : T('换个月份看看，或者切到列表查看全部记录。')) + '</p></div>';
    return head + list.map(d => { const date = keyDate(d.key); return T`<section class="archive-date"><button type="button" class="archive-date-head" data-action="cal-day" data-day="${d.key}"><span class="archive-date-num">${date.getDate()}</span><span><strong>周${WEEKDAYS[date.getDay()]}</strong><small>${d.items ? T`${d.items} 项${d.ms ? ' · ' + duration(d.ms) : ''}` : T('没有任务记录')}</small></span>${icon('right')}</button><div class="archive-rows">${policyRows(d.key)}${C.recordBuckets(d.events).map(bucketHTML).join('')}</div></section>`; }).join('');
  }
  function recordCalendar(list, bucketHTML) {
    const days = recordDays(list), { y, m } = calendarCursor, year = calendarMode === 'year';
    const title = year ? T`${y}年` : T`${y}年${m + 1}月`;
    const head = T`<div class="cal-head">${smallIcon('left', 'cal-prev', year ? T('上一年') : T('上个月'))}<button type="button" class="cal-title" data-action="cal-mode" data-mode="${year ? 'month' : 'year'}" aria-label="${year ? T('回到月视图') : T('切换到年视图')}">${title}${icon('down')}</button>${smallIcon('right', 'cal-next', year ? T('下一年') : T('下个月'))}<span class="cal-head-space"></span><nav class="cal-mode" aria-label="日历范围">${[['year', T('年')], ['month', T('月')]].map(([k, v]) => '<button type="button" data-action="cal-mode" data-mode="' + k + '" aria-pressed="' + (calendarMode === k) + '">' + v + '</button>').join('')}</nav><button type="button" class="link-button cal-today" data-action="cal-today">今天</button></div>`;
    return '<div class="record-archive"><div class="archive-layout"><div class="archive-calendar' + (year ? ' is-year' : '') + '">' + head + (year ? calendarYear(days) : calendarMonth(days)) + '</div><div class="archive-day">' + (year ? recordYearPanel(days) : recordDayPanel(days, bucketHTML)) + '</div></div></div>';
  }
  function shiftCalendar(step) {
    if (calendarMode === 'year') calendarCursor = { y: calendarCursor.y + step, m: calendarCursor.m };
    else { const d = new Date(calendarCursor.y, calendarCursor.m + step, 1); calendarCursor = { y: d.getFullYear(), m: d.getMonth() }; }
    if (calendarDay && !calendarDay.startsWith(calendarCursor.y + '-' + String(calendarCursor.m + 1).padStart(2, '0'))) calendarDay = '';
    calendarSlide = step > 0 ? 'slide-next' : 'slide-prev'; render();
  }
  // Swipe the calendar sideways to turn months (years in the year view).
  let calendarSwipe = null, calendarSwiped = 0;
  app.addEventListener('pointerdown', e => { calendarSwipe = route === 'records' && e.isPrimary && e.target.closest('.cal-grid,.cal-year,.cal-weekdays') ? { x: e.clientX, y: e.clientY } : null; });
  app.addEventListener('pointerup', e => {
    const start = calendarSwipe; calendarSwipe = null;
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) { calendarSwiped = Date.now(); shiftCalendar(dx < 0 ? 1 : -1); }
  });
  app.addEventListener('pointercancel', () => { calendarSwipe = null; });
  app.addEventListener('click', e => { if (Date.now() - calendarSwiped < 400 && e.target.closest('.cal-day,.cal-mini')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  function recordYearPanel(days) {
    const y = calendarCursor.y, fav = recordTab === 'favorites';
    const months = Array.from({ length: 12 }, (_, m) => { const prefix = y + '-' + String(m + 1).padStart(2, '0'), list = [...days.values()].filter(d => d.key.startsWith(prefix)); return { m, list, items: list.reduce((n, d) => n + d.items, 0), ms: list.reduce((n, d) => n + d.ms, 0) }; });
    const max = Math.max(1, ...months.map(x => fav ? x.items : x.ms));
    return T`<div class="archive-day-head"><div><strong>${y}年 · 每月${fav ? T('收藏') : T('投入')}</strong><small>点月份进入月历</small></div></div><div class="archive-months">${months.map(x => T`<button type="button" class="archive-month" data-action="cal-month" data-month="${x.m}"><span>${x.m + 1}月</span><span class="archive-bar"><i style="width:${Math.round((fav ? x.items : x.ms) / max * 100)}%"></i></span><small>${fav ? T`${x.items} 项` : x.ms ? duration(x.ms) : x.list.length ? T`${x.list.length} 天` : '—'}</small></button>`).join('')}</div>`;
  }
  function recordsPage() {
    const tabs=T`<nav class="record-tabs" aria-label="记录分类">${[['tasks',T('任务记录')],['favorites',T('收藏')]].map(([id,label])=>'<button type="button" data-action="record-tab" data-tab="'+id+'" aria-pressed="'+(recordTab===id)+'">'+label+'</button>').join('')}</nav>`;
    const viewSwitch=T`<nav class="record-view-switch" aria-label="记录显示方式">${[['calendar',T('日历'),'calendar'],['list',T('列表'),'list']].map(([id,label,glyph])=>'<button type="button" data-action="record-view" data-view="'+id+'" aria-pressed="'+(recordView===id)+'">'+icon(glyph)+'<span>'+label+'</span></button>').join('')}</nav>`;
    // The calendar always shows everything; search and filters belong to the list.
    const filter={...(recordView==='calendar'?{}:recordFilter),journal:recordTab!=='favorites',favorite:recordTab==='favorites'}, list=C.queryEvents(state,filter),buckets=C.recordBuckets(list),size=pageSize('record');recordPage=Math.min(recordPage,Math.max(0,Math.ceil(buckets.length/size)-1));
    const recordedMs = list.reduce((sum,e)=>sum+C.creditedMs(e),0);
    const row=(e,inGroup=false)=>{
      const complete=e.type==='group_complete',glyph=e.type.endsWith('_failed')?'close':e.type==='focus_success'?'check':complete?'trophy':e.type==='contract_changed'?'restart':'records';
      const path=inGroup&&(e.groupPath||[]).slice(1,-1).join(' / ');
      return '<button type="button" class="record-row'+(inGroup?' record-child':'')+(complete?' record-run-complete':'')+'" data-action="record-detail" data-id="'+e.id+'"><span class="record-state '+(e.type.endsWith('_failed')?'failure':'')+'">'+icon(glyph)+'</span><span class="row-main"><strong>'+esc(complete?(e.task||T('本批任务群已完成')):e.task||e.chainName||e.groupName||eventNames[e.type])+'</strong><span>'+esc(e.chainName||e.groupName||'')+(e.tier?' · '+C.TIERS[e.tier]:'')+(e.kind?' · '+esc(T.data(e.kindName||C.categoryName(state,e.kind))):'')+(path?' · '+esc(path):'')+'</span>'+(e.annotation?'<small class="record-note-preview">'+icon('edit')+esc(e.annotation)+'</small>':'')+'</span><span class="record-side">'+(e.favorite?'<span class="record-favorite-label">'+icon('star')+(complete?T('整组已收藏'):T('已收藏'))+'</span>':'')+'<strong>'+(e.type==='focus_failed'?T('失败 · 不计时'):e.type==='focus_success'?duration(e.elapsedMs):esc(eventNames[e.type]))+'</strong><time>'+recordTime(e,recordView!=='calendar')+'</time></span></button>';
    };
    const bucket=b=>{
      if(!b.group)return row(b.records[0]);
      const good=b.records.filter(e=>e.type==='focus_success').length,bad=b.records.filter(e=>e.type.endsWith('_failed')).length,ms=b.records.reduce((v,e)=>v+C.creditedMs(e),0),complete=b.records.find(e=>e.type==='group_complete'),saved=complete&&complete.favorite;
      return T`<details class="record-run" data-run="${esc(b.id)}" ${recordExpanded.has(b.id)?'open':''}><summary><span class="record-run-title">${icon('group')}<span><strong>${esc(b.name)}</strong><small>任务群${complete?T(' · 已完成'):''}${saved?T(' · 整组已收藏'):''}</small></span></span><span class="record-run-meta">完成 ${good} · 失败 ${bad} · ${duration(ms)}<time>${recordTime(b.records.reduce((x,e)=>e.at>x.at?e:x),recordView!=='calendar')}</time></span><span class="record-run-arrow">${icon('down')}</span></summary><div class="record-run-children" role="group" aria-label="${esc(b.name)}的子任务记录">${b.records.map(e=>row(e,true)).join('')}</div></details>`;
    };
    const activeFilters=[recordFilter.tier!=='all'?C.TIERS[recordFilter.tier]:'',recordFilter.chainId!=='all'?(chain(recordFilter.chainId)||{}).name:'',recordFilter.kind!=='all'?T.data(C.categoryName(state, recordFilter.kind)):'',recordFilter.type!=='all'?T('已选记录范围'):''].filter(Boolean);
    const search=T`<div class="record-search"><label class="visually-hidden" for="record-search">搜索任务和笔记</label><input type="search" id="record-search" maxlength="200" placeholder="搜索任务、备注和笔记" value="${esc(recordFilter.search||'')}"></div>`;
    const filters=T`<details class="record-filter-panel" ${recordFiltersOpen?'open':''}><summary>${icon('settings')}<strong>筛选</strong><span>${esc(activeFilters.join(' · ')||T('全部记录'))}</span>${icon('down')}</summary><div class="record-filters"><div><label for="record-tier">链条类型</label><select id="record-tier">${options([['all',T('全部类型')],...Object.entries(C.TIERS)],recordFilter.tier)}</select></div><div><label for="record-chain">具体链条</label><select id="record-chain">${options([['all',T('全部链条')],...state.chains.map(c=>[c.id,c.name])],recordFilter.chainId)}</select></div><div><label for="record-kind">任务分类</label><select id="record-kind">${options([['all',T('全部分类')],...kindOptions('',false,true)],recordFilter.kind)}</select></div><div><label for="record-type">记录范围</label><select id="record-type">${options([['all',T('完成／失败／新轮')],['focus',T('任务完成与失败')],['group',T('任务群')],['success',T('成功')],['failed',T('失败 / 失约')],['cycle',T('开启新轮')]],recordFilter.type)}</select></div></div></details>`;
    const hs=C.homeStats(state),tt=C.timeDisplay(hs.totalMs);
    const top=T`<div class="page-head"><h1>记录</h1><span class="head-meta">累计 <b>${tt.value}</b> ${tt.unit} · 最长链 <b>#${hs.longest}</b></span></div><div class="record-head">${tabs}${viewSwitch}</div>`;
    const filtering=activeFilters.length>0||!!(recordFilter.search||'').trim(),toolsOpen=recordToolsOpen||filtering;
    if(recordView==='calendar'){collectPolicyDays();const html='<section class="list-page records-page is-calendar">'+top+recordCalendar(list,bucket)+'</section>';calendarSlide='';return html;}
    return '<section class="list-page records-page">'+top+(toolsOpen?search+filters:'')+'<div class="record-summary">'+button(T('统计'),'task-statistics',T('aria-label="专注与判例统计"'),'small','records')+'<span>'+(recordTab==='favorites'?T`${buckets.length}项收藏`:T`${list.length}条记录`)+(recordedMs?T` · 累计投入 ${duration(recordedMs)}`:'')+'</span>'+button(filtering?T('清除筛选'):toolsOpen?T('收起'):T('查找'),'record-tools','aria-expanded="'+toolsOpen+'"','small record-tools-toggle',toolsOpen?'close':'settings')+'</div><div class="list-content records-list">'+(list.length?buckets.slice(recordPage*size,(recordPage+1)*size).map(bucket).join(''):empty(recordTab==='favorites'?T('在记录详情里点“收藏”，重要任务和笔记会集中显示在这里'):T('没有匹配记录')))+'</div>'+pagination(recordPage,buckets.length,size,'records')+'</section>';
  }

  function categoryRows() {
    return '<div class="category-list">' + C.categories(state).map(c => T`<div class="category-row"><span>${esc(T.data(c.name))}${c.archived ? T('<small>已停用</small>') : ''}</span><button class="icon-button" data-action="edit-category" data-id="${c.id}" aria-label="改名${esc(T.data(c.name))}">${icon('edit')}</button><button class="button small" data-action="archive-category" data-id="${c.id}">${c.archived ? T('恢复') : T('停用')}</button></div>`).join('') + '</div>';
  }
  const expandedSettings = new Set();
  app.addEventListener('toggle', event => {
    const key = event.target.dataset?.settingsSection;
    if (!key || !event.target.isConnected) return;
    if (event.target.open) expandedSettings.add(key);
    else expandedSettings.delete(key);
  }, true);
  function settingsFold(key, label, content) {
    return '<details class="settings-fold option-fold" data-settings-section="'+key+'" '+(expandedSettings.has(key)?'open':'')+'><summary>'+label+'</summary><div class="settings-fold-content option-fold-body">'+content+'</div></details>';
  }
  const interactionChoices = {
    policyTwoFingerPan: [T('国策双指拖动'), T('开启后用两指拖动画布，仍可捏合缩放。')],
    allowReservationCancel: [T('允许取消预约'), T('预约及缓冲期间显示取消按钮。')]
  };
  function interactionSettings() {
    return Object.entries(interactionChoices).map(([key, [name, hint]]) =>
      '<label class="interaction-setting"><span><strong>' + name + '</strong><small id="' + key + '-hint">' + hint +
      '</small></span><input type="checkbox" id="' + key + '" aria-label="' + name + '" aria-describedby="' + key + '-hint" ' +
      (state.settings[key] ? 'checked' : '') + '></label>'
    ).join('');
  }
  function settingsPage() {
    const backup = T`<section class="settings-section settings-compact"><h2>本地备份</h2><div class="settings-buttons">${button(T('导出备份'),'export','','','download')}${button(T('导入备份'),'import','','','upload')}${hasPrevious ? button(T('撤销导入'),'undo-import','','small') : ''}${storageProblem ? button(T('导出原始数据'),'export-raw','','small') : ''}</div></section>`;
    const appearance = T`<section class="settings-section settings-compact"><h2>外观</h2><div class="settings-appearance"><div><label for="language-select">${T.lang === 'en' ? 'Language / 语言' : '语言 / Language'}</label><select id="language-select">${options([['auto',T('跟随系统')],['zh','中文'],['en','English']],T.choice())}</select></div><div><label for="theme-select">明暗</label><select id="theme-select">${options([['light',T('浅色')],['dark',T('深色')],['system',T('跟随系统')]],state.settings.theme)}</select></div><div><label for="palette-select">主题配色</label><select id="palette-select">${options(Object.entries(C.PALETTES),state.settings.palette||'green')}</select></div></div><label class="interaction-setting"><span><strong>中二模式</strong><small id="level-style-hint">开启显示修仙境界（练气、筑基…），关闭显示段位（初段、二段…）；规则完全相同</small></span><input type="checkbox" id="level-style" aria-label="中二模式" aria-describedby="level-style-hint" ${state.settings.levelStyle === 'realm' ? 'checked' : ''}></label></section>`;
    const interaction = settingsFold('interaction',T('操作偏好'),interactionSettings());
    const categories = settingsFold('categories',T.as('任务分类', 'Task categories'), '<div class="settings-buttons">' + button(T('添加分类'),'create-category','','small','plus') + '</div>' + categoryRows());
    const history = settingsFold('history',T('记录整理'),button(T('清空任务历史'),'clear-task-history','','small danger'));
    return T`<section class="settings-page settings-simple"><div class="page-head"><h1>设置</h1></div>${syncUI ? syncUI.section() : ''}${backup}${appearance}<div class="settings-section settings-compact settings-management">${interaction}${categories}${history}</div><p class="settings-version">链序 <span id="app-version">2.15.0</span></p></section>`;
  }
  function render() {
    renderedDay = new Date().toDateString(); setTheme(); document.body.dataset.sessionActive = String(!!state.session);
    const names = { focus: T('今日'), chains: T('链条'), groups: T('链条'), policies: T.as('国策', 'Policies'), records: T('记录'), settings: T('设置') }, pages = { focus: focusPage, chains: chainsPage, groups: () => '<div class="groups-wrap">' + chainsHead() + groupsPage() + '</div>', policies: () => policyUI.page(), records: recordsPage, settings: settingsPage };
    const entering = lastRoute !== route; if (lastRoute === 'policies' && route !== 'policies') policyUI.leave(); lastRoute = route;
    // Pages that scroll inside themselves keep their position across re-renders
    // (for example after changing a setting), but start at the top on entry.
    const keptScroll = entering ? [] : ['.settings-page', '.record-archive'].map(selector => { const el = app.querySelector(selector); return el && el.scrollTop ? [selector, el.scrollTop] : null; }).filter(Boolean);
    const prompts = state.policyPrompts.filter(p => !p.resolvedAt);
    app.innerHTML = T`<div class="shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">${icon('link')}</span><strong>链序</strong></div><nav aria-label="主导航">${[['focus', 'focus'], ['chains', 'link'], ['policies', 'group'], ['records', 'records'], ['settings', 'settings']].map(([key, glyph]) => '<a href="#' + key + '" class="nav-item" ' + (route === key || key === 'chains' && route === 'groups' ? 'aria-current="page"' : '') + '>' + icon(glyph) + '<span>' + (key === 'focus' ? T('今日') : names[key]) + '</span></a>').join('')}</nav><div class="sidebar-foot">${smallIcon('sun', 'theme-toggle', T('切换明暗主题'))}<span class="sidebar-local">本地保存 · 离线可用</span></div></aside><div class="workspace"><main id="main" class="${entering ? 'route-enter' : ''}" data-route="${route}">${storageProblem ? '<div class="error-banner" role="alert">' + esc(storageProblem) + '</div>' : ''}${pages[route]()}</main></div></div>`;
    keptScroll.forEach(([selector, top]) => { const el = app.querySelector(selector); if (el) el.scrollTop = top; });
    if (route === 'policies') policyUI.mount();
    fitHome();
    updateEligibility(); scheduleEligibility();if(syncUI)syncUI.repaint();
  }
  function updateEligibility() {
    if (route === 'focus' && renderedDay !== new Date().toDateString()) { const strip = document.querySelector('.summary-strip'); if (strip) strip.outerHTML = summaryStrip(); renderedDay = new Date().toDateString(); }
    if (route !== 'focus') return;
    const reservation = activeReservation();
    if (reservation) {
      const timing = app.querySelector('[data-reservation-state]');
      if (timing && timing.dataset.reservationState !== reservationState(reservation)) render();
      else {
        const remaining = reservationRemaining(reservation);
        app.querySelectorAll('[data-reservation-countdown]').forEach(clock => { if (clock.textContent !== remaining) clock.textContent = remaining; });
        if (!C.reservationOverdue(reservation)) setDial(bookingFraction(reservation));
      }
      return;
    }
    const s = state.session;
    if (!s) return;
    const now = Date.now(), clock = app.querySelector('[data-focus-elapsed]');
    if (clock) {
      const display = focusElapsed(s, now);
      if (clock.textContent !== display) clock.textContent = display;
      setDial(focusFraction(s, now));
    }
    const eligible = C.canComplete(s, now);
    const button = document.getElementById('finish-button'), hint = document.getElementById('finish-rule');
    const disabled = !eligible;
    if (button && button.disabled !== disabled) button.disabled = disabled;
    const ready = T('已达到可成功结束的门槛');
    if (hint && s.phase === 'running' && eligible && hint.textContent !== ready) hint.textContent = ready;
  }
  function scheduleEligibility() {
    clearTimeout(eligibilityTimer);
    if (document.hidden || !['focus', 'policies', 'records'].includes(route)) return;
    const now = Date.now(), midnight = new Date(now); midnight.setHours(24, 0, 0, 25);
    let delay = midnight.getTime() - now;
    if (route === 'policies') state.policies.forEach(n => { const deadlines = [n.status === 'frozen' && n.freeze && n.freeze.until, n.timer && n.timer.due]; deadlines.forEach(at => { if (at && at >= now) delay = Math.min(delay, at - now + 25); }); });
    const session = state.session;
    const reservation = activeReservation();
    if (route === 'focus' && reservation && now <= reservation.deadline) {
      const remaining = reservation.deadline - now;
      delay = Math.min(delay, (remaining % 1000 || 1000) + 15);
    }
    const consider=at=>{if(at&&at>=now)delay=Math.min(delay,at-now+25);};
    if(state.groupReservation){consider(state.groupReservation.deadline);consider(C.reservationDeadline(state.groupReservation));}if(state.groupRun)consider(state.groupRun.deadline);
    if (session) {
      if(session.phase==='reserved'){consider(session.deadline);consider(C.reservationDeadline(session));}
      else if (session.phase === 'running' && route === 'focus') {
        const elapsed = C.elapsed(session, now);
        const remaining = C.requiredMs(session) - elapsed;
        if (remaining > 0) delay = Math.min(delay, remaining + 25);
        delay = Math.min(delay, 1000 - (elapsed % 1000) + 15);
      }
    }
    eligibilityTimer = setTimeout(() => { if (route === 'policies') { policyUI.refresh(true); scheduleEligibility(); } else if(route==='records')render();else if (!reservation && !state.session && state.groupRun?.deadline && Date.now() > state.groupRun.deadline) render(); else { updateEligibility(); scheduleEligibility(); } }, Math.max(1, Math.min(delay, 2147483647)));
  }
  function showDialog(title, content, handler = null, wide = false, initialFocus = 'field') { if(groupFlow)groupFlow.reset(); dialogBackStack.length = 0; dialog.dataset.view = ''; delete dialog.dataset.groupId; delete dialog.dataset.chainId; delete dialog.dataset.recordId; delete dialog.dataset.nodeId; dialog.classList.toggle('wide', wide); previousFocus = document.activeElement; dialogHandler = handler; dialog.innerHTML = T`<div class="dialog-header"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="icon-button" data-modal="close" aria-label="关闭弹窗" autofocus>${icon('close')}</button></div><div class="dialog-body">${content}</div>`; if (!dialog.open) dialog.showModal(); dialog.scrollTop = 0; const first = initialFocus === 'field' ? dialog.querySelector('input:not([type=checkbox]),textarea,select') : null; (first || dialog.querySelector('.dialog-header button')).focus({ preventScroll: true }); }
  function childDialog(open) {
    if(!dialog.open || !['group','node','record','rules','rule-actions'].includes(dialog.dataset.view)){open();return;}
    const stack=dialogBackStack.slice(), parent={html:dialog.innerHTML,className:dialog.className,view:dialog.dataset.view,scrollTop:dialog.scrollTop,handler:dialogHandler,previousFocus,groupId:dialog.dataset.groupId,nodeId:dialog.dataset.nodeId,recordId:dialog.dataset.recordId};
    open(); dialogBackStack.push(...stack,parent);
    dialog.querySelector('.dialog-header').insertAdjacentHTML('afterbegin',T`<button type="button" class="icon-button dialog-back" data-modal="back" aria-label="返回上一页">${icon('arrow')}</button>`);
  }
  function backDialog() {
    const parent = dialogBackStack.pop(); if (!parent) return false;
    if(groupFlow)groupFlow.reset();
    if(parent.groupId || parent.recordId || parent.nodeId || parent.chainId){
      const stack=dialogBackStack.slice();dialog.dataset.view='';
      if(parent.groupId)groupDetail(parent.groupId);else if(parent.recordId)recordDetail(state.events.find(e=>e.id===parent.recordId));else if(parent.chainId)chainDetail(chain(parent.chainId));else {const n=state.nodes.find(n=>n.id===parent.nodeId);if(n)nodeMenu(n);}
      dialogBackStack.push(...stack);if(stack.length)dialog.querySelector('.dialog-header').insertAdjacentHTML('afterbegin',T`<button type="button" class="icon-button dialog-back" data-modal="back" aria-label="返回上一页">${icon('arrow')}</button>`);
      dialog.scrollTop=parent.scrollTop;const anchor=parent.eventId&&Array.from(dialog.querySelectorAll('.history-node')).find(el=>el.dataset.id===parent.eventId);if(anchor){anchor.classList.add('returned-node');anchor.focus({preventScroll:true});}return true;
    }
    dialog.innerHTML = parent.html; dialog.className = parent.className; dialog.dataset.view = parent.view; dialogHandler = parent.handler; previousFocus = parent.previousFocus;
    dialog.querySelectorAll('.returned-node').forEach(n => n.classList.remove('returned-node'));
    const node = Array.from(dialog.querySelectorAll('.history-node')).find(n => n.dataset.id === parent.eventId);
    if (node) { node.classList.add('returned-node'); node.focus({ preventScroll: true }); }
    dialog.scrollTop = parent.scrollTop; return true;
  }
  function closeDialog() { if (backDialog()) return; if(groupFlow)groupFlow.reset(); dialog.close(); dialogHandler = null; if (previousFocus && document.contains(previousFocus)) previousFocus.focus(); }
  function closeAllDialogs(){dialogBackStack.length=0;closeDialog();}
  function recordFromChain(e) {
    if (dialog.dataset.view !== 'chain') { recordDetail(e); return; }
    const parent = { html: dialog.innerHTML, className: dialog.className, view: dialog.dataset.view, scrollTop: dialog.scrollTop, handler: dialogHandler, previousFocus, eventId: e.id, chainId:dialog.dataset.chainId };
    recordDetail(e); dialogBackStack.push(parent);
    dialog.querySelector('.dialog-header').insertAdjacentHTML('afterbegin', T`<button type="button" class="icon-button dialog-back" data-modal="back" aria-label="返回链条">${icon('arrow')}</button>`);
  }
  dialog.addEventListener('cancel', e => { if(groupFlow)groupFlow.reset();if (dialogBackStack.length) { e.preventDefault(); backDialog(); } });
  window.LianxuBack = () => { if (window.LianxuChoicePicker.close()) return true; const picker = document.querySelector('#policy-icon-dialog[open]'); if (picker) { picker.close(); return true; } if (dialog.open) { closeDialog(); return true; } return route === 'policies' && policyUI.back(); };
  function form(title, fields, label, handler, initialFocus = 'field') { childDialog(()=>showDialog(title, T`<form id="modal-form"><div id="form-error" class="form-error" role="alert"></div>${fields}<div class="dialog-actions"><button type="button" class="button" data-modal="close">取消</button><button type="submit" class="button primary">${label}</button></div></form>`, handler, false, initialFocus)); }
  function field(label, name, value = '', attributes = '', hint = '') { return '<div class="field"><label for="form-' + name + '">' + label + '</label><input name="' + name + '" id="form-' + name + '" value="' + esc(value) + '" ' + attributes + '>' + (hint ? '<p class="small-muted">' + hint + '</p>' : '') + '</div>'; }
  function select(label, name, items, value) { return '<div class="field"><label for="form-' + name + '">' + label + '</label><select name="' + name + '" id="form-' + name + '">' + options(items, value) + '</select></div>'; }
  function goalField(value) { return T`<div class="field"><label for="form-goalPreset">目标时长</label><select id="form-goalPreset" name="goalPreset">${goalOptions(value, true)}</select></div><div class="field custom-goal" ${C.GOALS.includes(Number(value)) ? 'hidden' : ''}><label for="form-goalCustom">自定义分钟</label><input id="form-goalCustom" name="goalCustom" type="number" min="1" max="1440" value="${value}"></div>`; }
  function goalValue(data) { return Number(data.goalPreset === 'custom' ? data.goalCustom : data.goalPreset); }
  const colorNames = { jade: T('苔绿'), blue: T('雾蓝'), amber: T('琥珀'), plum: T('梅紫') };
  function kindField(label, value) { return T`${select(label, 'kind', kindOptions(value, true), value)}<div class="field new-category-field" hidden><label for="form-newKindName">新分类名称</label><input name="newKindName" id="form-newKindName" maxlength="20" placeholder="例如：英语、专业课、编程"></div>`; }
  function replacedEliteName(id) {
    return state.chains.find(chain => chain.id !== id && chain.tier === 'elite')?.name || '';
  }
  function editorFold(label, fields) {
    return '<details class="editor-fold option-fold"><summary>' + esc(label) + '</summary><div class="editor-options option-fold-body">' + fields + '</div></details>';
  }
  function newCycleField() {
    return T('<label class="check-label confirm-cycle" hidden><input type="checkbox" name="confirmNewCycle">确认重开受影响的链</label>');
  }
  async function saveContract(action) {
    try { await save(action); }
    catch (error) {
      if (!action.confirmNewCycle && /新轮.*请确认|new .*round.*Please confirm/i.test(error.message)) {
        const confirmation = dialog.querySelector('.confirm-cycle');
        if (confirmation) {
          confirmation.hidden = false;
          confirmation.querySelector('input').focus();
        }
      }
      throw error;
    }
  }
  function chainForm(c) {
    if (c && C.isReservation(c)) return reservationChainForm(c);
    const item = Object.assign({
      name:'', tier:'ordinary', kind:C.categories(state).find(x => !x.archived).id,
      goalMinutes:30, reservationMinutes:15, trigger:T('写下本次目标，戴上耳机'), defaultTask:'', color:'jade',
      description:'', durationless:false, minimumMinutes:0, requireEarlyRule:false,
      auxiliarySignal:T('点击预约按钮'), auxiliaryCondition:'', auxiliaryFollowMain:true,
      baseChainId:null
    }, c || {});
    const available = activeChains();
    const bases = available.filter(candidate => !c || !C.chainLineage(state, candidate).includes(c));
    const storedBase = chain(item.baseChainId);
    if (storedBase && !bases.includes(storedBase)) bases.push(storedBase);
    const baseOptions = [['', T('自己设置')], ...bases.map(candidate => [candidate.id, candidate.name + (candidate.archived ? T('（已归档）') : '')])];
    const colors = T`<fieldset class="color-picker"><legend>链条颜色</legend>${C.COLORS.map(color =>
      '<label class="color-choice ' + color + '"><input type="radio" name="color" value="' + color + '" ' +
      (item.color === color ? 'checked' : '') + '><span class="color-swatch">' + icon('check') + '</span><span>' +
      colorNames[color] + '</span></label>'
    ).join('')}</fieldset>`;
    const fixedGoal = C.GOALS.includes(item.goalMinutes) ? item.goalMinutes : 'custom';
    const timing = select(T('目标时长'), 'goalPreset', [...C.GOALS.map(n => [n,T`${n}分钟`]), ['custom',T('自定义分钟')], ['free',T('自由时长')]], item.durationless ? 'free' : fixedGoal);
    const booking = editorFold(T('预约设置'), '<div class="form-row">' +
      field(T('预约信号'), 'auxiliarySignal', item.auxiliarySignal, 'required maxlength="120"') +
      field(T('默认预约 / 分钟'), 'reservationMinutes', item.reservationMinutes, 'type="number" min="1" max="1440" required') + '</div>' +
      field(T('独立预约完成条件'), 'auxiliaryCondition', item.auxiliaryFollowMain ? '' : item.auxiliaryCondition,
        T('maxlength="300" placeholder="留空则沿用启动标志"')));
    const minimum = '<div class="chain-minimum">' +
      field(T('最低投入 / 分钟'),'minimumMinutes',item.minimumMinutes,'type="number" min="0" max="1440"') + '</div>';
    const more = editorFold(T('外观与其他规则'), T`${minimum + colors + field(T('链条描述'), 'description', item.description, 'maxlength="300"')}<label class="check-label"><input type="checkbox" name="requireEarlyRule" ${item.requireEarlyRule ? 'checked' : ''}>提前完成需要判例</label>`);
    const signs = T`<div class="sign-presets" aria-label="常用专注标志">${SIGNS.map(x => '<button type="button" class="chip-button" data-modal="fill-sign" data-value="' + esc(x) + '">' + esc(x) + '</button>').join('')}</div>`;
    const ownTrigger = '<div class="chain-own-trigger">' + field(T('专注标志'),'trigger',item.trigger,'required maxlength="120"', T('一旦做了这个动作，就必须用最好的状态完成一次专注')) + signs + '</div>';
    const legacyBooking = !!c && c.role !== 'focus';
    form(c ? T('编辑专注链') : T('新建专注链'),
      T`${field(T('链条名称'),'name',item.name,'required maxlength="40"')}<div class="form-row">${select(T('链条类型'),'tier',Object.entries(C.TIERS),item.tier)}${timing}</div><p id="chain-tier-hint" class="small-muted" hidden>原精锐链将转为普通链。</p><div class="custom-goal">${field(T('分钟'),'goalCustom',item.goalMinutes,'type="number" min="1" max="1440"')}</div><div class="form-row chain-task-fields"><div>${kindField(T('任务分类'),item.kind)}</div>${field(T('默认任务'),'defaultTask',item.defaultTask,'maxlength="160"')}</div>${select(T('沿用基础链'),'baseChainId',baseOptions,item.baseChainId || '')}${ownTrigger}<p class="chain-inherited-trigger small-muted" hidden></p>${legacyBooking ? booking : ''}${more}${c ? newCycleField() : ''}`,
      T('保存'), async data => {
        const trigger = data.trigger ?? item.trigger;
        const condition = legacyBooking ? (data.auxiliaryCondition || '').trim() : (item.auxiliaryFollowMain ? '' : item.auxiliaryCondition);
        if (!legacyBooking) { data.auxiliarySignal = item.auxiliarySignal; data.reservationMinutes = item.reservationMinutes; }
        const demotedName = data.tier === 'elite' ? replacedEliteName(c?.id) : '';
        await saveContract({
          ...data, type:c ? 'edit_chain' : 'create_chain', chainId:c?.id, trigger,
          goalMinutes:data.goalPreset === 'free' ? item.goalMinutes : goalValue(data),
          durationless:data.goalPreset === 'free', minimumMinutes:Number(data.minimumMinutes ?? item.minimumMinutes),
          requireEarlyRule:data.requireEarlyRule === 'on', auxiliaryFollowMain:!condition,
          auxiliaryCondition:condition || trigger, confirmNewCycle:data.confirmNewCycle === 'on'
        });
        closeDialog();
        render();
        toast(demotedName ? T`已设为精锐链，${demotedName}转为普通链` : T('链条已保存'));
      }, 'dialog');
    const editor = dialog.querySelector('#modal-form');
    editor.dataset.chainEditor = c?.id || 'new';
    refreshChainEditor(editor);
  }
  function refreshChainEditor(editor) {
    const fields = editor.elements;
    const choice = fields.goalPreset.value;
    const free = choice === 'free', custom = choice === 'custom';
    editor.querySelector('.custom-goal').hidden = !custom;
    editor.querySelector('.chain-minimum').hidden = !free;
    fields.goalCustom.disabled = !custom;
    fields.minimumMinutes.disabled = !free;
    const parent = chain(fields.baseChainId.value);
    const inherited = editor.querySelector('.chain-inherited-trigger');
    editor.querySelector('.chain-own-trigger').hidden = !!parent;
    fields.trigger.disabled = !!parent;
    inherited.hidden = !parent;
    inherited.textContent = parent ? T`沿用「${parent.name}」的主链判例。启动标志：${C.launchTrigger(state, parent)}` : '';
    editor.querySelector('#chain-tier-hint').hidden = fields.tier.value !== 'elite' ||
      chain(editor.dataset.chainEditor)?.tier === 'elite' || !replacedEliteName(editor.dataset.chainEditor);
  }
  function categoryForm(category = null, after = null) {
    form(category ? T('分类改名') : T('自定义任务分类'), field(T('分类名称'), 'name', category ? T.data(category.name) : '', T('required maxlength="20" placeholder="例如：英语、专业课、编程"')), T('保存分类'), async data => { await save({ type: category ? 'edit_category' : 'create_category', categoryId: category ? category.id : undefined, name: category && data.name.trim() === T.data(category.name) ? category.name : data.name }); const id = category ? category.id : state.categories[state.categories.length - 1].id; closeDialog(); if (after) after(id); render(); toast(T('分类已保存')); });
  }
  function reservationForm() {
    captureDraft(); const c = resolveDraft(); if (!c) throw new Error(T('请先建立链条'));
    const r = resolveBooking(c); if (!r) { reservationChainForm(); return; }
    form(T`预约 · ${C.reservationName(r)}`, T`<p class="small-muted">发出信号「${esc(r.auxiliarySignal)}」后，在预约时间内做到「${esc(C.launchTrigger(state, c))}」并开始专注；到点后另有2分钟缓冲。</p>${field(T('预约时间 / 分钟'), 'reservationMinutes', r.reservationMinutes, 'type="number" inputmode="numeric" min="1" max="1440" required')}${reservationPresets()}`, T('确认预约'), async data => { await start(true, Number(data.reservationMinutes)); closeDialog(); }, 'dialog');
  }
  const ruleLabels = {pause:T('允许暂停'), allow:T('不允许暂停'), early:T('允许提前完成'), reservation:T('预约例外')};
  function ruleConditionText(rule) {
    const text = (rule.condition || '').trim();
    return text === rule.behavior.trim() ? '' : text;
  }
  const ruleViewKey = rule => JSON.stringify([rule.scope, rule.behavior.trim(), ruleConditionText(rule), rule.actionType]);
  function distinctRules(rules) {
    const seen = new Set();
    return rules.filter(rule => {
      const key = ruleViewKey(rule);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function ruleConditionLine(rule) {
    const condition = ruleConditionText(rule);
    return condition ? '<p>' + esc(condition) + '</p>' : '';
  }
  function ruleAttributes(chainId, ruleId) {
    return 'data-id="' + esc(ruleId) + '" data-chain="' + esc(chainId) + '"';
  }
  function rulesDialog(c) {
    const lineage = C.chainLineage(state, c);
    const main = distinctRules(C.effectiveRules(state, c));
    const auxiliary = C.currentRules(c, 'reservation');
    const stopped = [...C.archivedRules(c), ...C.archivedRules(c, 'reservation')];
    const row = (rule, inactive = false) => {
      const owner = lineage.find(candidate => candidate.rules.includes(rule));
      const inherited = owner && owner !== c;
      const effect = ruleLabels[rule.actionType] || T('允许');
      const effectClass = inactive ? 'stopped' : (rule.actionType === 'allow' ? 'neutral' : 'active');
      const meta = [inactive ? (rule.scope === 'focus' ? T('主链') : T('辅助链')) : '',
        rule.usageCount ? T`使用 ${rule.usageCount} 次` : '', inherited ? T`来自「${owner.name}」` : ''].filter(Boolean);
      return '<article class="compact-rule"><div><strong>' + esc(rule.behavior) + '</strong>' + ruleConditionLine(rule) +
        '<div class="rule-meta"><span class="rule-effect ' + effectClass + '">' + esc(effect) + '</span>' +
        (meta.length ? '<small>' + esc(meta.join(' · ')) + '</small>' : '') + '</div></div>' +
        (inherited ? '' : T`<button type="button" class="icon-button" data-modal="rule-menu" ${ruleAttributes(c.id,rule.id)} aria-label="管理判例：${esc(rule.behavior)}" title="判例操作">${icon('more')}</button>`) + '</article>';
    };
    const section = (label, symbol, rules) => rules.length
      ? T`<section class="compact-rule-section"><h3>${icon(symbol)}<span>${label}</span><small>${rules.length} 条</small></h3>${rules.map(rule => row(rule)).join('')}</section>` : '';
    const context = T`<header class="rulebook-context"><span class="rulebook-mark">${icon('link')}</span><strong>${esc(c.name)}</strong><button type="button" class="button small primary" data-modal="add-rule" data-id="${esc(c.id)}">${icon('plus')}新增判例</button></header>`;
    const active = section(T('主链'),'link',main) + section(T('辅助链'),'clock',auxiliary);
    showDialog(T('判例'), '<div class="rule-list compact-rules rulebook">' + context +
      (active || T('<p class="small-muted rulebook-empty">暂无有效判例</p>')) +
      (stopped.length ? editorFold(T`已停用（${stopped.length}）`,stopped.map(rule => row(rule,true)).join('')) : '') +
      '</div>', null, false, 'dialog');
    dialog.dataset.view = 'rules';
  }
  function ruleMenu(c, rule) {
    const attributes = ruleAttributes(c.id, rule.id);
    childDialog(() => showDialog(rule.behavior, T`<div class="menu-list">${rule.archived ? T`<button type="button" class="button" data-modal="rule-restore" ${attributes}>恢复启用</button>` :
        T`<button type="button" class="button" data-modal="rule-edit" ${attributes}>编辑</button><button type="button" class="button" data-modal="rule-archive" ${attributes}>停用</button>`}<button type="button" class="button danger" data-modal="rule-delete" ${attributes}>删除</button></div>`, null, false, 'dialog'));
    dialog.dataset.view = 'rule-actions';
  }
  function deleteRuleForm(c, rule) {
    form(T('删除判例'), T`<p>「${esc(rule.behavior)}」将从此链移除。</p>`, T('确认删除'), async () => {
      await save({type:'delete_rule',chainId:c.id,ruleId:rule.id});
      rulesDialog(chain(c.id));
      toast(T('已删除判例'));
    }, 'dialog');
    const submit = dialog.querySelector('button[type="submit"]');
    submit.classList.remove('primary');
    submit.classList.add('danger');
  }
  function ruleConditionOptional(form, scope, pause) {
    if (!form) return;
    const refresh = () => {
      const selectedScope = form.elements.scope?.value || scope;
      const action = form.elements.actionType;
      if (action && form.elements.scope) {
        action.disabled = selectedScope === 'reservation';
        action.closest('.field').hidden = action.disabled;
      }
      const canPause = action ? action.value === 'pause' : form.elements.pause?.checked ?? pause;
      const condition = form.elements.condition;
      if (!condition) return;
      condition.required = selectedScope !== 'reservation' && !canPause;
      const label = form.querySelector('[for="form-condition"]');
      if (label) label.textContent = condition.required ? T('适用条件') : T('适用条件（选填）');
    };
    form.addEventListener('change', refresh);
    refresh();
  }
  function rulePreview(chain, scope, canReuse = false) {
    const current = distinctRules(C.effectiveRules(state, chain, scope));
    const activeKeys = new Set(current.map(ruleViewKey));
    const history = C.archivedRules(chain, scope).filter(rule => !activeKeys.has(ruleViewKey(rule)))
      .sort((a,b) => b.cycle - a.cycle || b.createdAt - a.createdAt);
    const card = (rule, historical) => {
      const action = ruleLabels[rule.actionType];
      return '<article class="judgment-rule"><div><strong>' + esc(rule.behavior) + '</strong>' +
        '<small>' + (historical ? T`第${rule.cycle}轮 · ` : '') + (rule.archived ? T('已停用 · ') : '') + esc(action || T('允许')) + '</small></div>' +
        ruleConditionLine(rule) +
        (canReuse && !historical ? T`<button type="button" class="button small" data-modal="reuse-reservation-rule" data-id="${esc(rule.id)}">使用此判例</button>` : '') + '</article>';
    };
    return T`<section class="judgment-preview" aria-label="判例预览"><h3>判例预览</h3>${current.length ? T`<div class="judgment-rule-list" tabindex="0" aria-label="有效判例">${current.map(rule => card(rule, false)).join('')}</div>` : T('<p class="small-muted">暂无有效判例</p>')}${history.length ? T`<details class="judgment-history option-fold"><summary>以前的判例 <span>${history.length}</span></summary><div class="option-fold-body"><div class="judgment-rule-list" tabindex="0" aria-label="以前的判例">${history.map(rule => card(rule,true)).join('')}</div></div></details>` : ''}</section>`;
  }
  function ruleForm(c, mode = 'rule') {
    const reservation = mode === 'reservation';
    form(reservation ? T('允许同类逾期，并现在开始') : T('新增允许判例'), T`${(mode === 'rule' ? select(T('适用范围'), 'scope', [['focus', T('主链')], ['reservation', T('辅助链')]], 'focus') + select(T('作用'), 'actionType', [['pause', T('允许暂停')], ['allow', T('不允许暂停')], ['early', T('允许提前完成（仍需达到时间门槛）')]], 'pause') : '') + field(T('允许的行为'), 'behavior', '', 'required maxlength="120"')}<div class="field"><label for="form-condition">适用条件</label><textarea name="condition" id="form-condition" required maxlength="300" rows="3"></textarea></div>${mode === 'interruption' ? T('<label class="check-label"><input type="checkbox" name="pause" checked>允许暂停并立即暂停</label>') : ''}${reservation ? T('<p class="small-muted">确认后立即启动。</p>') : ''}`, reservation ? T('允许并开始') : T('保存判例'), async data => { await save({ type: reservation ? 'judge_reservation' : mode === 'interruption' ? 'allow_interruption' : 'add_rule', chainId: c.id, ...data, allow: true, pause: mode === 'interruption' ? data.pause === 'on' : data.actionType === 'pause', scope: reservation ? 'reservation' : data.scope || 'focus' }); if (mode === 'rule') rulesDialog(chain(c.id)); else { closeAllDialogs(); render(); } });ruleConditionOptional(document.querySelector('#modal-form'),reservation?'reservation':'focus',!reservation);
  }
  function failForm(reservation) { form(reservation ? T('判定预约失约') : T('判定任务失败'), T`${reservation ? '<p class="aux-loss">' + auxLossText(bookingChain().aux, chain(state.session.chainId).streak) + '</p>' : T('<p class="small-muted">只重开本条主链，预约和其他链保留；失败尝试保留详情，但不计入专注时长。</p>')}<div class="field"><label for="form-reason">${reservation ? T('失约原因') : T('原因')}（选填）</label><textarea name="reason" id="form-reason" maxlength="300" rows="3" placeholder="可以留空，也可以记下下次想调整的地方"></textarea></div>`, T`确认${reservation ? T('失约') : T('失败')}`, async data => { const ended = state.session, ms = reservation ? 0 : C.elapsed(ended); await save({ type: reservation ? 'judge_reservation' : 'fail_focus', allow: false, reason: data.reason }); rememberEndedSession(ended); closeAllDialogs(); if (!reservation) lastResult = { success: false, ms, groupRunId: ended.groupRunId }; render(); }); }
  function judgment(reservation) {
    const c = reservation ? bookingChain() : chain(state.session.chainId);
    const scope = reservation ? 'reservation' : 'focus';
    const cycle = reservation ? c.aux.cycle : c.cycle;
    showDialog(reservation ? T('预约逾期判定') : T('中断判定'),
      T`<div class="judgment-context"><strong>${esc(c.name)}</strong><small>${reservation ? T('辅助链') : T('主链')} · 第${cycle}轮</small></div>${rulePreview(c, scope, reservation)}<div class="judgment-actions"><button type="button" class="button primary" data-modal="allow-${scope}">${icon('scale')}新增允许判例</button><button type="button" class="button danger" data-modal="fail-${scope}">${icon('close')}${reservation ? T('判定失约') : T('判定失败')}</button></div>`, null, false, 'dialog');
  }
  function pauseDialog() { const c = chain(state.session.chainId), rules = distinctRules(C.effectiveRules(state, c).filter(r => r.pause)); if (!rules.length) { judgment(false); return; } form(T('选择允许暂停的判例'), select(T('适用判例'), 'ruleId', rules.map(r => [r.id, r.behavior]), rules[0].id), T('暂停任务'), async data => { await save({ type: 'pause', ruleId: data.ruleId }); closeDialog(); render(); }); }
  function chainMenu(c) { showDialog(c.name, T`<div class="menu-list"><button class="button" data-modal="chain-detail" data-id="${c.id}">查看链条图形</button>${!c.archived ? T`<button class="button" data-modal="toggle-pin" data-id="${c.id}">${c.pinned ? T('取消置顶') : T('置顶这条链')}</button><button class="button" data-modal="edit-chain" data-id="${c.id}">编辑链条</button><button class="button" data-modal="rules" data-id="${c.id}">查看 / 新增判例</button><button class="button" data-modal="copy-chain" data-id="${c.id}">复制链条</button><button class="button" data-modal="archive-chain" data-id="${c.id}">归档（可恢复）</button>` : T`<button class="button" data-modal="restore-chain" data-id="${c.id}">恢复链条</button><button class="button danger" data-modal="purge-chain" data-id="${c.id}">永久删除这条链及记录</button>`}</div>`); }
  function celebrateCompletion() {
    const panel = app.querySelector('.focus-card');
    if (!panel || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const effect = document.createElement('div');
    effect.className = 'completion-fireworks';
    effect.setAttribute('aria-hidden', 'true');
    const colors = ['var(--accent)', '#eeb355', '#f38e9f', '#70cbb7'];
    for (const [burst, origin] of [[0, [26, 37]], [1, [73, 29]], [2, [53, 62]]]) {
      for (let spark = 0; spark < 10; spark++) {
        const angle = spark * Math.PI / 5 + burst * .35;
        const radius = 35 + (spark % 3) * 10;
        const particle = document.createElement('i');
        particle.style.cssText = `left:${origin[0]}%;top:${origin[1]}%;--spark-x:${Math.cos(angle) * radius}px;--spark-y:${Math.sin(angle) * radius}px;--spark-angle:${angle}rad;--spark-color:${colors[(spark + burst) % colors.length]};animation-delay:${burst * 110}ms`;
        effect.append(particle);
      }
    }
    panel.append(effect);
    panel.querySelector('.receipt')?.classList.add('receipt-earned');
    setTimeout(() => effect.remove(), 1120);
  }
  let completing = false;
  async function finishTask(ruleId) {
    const ended = state.session;
    if (!ended || completing) return;
    completing = true;
    try {
      const ms = C.elapsed(ended), before = C.chainLevel(state, chain(ended.chainId));
      await save({ type: 'complete_focus', ruleId });
      rememberEndedSession(ended);
      lastResult = { success: true, ms, groupRunId: ended.groupRunId };
      const owner = chain(ended.chainId), after = owner && C.chainLevel(state, owner);
      render();
      celebrateCompletion();
      toast(after && after.level > before.level ? T`「${owner.name}」升到 Lv.${after.level} ${after.name}！` : T`已记录：${duration(ms)}`);
    } finally { completing = false; }
  }
  async function finishForm() {
    const session = state.session, c = chain(session.chainId);
    if (c.requireEarlyRule && !session.durationless && C.elapsed(session) < session.goalMinutes * C.MINUTE) {
      const rules = distinctRules(C.effectiveRules(state, c).filter(r => r.actionType === 'early'));
      if (!rules.length) throw new Error(T('此链要求提前完成判例；请先在链条判例中新建适用判例，或完成目标时长'));
      form(T('选择提前完成判例'), select(T('本次适用判例'), 'ruleId', rules.map(r => [r.id, r.behavior]), rules[0].id), T('完成任务'), async data => { await finishTask(data.ruleId); closeDialog(); }, 'dialog');
    } else await finishTask();
  }
  function nodeForm(type, parentId, edit = null) {
    const unit = type === 'unit';
    const c = unit ? (edit ? chain(edit.chainId) : null) || activeChains()[0] : null;
    if (unit && !c) throw new Error(T('先建立一条链，再添加任务'));
    const primary = field(unit ? T('任务名称') : T('组名'), 'name', edit?.name || '', 'required maxlength="80"') +
      (unit ? select(T('使用链条'),'chainId',activeChains().map(item => [item.id,item.name]),c.id) : '') +
      (!unit && !parentId ? select(T('任务群类型'),'groupMode',[['repeat',T('可重复')],['once',T('一次性 · 完成后归档')]], edit?.oneTime ? 'once' : 'repeat') : '');
    const defaults = unit ? '<div class="form-row">' + kindField(T('分类'),edit?.kind || c.kind) +
      goalField(edit?.goalMinutes ?? c.goalMinutes) + '</div>' : '';
    const optional = editorFold(unit ? T('时长、分类与重复') : T('重复设置'), defaults +
      field(T('重复次数'),'repeat',edit?.repeat || 1,'type="number" min="1" max="20" required'));
    const title = edit ? (unit ? T('编辑任务') : T('编辑任务组')) : unit ? T('添加任务') : parentId ? T('添加子组') : T('新建任务群');
    form(title, primary + optional, T('保存'), async data => {
      await save({
        ...data, type:edit ? 'edit_node' : 'create_node', nodeType:type, nodeId:edit?.id, parentId:parentId || null,
        ...(data.groupMode ? {oneTime:data.groupMode === 'once'} : {}),
        goalMinutes:unit ? goalValue(data) : undefined
      });
      const saved = edit ? state.nodes.find(n => n.id === edit.id) : state.nodes.at(-1);
      selectedNodeId = saved.id;
      const returning = dialogBackStack.length > 0;
      closeDialog(); render();
      if (!returning && !unit) groupDetail(saved.id);
      toast(edit ? T('已保存修改') : T`已添加${unit ? T('任务') : T('任务组')}`);
    }, 'dialog');
    if (unit && !edit) {
      const editor = dialog.querySelector('#modal-form');
      const fields = editor.elements;
      let last = c;
      fields.chainId.addEventListener('change', () => {
        const next = chain(fields.chainId.value);
        if (!next) return;
        if (fields.kind.value === last.kind) {
          fields.kind.value = next.kind;
          fields.kind.dispatchEvent(new Event('change', {bubbles:true}));
        }
        if (goalValue({goalPreset:fields.goalPreset.value,goalCustom:fields.goalCustom.value}) === last.goalMinutes) {
          fields.goalPreset.value = C.GOALS.includes(next.goalMinutes) ? String(next.goalMinutes) : 'custom';
          fields.goalCustom.value = next.goalMinutes;
          fields.goalPreset.dispatchEvent(new Event('change', {bubbles:true}));
        }
        last = next;
      });
    }
  }
  function moveForm(n) {
    const excluded = new Set(C.descendants(state, n.id)); const parents = state.nodes.filter(p => p.nodeType === 'group' && !p.archived && !excluded.has(p.id));
    const values = (n.nodeType === 'group' ? [['', T('最上层任务群')]] : []).concat(parents.map(p => [p.id, C.nodePath(state, p.id).join(' / ')]));
    if (!values.length) throw new Error(T('请先建立其他可用的上级组'));
    form(T`移动「${n.name}」`, select(T('移动到'), 'parentId', values, n.parentId || ''), T('移动'), async data => { await save({ type: 'move_node', nodeId: n.id, parentId: data.parentId || null }); closeDialog(); render(); });
  }
  function nodeMenu(n) {
    const siblings = C.children(state, n.parentId), index = siblings.findIndex(x => x.id === n.id);
    childDialog(()=>showDialog(n.name, '<p class="small-muted">' + esc(C.nodePath(state, n.id).join(' / ')) + '</p><div class="menu-list">' + (n.archived ? T`<button class="button" data-modal="restore-node" data-id="${n.id}">恢复此节点</button><button class="button danger" data-modal="purge-node" data-id="${n.id}">永久删除此节点及下级</button>` : T`${n.nodeType === 'group' ? T`<button class="button" data-modal="group-config" data-id="${n.id}">辅助链与整组承诺</button><button class="button" data-modal="reserve-group" data-id="${n.id}">预约任务群</button><button class="button" data-modal="group-import" data-id="${n.id}">从已有链导入单元</button><button class="button" data-modal="subgroup" data-id="${n.id}">添加子组</button><button class="button" data-modal="unit" data-id="${n.id}">添加单元</button>` : ''}<button class="button" data-modal="edit-node" data-id="${n.id}">编辑</button><button class="button" data-modal="move-node" data-id="${n.id}">移动到其他层级</button><div class="form-row"><button class="button" data-modal="node-up" data-id="${n.id}" ${index <= 0 ? 'disabled' : ''}>上移</button><button class="button" data-modal="node-down" data-id="${n.id}" ${index === siblings.length - 1 ? 'disabled' : ''}>下移</button></div><button class="button" data-modal="archive-node" data-id="${n.id}">归档此节点及下级（可恢复）</button>`) + '</div>'));
    dialog.dataset.view="node";dialog.dataset.nodeId=n.id;
  }
  function groupConfig(n) {
    const rules = C.currentRules(n, 'reservation');
    const fields = '<div class="form-row">' +
      field(T('默认预约 / 分钟'),'reservationMinutes',n.reservationMinutes,'type="number" min="1" max="1440" required') +
      field(T('整组限时 / 分钟'),'windowMinutes',n.windowMinutes,'type="number" min="0" max="43200" required',T('0 为不限时')) + '</div>';
    const signals = editorFold(T('预约信号与条件'),
      field(T('信号'),'auxiliarySignal',n.auxiliarySignal,'required maxlength="120"') +
      field(T('完成条件'),'auxiliaryCondition',n.auxiliaryCondition,'required maxlength="300"'));
    const precedents = rules.length ? editorFold(T`预约判例（${rules.length}）`,
      rules.map(rule => '<div class="compact-rule"><div><strong>' + esc(rule.behavior) + '</strong>' + ruleConditionLine(rule) + '</div></div>').join('')) : '';
    form(T('任务群承诺'), fields + signals + precedents + newCycleField(), T('保存'), async data => {
      await saveContract({...data,type:'configure_group',nodeId:n.id,confirmNewCycle:data.confirmNewCycle === 'on'});
      closeDialog(); render();
    }, 'dialog');
  }
  function groupReservationForm(n) {
    form(T`预约「${n.name}」`, T`<p>信号：${esc(n.auxiliarySignal)}</p><p>完成条件：${esc(n.auxiliaryCondition)}</p>${field(T('预约窗口 / 分钟'), 'reservationMinutes', n.reservationMinutes, 'type="number" inputmode="numeric" min="1" max="1440" required')}${reservationPresets()}<p class="small-muted">到期后另有2分钟缓冲，缓冲内可直接开始。</p>`, T('确认预约'), async d => { await save({ type: 'reserve_group', nodeId: n.id, reservationMinutes: Number(d.reservationMinutes) }); closeAllDialogs(); changeRoute('focus'); }, 'dialog');
  }
  function groupReservationJudgment(fail = false) {
    if (fail) form(T('判定任务群失约'), (groupAux(state.groupReservation) ? '<p class="aux-loss">' + auxLossText(groupAux(state.groupReservation)) + '</p>' : '') + field(T('失约原因（选填）'), 'reason', '', 'maxlength="300"'), T('确认失约'), async d => { await transact({ type: 'judge_group_reservation', allow: false, reason: d.reason }); closeDialog(); }, 'dialog');
    else form(T('允许同类预约例外'), field(T('例外行为'), 'behavior', '', 'required maxlength="120"') + field(T('适用条件（选填）'), 'condition', '', 'maxlength="300"'), T('允许并开始'), async d => { await transact({ type: 'judge_group_reservation', allow: true, ...d }); closeDialog(); }, 'dialog');
  }
  function groupWindowJudgment() {
    form(T('任务群超时判定'), select(T('处理方式'), 'decision', [['extend', T('允许例外并延长窗口')], ['fail', T('判定整组失败')]], 'extend') + field(T('延长 / 分钟'), 'minutes', 30, 'type="number" min="1" max="43200"') + field(T('例外行为 / 失败原因'), 'behavior', '', 'maxlength="120"') + field(T('适用条件'), 'condition', '', 'maxlength="300"'), T('确认判定'), async d => { await transact(d.decision === 'fail' ? { type: 'fail_group', reason: d.behavior } : { type: 'extend_group', minutes: Number(d.minutes), behavior: d.behavior, condition: d.condition }); closeDialog(); }, 'dialog');
  }
  function groupImportForm(n) {
    const available = activeChains();
    form(T`导入已有链到「${n.name}」`, T`<div class="field"><label for="group-chain-search">搜索链条</label><input id="group-chain-search" type="search" placeholder="输入链条名称"></div><div class="group-chain-choices">${available.map(c => '<label class="check-label" data-search="' + esc(c.name.toLowerCase()) + '"><input type="checkbox" name="import-' + c.id + '">' + esc(c.name) + ' · ' + C.TIERS[c.tier] + '</label>').join('')}</div>${select(T('导入方式'), 'mode', [['link', T('关联原链：完成任务直接累计到这条链')], ['copy', T('复制为独立链：单独累计，从第1轮开始')], ['move', T('移入：沿用原链，收纳到任务群')]], 'link')}`, T('导入所选单元'), async d => { const chainIds = Object.keys(d).filter(k => k.startsWith('import-')).map(k => k.slice(7)); await transact({ type: 'import_group_units', nodeId: n.id, chainIds, mode: d.mode }); closeDialog(); }, 'dialog');
  }
  function showPrompts() {
    showDialog(T('国策与任务联动'), '<div class="menu-list">' + (state.policyPrompts.map(p => T`<div class="rule-item"><strong>${esc(p.nodeTitle)}</strong><p>${{ mark_done: T('确认今天已满足这条国策'), mark_failed: T('确认按违反国策处理'), prompt_start: T('打开关联任务，准备开始'), prompt_reserve: T('打开关联任务的预约') }[p.effect]}</p><div class="dialog-actions"><button class="button" data-modal="dismiss-prompt" data-id="${p.id}">忽略</button><button class="button primary" data-modal="accept-prompt" data-id="${p.id}">确认</button></div></div>`).join('') || T('<p>暂无待确认的联动。</p>')) + '</div>', null, false, 'dialog');
  }
  function editRuleForm(c, rule) {
    const effect = rule.scope === 'focus' ? select(T('作用'), 'actionType', [['pause',T('允许暂停')],['early',T('允许提前完成')],['allow',T('不允许暂停')]], rule.actionType) : '';
    form(T('编辑判例'), field(T('允许行为'),'behavior',rule.behavior,'required maxlength="120"') +
      field(T('适用条件'),'condition',rule.condition,'required maxlength="300"') + effect, T('保存判例'), async data => {
      await save({type:'edit_rule', chainId:c.id, ruleId:rule.id, ...data});
      rulesDialog(chain(c.id));
    }, 'dialog');
    ruleConditionOptional(document.querySelector('#modal-form'),rule.scope,rule.actionType==='pause');
  }
  function taskStatistics() {
    const records = C.queryEvents(state, { ...recordFilter, type: 'focus' }), today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 14 }, (_, i) => { const at = new Date(today); at.setDate(at.getDate() - 13 + i); const end = new Date(at); end.setDate(end.getDate() + 1); const rows = records.filter(e => { const t = C.recordDayAt(e); return t >= at.getTime() && t < end.getTime(); }); return { label: (at.getMonth() + 1) + '/' + at.getDate(), ms: rows.reduce((sum,e)=>sum+C.creditedMs(e),0), completed: rows.filter(e => e.type === 'focus_success').length }; });
    const max = Math.max(1, ...days.map(d => d.ms)), success = records.filter(e => e.type === 'focus_success').length, rules = state.chains.filter(c => recordFilter.chainId === 'all' || c.id === recordFilter.chainId).flatMap(c => c.rules.map(r => ({ ...r, chainName: c.name }))).sort((a, b) => b.usageCount - a.usageCount);
    const svg = T`<svg class="statistics-chart" viewBox="0 0 504 160" role="img" aria-label="近14天每天实际投入"><line x1="0" y1="128" x2="504" y2="128" stroke="var(--line)"/>${days.map((d, i) => T`<g><rect x="${i * 36 + 7}" y="${128 - d.ms / max * 110}" width="22" height="${d.ms ? Math.max(2, d.ms / max * 110) : 0}" rx="3"><title>${d.label} · ${duration(d.ms)} · 完成${d.completed}次</title></rect><text x="${i * 36 + 18}" y="149" text-anchor="middle">${d.label}</text></g>`).join('')}</svg>`;
    showDialog(T('专注与判例统计'), T`<p>按当前链条类型、链条与任务分类筛选统计：${records.length}次结算，成功${success}次，实际投入${duration(records.reduce((sum,e)=>sum+C.creditedMs(e),0))}。</p>${svg}<h3>判例引用</h3>${rules.slice(0, 30).map(r => T`<div class="rule-item"><strong>${esc(r.behavior)}</strong><p>${esc(r.chainName)} · ${r.scope === 'focus' ? T('主链') : T('辅助链')} · ${r.usageCount}次</p></div>`).join('') || T('<p class="small-muted">暂无判例。</p>')}`, null, true, 'dialog');
  }
  async function extraAction(action, id, b) {
    if (action === 'level-info') {
      const box = b.dataset.modal && dialog.querySelector('.detail-ladder');
      if (box) { box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); b.classList.toggle('open', !box.hidden); } else levelDialog(chain(id), b.dataset.role === 'reservation');
      return true;
    }
    const n = () => state.nodes.find(n => n.id === id);
    if (action === 'pick-home') await pickHome(b);
    else if(action==='record-tab'){recordTab=b.dataset.tab;recordPage=0;if(recordTab==='favorites')recordFilter.type='all';render();}
    else if(action==='record-view'){recordView=b.dataset.view==='list'?'list':'calendar';try{localStorage.setItem(RECORD_VIEW_KEY,recordView);}catch(_){}render();}
    else if(action==='cal-day'){const key=b.dataset.day;if(calendarDay===key)calendarDay='';else{calendarDay=key;const d=keyDate(key);if(d.getFullYear()!==calendarCursor.y||d.getMonth()!==calendarCursor.m){calendarSlide=d.getTime()>new Date(calendarCursor.y,calendarCursor.m,1).getTime()?'slide-next':'slide-prev';calendarCursor={y:d.getFullYear(),m:d.getMonth()};}}render();if(calendarDay){const panel=app.querySelector('.archive-day');if(panel&&window.innerWidth<=900)panel.scrollIntoView({block:'nearest',behavior:'smooth'});}}
    else if(action==='record-tools'){const active=['tier','chainId','kind','type'].some(k=>recordFilter[k]!=='all')||!!(recordFilter.search||'').trim();if(active||recordToolsOpen){recordFilter={tier:'all',chainId:'all',kind:'all',type:'all'};recordToolsOpen=false;recordFiltersOpen=false;}else{recordToolsOpen=true;recordFiltersOpen=false;}recordPage=0;render();if(recordToolsOpen)document.getElementById('record-search')?.focus({preventScroll:true});}
    else if(action==='cal-clear'){calendarDay='';render();}
    else if(action==='cal-prev'||action==='cal-next'){shiftCalendar(action==='cal-next'?1:-1);}
    else if(action==='cal-mode'){calendarMode=b.dataset.mode==='year'?'year':'month';calendarSlide='';render();}
    else if(action==='cal-month'){calendarMode='month';calendarCursor={y:calendarCursor.y,m:Number(b.dataset.month)};calendarDay='';calendarSlide='slide-zoom';render();}
    else if(action==='cal-today'){const now=new Date();calendarMode='month';calendarCursor={y:now.getFullYear(),m:now.getMonth()};calendarDay=dayKey(now.getTime());calendarSlide='slide-zoom';render();}
    else if (action === 'task-statistics') taskStatistics();
    else if(action==='record-edit') recordEdit(state.events.find(e=>e.id===id));
    else if(action==='record-note') recordNote(state.events.find(e=>e.id===id));
    else if(action==='record-delete') recordDelete(state.events.find(e=>e.id===id));
    else if(action==='record-favorite'){const e=state.events.find(e=>e.id===id);await save({type:'edit_record',recordId:id,favorite:!e.favorite});refreshRecord(id);render();}
    else if (['rule-menu','rule-edit','rule-archive','rule-restore','rule-delete'].includes(action)) {
      const owner = chain(b.dataset.chain);
      const rule = owner?.rules.find(rule => rule.id === id);
      if (!rule) throw new Error(T('判例已不存在'));
      if (action === 'rule-menu') ruleMenu(owner, rule);
      else if (action === 'rule-edit') editRuleForm(owner, rule);
      else if (action === 'rule-delete') deleteRuleForm(owner, rule);
      else {
        await save({type:'archive_rule',chainId:owner.id,ruleId:id,archived:action === 'rule-archive'});
        rulesDialog(chain(owner.id));
      }
    }
    else if (action === 'finish') await finishForm();
    else if (action === 'clear-task-history') form(T('清空任务历史'), T('<p>清除任务和预约的历史记录；国策、图片与任务结构保留。可先导出完整备份。</p><label class="check-label"><input type="checkbox" name="resetCounts" checked>同时把链条和任务群计数归零</label><label class="check-label"><input type="checkbox" name="confirmed" required>确认清除，现有任务历史无法直接恢复</label>'), T('清空任务历史'), async d => { if (d.confirmed !== 'on') return; await transact({ type: 'reset_task_history', resetCounts: d.resetCounts === 'on' }); closeDialog(); }, 'dialog');
    else if (action === 'reuse-reservation-rule') { await transact({ type: 'judge_reservation', allow: true, ruleId: id }); closeDialog(); }
    else if (action === 'group-config') groupConfig(n());
    else if (action === 'reserve-group') groupReservationForm(n());
    else if (action === 'start-group-reserved') { const id = state.groupReservation && state.groupReservation.nodeId; await transact({ type: 'start_reserved_group' }); const g = state.nodes.find(n => n.id === id); if (g && g.aux) toast(T`预约兑现 · 任务群预约链 #${g.aux.streak}`); }
    else if (action === 'judge-group-reservation') groupReservationJudgment();
    else if (action === 'fail-group-reservation') groupReservationJudgment(true);
    else if (action === 'group-window') groupWindowJudgment();
    else if (action === 'group-import') groupImportForm(n());
    else if (action === 'restore-node') { await transact({ type: 'restore_node', nodeId: id }); closeDialog(); }
    else if (action === 'copy-chain') form(T`复制「${chain(id).name}」`, T('<label class="check-label"><input type="checkbox" name="includeHistory">连同统计和任务历史复制</label>'), T('复制链条'), async d => { await transact({ type: 'copy_chain', chainId: id, includeHistory: d.includeHistory === 'on' }); closeDialog(); }, 'dialog');
    else if (action === 'purge-chain' || action === 'purge-node') form(T('永久删除'), T('<p>删除所选对象及其记录，无法在软件内恢复。请先保存所需备份。</p><label class="check-label"><input type="checkbox" name="confirmed" required>我确认永久删除</label>'), T('永久删除'), async d => { if (d.confirmed !== 'on') return; await transact({ type: action === 'purge-chain' ? 'purge_chain' : 'purge_node', chainId: id, nodeId: id }); closeDialog(); }, 'dialog');
    else if (action === 'policy-prompts') showPrompts();
    else if (action === 'dismiss-prompt' || action === 'accept-prompt') {
      const p = state.policyPrompts.find(p => p.id === id), accept = action === 'accept-prompt'; if (!p) return true;
      if (accept && p.effect.startsWith('prompt_') && (state.session || state.groupRun || state.groupReservation)) throw new Error(T('请先结算当前任务与预约'));
      await save({ type: 'policy_prompt', id, accept }); closeDialog();
      if (accept && p.effect.startsWith('prompt_')) { const c = chain(p.targetId), g = state.nodes.find(n => n.id === p.targetId); if (c && !c.archived) { await rememberChain(c.id); draft = { chainId: c.id, task: c.defaultTask, kind: c.kind, goalMinutes: c.goalMinutes, runKey: '' }; changeRoute('focus'); if (p.effect === 'prompt_reserve') reservationForm(); } else if (g && !g.archived) { if (p.effect === 'prompt_reserve') groupReservationForm(g); else groupDetail(g.id); } else { render(); toast(T('关联任务已归档')); } } else render();
    }
    else return false; return true;
  }
  function recordDetail(e) {
    if(!e)return;
    showDialog(eventNames[e.type]||T('记录'),T`<div class="record-tools"><button type="button" class="button ${e.favorite?'record-favorited':''}" data-modal="record-favorite" data-id="${e.id}" aria-pressed="${!!e.favorite}">${icon('star')}${e.type==='group_complete'?(e.favorite?T('整组已收藏'):T('收藏整个任务群')):(e.favorite?T('已收藏'):T.as('收藏', 'Favorite'))}</button><button type="button" class="button" data-modal="record-edit" data-id="${e.id}">编辑记录</button></div><dl class="record-details"><dt>任务</dt><dd>${esc(e.task||e.groupName||'—')}</dd><dt>链条 / 类型</dt><dd>${esc(e.chainName||'—')}${e.tier?' · '+C.TIERS[e.tier]:''}${e.kind?' · '+esc(T.data(e.kindName||C.categoryName(state,e.kind))):''}</dd>${e.elapsedMs!=null?'<dt>'+(e.type==='focus_failed'?T('失败尝试用时（不计入统计）'):T('本次累计时间'))+'</dt><dd>'+duration(e.elapsedMs)+'</dd>':''}${e.goalMinutes?T`<dt>目标时长</dt><dd>${e.goalMinutes}分钟</dd>`:''}${e.groupPath&&e.groupPath.length?T`<dt>任务群路径</dt><dd>${esc(e.groupPath.join(' / '))}</dd>`:''}<dt>时间</dt><dd>${recordTime(e,true)}</dd>${e.note?T`<dt>备注</dt><dd class="record-prose">${esc(e.note)}</dd>`:''}${e.signal?T`<dt>预约信号</dt><dd>${esc(e.signal)}</dd>`:''}${e.reason?T`<dt>原因</dt><dd>${esc(e.reason)}</dd>`:''}${e.behavior?T`<dt>行为 / 条件</dt><dd>${esc(e.behavior)}<br>${esc(e.condition||'')}</dd>`:''}</dl><section class="record-annotation"><div class="section-line"><h3>我的笔记</h3><button type="button" class="link-button" data-modal="record-note" data-id="${e.id}">${e.annotation?T('编辑'):T('添加笔记')}</button></div><p class="record-prose ${e.annotation?'':'small-muted'}">${esc(e.annotation||T('记下这次任务的收获、问题，或留给下次的提醒。'))}</p></section><div class="record-bottom">${e.editedAt?T`<small class="small-muted">最近编辑 ${dateTime(e.editedAt)}</small>`:''}<button type="button" class="link-button danger-text" data-modal="record-delete" data-id="${e.id}">删除记录</button></div>`,null,false,'dialog');
    dialog.dataset.view='record';dialog.dataset.recordId=e.id;
  }
  function refreshRecord(id) {
    const stack=dialogBackStack.slice(),top=dialog.scrollTop;recordDetail(state.events.find(e=>e.id===id));dialogBackStack.push(...stack);dialog.scrollTop=top;
    if(stack.length)dialog.querySelector('.dialog-header').insertAdjacentHTML('afterbegin',T`<button type="button" class="icon-button dialog-back" data-modal="back" aria-label="返回上一页">${icon('arrow')}</button>`);
  }
  function localDateValue(at) {const d=new Date(at);return new Date(at-d.getTimezoneOffset()*60000).toISOString().slice(0,19);}
  function recordEdit(e) {
    const oldTime = localDateValue(e.at), oldMinutes = e.elapsedMs != null ? String(e.elapsedMs / C.MINUTE) : '';
    const timing = field(T('记录时间'),'at',oldTime,'type="datetime-local" step="1" required') +
      (e.elapsedMs != null ? field(T('实际投入 / 分钟'),'elapsedMinutes',oldMinutes,'type="number" min="0" max="16666666" step="any" required') : '');
    const note = T`<div class="field"><label for="form-note">备注（选填）</label><textarea id="form-note" name="note" maxlength="600" rows="2">${esc(e.note || '')}</textarea></div>`;
    form(T('编辑记录'), field(T('任务名称'),'task',e.task || e.groupName || e.chainName || eventNames[e.type],'required maxlength="160"') +
      (e.kind ? select(T('分类'),'kind',kindOptions(e.kind),e.kind) : '') + note + editorFold(T('时间与用时'),timing),
      T('保存'), async data => {
        const action = {type:'edit_record',recordId:e.id,task:data.task,note:data.note};
        if (data.kind) action.kind = data.kind;
        if (data.at !== oldTime) action.at = new Date(data.at).getTime();
        if (data.elapsedMinutes != null && data.elapsedMinutes !== oldMinutes) action.elapsedMs = Number(data.elapsedMinutes) * C.MINUTE;
        await save(action); closeDialog(); render(); toast(T('记录已保存'));
      }, 'dialog');
  }
  function recordNote(e) {
    form(T('笔记'),T`<div class="field"><label for="form-annotation">内容</label><textarea name="annotation" id="form-annotation" class="record-note-editor" maxlength="12000" rows="6">${esc(e.annotation || '')}</textarea></div>`,
      T('保存'), async data => {
        await save({type:'edit_record',recordId:e.id,annotation:data.annotation});
        closeDialog(); render(); toast(T('笔记已保存'));
      });
  }
  function recordDelete(e) {
    form(T('删除这条记录'),T`<p>将删除「${esc(e.task||e.groupName||e.chainName||eventNames[e.type])}」及其笔记、收藏，无法直接恢复。已兑现的链条长度和轮次保留。</p>`,T('删除记录'),async()=>{await save({type:'delete_record',recordId:e.id});while(dialogBackStack.at(-1)&&dialogBackStack.at(-1).recordId===e.id)dialogBackStack.pop();closeDialog();render();toast(T('记录已删除'));},'dialog');
    dialog.querySelector('button[type="submit"]').classList.add('danger');dialog.querySelector('button[type="submit"]').classList.remove('primary');
  }

  async function start(reservation, reservationMinutes = null) {
    captureDraft(); const c = resolveDraft(); if (!c) throw new Error(T('请先建立链条'));
    const booking = reservation ? resolveBooking(c) : null;
    if (reservation && !booking) { reservationChainForm(); throw new Error(T('先建一条预约链，再预约')); }
    if (booking && state.settings.lastReservationChainId !== booking.id) await save({ type: 'settings', lastReservationChainId: booking.id });
    await save({ type: reservation ? 'reserve' : 'start_direct', chainId: c.id, reservationChainId: booking ? booking.id : undefined, task: draft.task || c.defaultTask || c.name, kind: draft.kind, goalMinutes: draft.goalMinutes, reservationMinutes, groupRunId: state.groupRun ? state.groupRun.id : null }); lastResult = null; render();
  }
  function download(name, contents) {
    if (window.LianxuAndroid && window.LianxuAndroid.exportBackup) { window.LianxuAndroid.exportBackup(name, contents); return; }
    if (window.chrome && window.chrome.webview) { window.chrome.webview.postMessage({ type: 'exportBackup', name, contents }); return; }
    const url = URL.createObjectURL(new Blob([contents], { type: 'application/json;charset=utf-8' })), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); toast(T('备份已交给浏览器保存'));
  }
  async function downloadFile(name, blob) {
    if (blob.size > 256 * 1024 * 1024) throw new Error(T('导出文件超过256MB，请分开保存'));
    if (window.LianxuAndroid && window.LianxuAndroid.exportFile || window.chrome && window.chrome.webview) {
      const encoded = await S.readDataURL(blob), base64 = encoded.slice(encoded.indexOf(',') + 1), mime = blob.type.split(';')[0];
      if (window.LianxuAndroid && window.LianxuAndroid.exportFile) window.LianxuAndroid.exportFile(name, mime, base64);
      else window.chrome.webview.postMessage({ type: 'exportFile', name, mime, base64 }); return;
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); toast(T('文件已交给浏览器保存'));
  }
  async function exportData(raw = false) {
    await saveQueue; toast(T('正在整理离线备份…'));
    const stamp = new Date().toISOString().replace(/[:.]/g, '-'), contents = raw ? await S.load(KEY) || savedRaw || '{}' : C.exportBackup(state, Date.now(), await S.exportMedia(P.mediaIds(state)));
    if (new Blob([contents]).size > 256 * 1024 * 1024) throw new Error(T('备份超过256MB，请先导出画布图片，整理图片后再备份'));
    download(T`链序_${raw ? T('原始数据_') : T('备份_')}${stamp}.json`, contents);
  }
  async function readBackup(file) {
    if (!file) return; if (state.session || state.groupRun || state.groupReservation) throw new Error(T('请先结算任务、预约并结束排程')); if (file.size > 256 * 1024 * 1024) throw new Error(T('备份不能超过256MB'));
    let source; try { source = JSON.parse(await file.text()); } catch (_) { throw new Error(T('请选择有效的JSON备份')); }
    const type = window.LianxuImport.detect(source);
    if (type === 'momentum') {
      form(T('Momentum数据转换'), T`<p>转换后先预览，再决定合并或替换；不会读取原站账号。</p>${[['statistics', T('保留统计')], ['timestamps', T('保留时间戳')], ['history', T('保留任务与国策历史')]].map(([key, text]) => '<label class="check-label"><input type="checkbox" name="' + key + '" checked>' + text + '</label>').join('')}<label class="check-label"><input type="checkbox" name="policiesAsDraft">把原站国策全部转为候选，再逐条点亮</label>`, T('生成转换预览'), d => { const converted = window.LianxuImport.convert(source, { statistics: d.statistics === 'on', timestamps: d.timestamps === 'on', history: d.history === 'on', policiesAsDraft: d.policiesAsDraft === 'on' }); pendingImport = converted.state; importPreview(converted.report); }, 'dialog');
    } else { pendingImport = C.importBackup(JSON.stringify(source)); importPreview([]); }
  }
  function importPreview(report) {
    const incoming = pendingImport, duplicates = incoming.chains.filter(c => state.chains.some(old => old.name === c.name)).length;
    showDialog(T('导入预览'), T`<p>${incoming.chains.length}条链、${incoming.nodes.length}个任务节点、${incoming.events.length}条任务记录、${incoming.policies.length}个国策节点、${incoming.policyLibrary.length}条国策库内容和${incoming.policyMedia.length}张图片。</p><div class="field"><label for="import-mode">如何导入</label><select id="import-mode">${options([['merge', T('合并到本机（全部新编号，不覆盖现有对象）')], ['replace', T('替换本机数据')]], 'merge')}</select></div>${duplicates ? T`<p>有${duplicates}条同名链；合并时分别保留。</p>` : ''}${report.length ? T`<details open><summary>转换说明 · ${report.length}项</summary><ul>${report.map(line => '<li>' + esc(line) + '</li>').join('')}</ul></details>` : ''}<p class="small-muted">导入前保存一份可撤销副本；不恢复未结算计时。全部图片通过检查后再切换数据。</p><div class="dialog-actions"><button class="button" data-modal="close">取消</button><button class="button primary" data-modal="confirm-import">确认导入</button></div>`, null, false, 'dialog');
  }
  async function restoreState(restored, keepPrevious = true) {
    await saveQueue;
    if (state.session || state.groupRun || state.groupReservation) throw new Error(T('请先结束任务、预约与排程'));
    if(syncUI)syncUI.validateRestore(restored);const files = restored.policyMediaFiles || []; await S.importMedia(files); delete restored.policyMediaFiles;
    if (keepPrevious && !storageProblem) { await S.putRaw(PREVIOUS, JSON.stringify(state)); hasPrevious = true; }
    restored.revision = state.revision + 1;
    if (storageProblem) await S.putRaw(KEY, JSON.stringify(restored)); else await S.commit(KEY, restored, state.revision);
    if(syncUI)syncUI.reset(restored);state = restored; savedRaw = JSON.stringify(restored); storageProblem = ''; resetViewsAfterImport(); closeAllDialogs(); render();
  }
  document.getElementById('backup-file').addEventListener('change', async e => { try { await readBackup(e.target.files[0]); } catch (error) { toast(error.message); } e.target.value = ''; });
  dialog.addEventListener('input', e => { if (e.target.id === 'group-chain-search') dialog.querySelectorAll('[data-search]').forEach(row => row.hidden = !row.dataset.search.includes(e.target.value.toLowerCase())); });
  app.addEventListener('input', e => { if (['focus-task', 'focus-kind', 'focus-goal'].includes(e.target.id)) captureDraft(); });
  let recordSearchTimer;
  app.addEventListener('input',e=>{if(e.target.id!=='record-search')return;recordFilter.search=e.target.value;recordPage=0;clearTimeout(recordSearchTimer);recordSearchTimer=setTimeout(()=>{if(route!=='records'||dialog.open)return;const old=document.getElementById('record-search'),focused=document.activeElement===old,position=old&&old.selectionStart;render();if(focused){const input=document.getElementById('record-search');input.focus({preventScroll:true});if(position!=null)input.setSelectionRange(position,position);}},220);});
  app.addEventListener('change', async e => { try {
    const id = e.target.id, value = e.target.value;
    if (id === 'focus-kind') { if (value === '__new__') { captureDraft(); render(); categoryForm(null, id => { draft.kind = id; }); } else captureDraft(); }
    else if (id === 'elite-first') await transact({ type: 'settings', eliteFirst: e.target.checked });
    else if (id === 'chain-type') { chainType = value; chainPage = 0; render(); }
    else if (id === 'archived-chains') { archivedChains = e.target.checked; chainPage = 0; render(); }
    else if (id === 'archived-nodes') { showArchivedNodes = e.target.checked; render(); }
    else if (id.startsWith('record-')) { const key = { 'record-tier': 'tier', 'record-chain': 'chainId', 'record-kind': 'kind', 'record-type': 'type' }[id]; if (key) { recordFilter[key] = value; recordPage = 0; render(); } }
    else if (Object.prototype.hasOwnProperty.call(interactionChoices, id)) {
      try {
        await transact({ type: 'settings', [id]: e.target.checked });
        document.getElementById(id)?.focus({ preventScroll: true });
      } catch (error) {
        e.target.checked = state.settings[id];
        throw error;
      }
    }
    else if (id === 'palette-select') await transact({ type: 'settings', palette: value });
    else if (id === 'language-select') { T.setLanguage(e.target.value); location.reload(); }
    else if (id === 'level-style') { await transact({ type: 'settings', levelStyle: e.target.checked ? 'realm' : 'dan' }); document.getElementById('level-style')?.focus({ preventScroll: true }); }
    else if (id === 'theme-select') await transact({ type: 'settings', theme: value });
  } catch (error) { toast(error.message); } });
  app.addEventListener('toggle',e=>{if(!e.target.isConnected)return;if(e.target.matches('.record-filter-panel'))recordFiltersOpen=e.target.open;if(e.target.matches('.record-run')){const id=e.target.dataset.run;if(e.target.open)recordExpanded.add(id);else recordExpanded.delete(id);}},true);
  app.addEventListener('click', async e => { const b = e.target.closest('[data-action]'); if (!b || b.disabled) return; const action = b.dataset.action, id = b.dataset.id; try { if (await extraAction(action, id, b)) return;
    if (action === 'start') await start(false); else if (action === 'reserve') reservationForm();
    else if (action === 'goal-set' || action === 'goal-step') { captureDraft(); const c = resolveDraft(); if (!c) return; draft.goalMinutes = action === 'goal-set' ? Number(b.dataset.minutes) : Math.max(5, Math.min(1440, (draft.goalMinutes || c.goalMinutes) + Number(b.dataset.step))); render(); }
    else if (action === 'pick-booking') { const c = resolveDraft(); if (c && !resolveBooking(c)) reservationChainForm(); else bookingPicker(); }
    else if (action === 'chain-role') { const role = b.dataset.role; if (role === 'groups') changeRoute('groups'); else { chainRole = role; archivedChains = false; if (route !== 'chains') changeRoute('chains'); else render(); } }
    else if (action === 'create-reservation') reservationChainForm();
    else if (action === 'reservation-menu') reservationMenu(chain(id));
    else if (action === 'home-picker') homePicker();
    else if (action === 'cancel-reservation') await transact({ type: 'cancel_reservation', reservationId: id }, T('预约已取消'));
    else if (action === 'theme-toggle') await transact({ type: 'settings', theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });
    else if (action === 'group-card-view') { await transact({type:'settings',groupCardView:state.settings.groupCardView==='grid'?'list':'grid'});app.querySelector('[data-action="group-card-view"]').focus({preventScroll:true}); }
    else if (action === 'chain-view') { await transact({ type: 'settings', chainView: state.settings.chainView === 'grid' ? 'list' : 'grid' }); app.querySelector('[data-action="chain-view"]').focus({ preventScroll: true }); }
    else if (action === 'create-category') categoryForm();
    else if (action === 'edit-category') categoryForm(state.categories.find(c => c.id === id));
    else if (action === 'archive-category') { const c = state.categories.find(c => c.id === id); await transact({ type: 'archive_category', categoryId: id, archived: !c.archived }); }
    else if (action === 'chain-detail') chainDetail(chain(id), b.dataset.role);
    else if (action === 'group-detail') groupDetail(id);
    else if(action==='flow-node-menu') nodeMenu(state.nodes.find(n=>n.id===id));
    else if (action === 'run-order') runOrderDialog();
    else if (action === 'groups-tree' || action === 'groups-cards') { groupView = action === 'groups-tree' ? 'tree' : 'cards'; render(); }
    else if (action === 'continue-group') changeRoute('focus');
    else if (action === 'select-chain') { if (state.session || state.groupRun) throw new Error(T('请先结算当前任务与排程')); const c = chain(id); await rememberChain(id); draft = { chainId: id, task: c.defaultTask, kind: c.kind, goalMinutes: c.goalMinutes, runKey: '' }; lastResult = null; changeRoute('focus'); }
    else if (action === 'restore-chain') await transact({ type: 'restore_chain', chainId: id }, T('链条已恢复'));
    else if (action === 'start-reserved') { const was = bookingChain(), before = was && C.chainLevel(state, was, true); await transact({ type: 'start_reserved' }); const c = state.session && bookingChain(); if (c) { const after = C.chainLevel(state, c, true); toast(before && after.level > before.level ? T`「${C.reservationName(c)}」升到 Lv.${after.level} ${after.name}！` : T`预约兑现 · ${C.reservationName(c)} #${c.aux.streak}`); } }
    else if (action === 'pause') pauseDialog(); else if (action === 'resume') await transact({ type: 'resume' });
    else if (action === 'judge-focus') judgment(false); else if (action === 'judge-reservation') judgment(true); else if (action === 'fail-reservation') failForm(true);
    else if (action === 'rules') rulesDialog(chain(id)); else if (action === 'create-chain') chainForm(); else if (action === 'chain-menu') chainMenu(chain(id));
    else if (action === 'chains-prev' || action === 'chains-next') { chainPage += action.endsWith('next') ? 1 : -1; render(); }
    else if (action === 'records-prev' || action === 'records-next') { recordPage += action.endsWith('next') ? 1 : -1; render(); }
    else if (action === 'record-detail') recordDetail(state.events.find(x => x.id === id));
    else if (action === 'create-root') nodeForm('group', null);
    else if (action === 'add-subgroup') nodeForm('group', id); else if (action === 'add-unit') nodeForm('unit', id);
    else if (action === 'select-node') { selectedNodeId = id; render(); }
    else if (action === 'toggle-node') { if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id); selectedNodeId = id; render(); }
    else if (action === 'node-menu') { selectedNodeId = id; nodeMenu(state.nodes.find(n => n.id === id)); }
    else if (action === 'edit-node') { const n = state.nodes.find(n => n.id === id); nodeForm(n.nodeType, n.parentId, n); }
    else if (action === 'begin-group') { await save({ type: 'begin_group', nodeId: id }); lastResult = null; changeRoute('focus'); }
    else if (action === 'end-group') await transact({ type: 'end_group' }, T('已保留进度，下次选择后继续'));
    else if (action === 'restore-node') await transact({ type: 'restore_node', nodeId: id }, T('已恢复节点'));
    else if (action === 'export') await exportData(); else if (action === 'export-raw') await exportData(true); else if (action === 'import') document.getElementById('backup-file').click();
    else if (action === 'undo-import') { const raw = await S.load(PREVIOUS); if (!raw) throw new Error(T('没有可撤销的导入')); await restoreState(C.validateState(JSON.parse(raw), false), false); await S.removeRaw(PREVIOUS); hasPrevious = false; render(); toast(T('已恢复导入前数据')); }
  } catch (error) { toast(error.message); } });
  dialog.addEventListener('input', e => { if (e.target.form?.dataset.reservationEditor) refreshReservationForm(e.target.form); });
  dialog.addEventListener('change', e => {
    if (e.target.form?.dataset.reservationEditor) { refreshReservationForm(e.target.form); return; }
    if (e.target.form?.dataset.chainEditor && ['tier','baseChainId','goalPreset'].includes(e.target.name)) {
      refreshChainEditor(e.target.form);
      return;
    }
    if (e.target.id === 'form-kind') { const el = dialog.querySelector('.new-category-field'); if (el) { el.hidden = e.target.value !== '__new__'; el.querySelector('input').required = e.target.value === '__new__'; } } if (e.target.id === 'form-goalPreset') { const el = dialog.querySelector('.custom-goal'); if (el) el.hidden = e.target.value !== 'custom'; } });
  dialog.addEventListener('submit', async e => { e.preventDefault(); if (!dialogHandler || e.target.dataset.busy) return; const submitted = e.target, handler = dialogHandler, data = Object.fromEntries(new FormData(submitted)); submitted.dataset.busy = 'true'; submitted.querySelectorAll('button[type="submit"]').forEach(b => b.disabled = true); try { await handler(data); } catch (error) { const el = document.getElementById('form-error'); if (el) { el.textContent = error.message; el.tabIndex = -1; el.focus(); } else toast(error.message); } finally { if (submitted.isConnected) { delete submitted.dataset.busy; submitted.querySelectorAll('button[type="submit"]').forEach(b => b.disabled = false); } } });
  dialog.addEventListener('click', async e => { const b = e.target.closest('[data-modal]'); if (!b || b.disabled) return; const action = b.dataset.modal, id = b.dataset.id; try { if (await extraAction(action, id, b)) return;
    if (action === 'close') closeDialog(); else if (action === 'back') backDialog();
    else if(action==='seek-group-step'||action==='seek-group-node'){await save(action==='seek-group-step'?{type:'seek_group',index:Number(b.dataset.index)}:{type:'seek_group',nodeId:dialog.querySelector('#run-start-group').value});closeAllDialogs();draft.runKey='';render();toast(T`将从第${state.groupRun.index+1}步继续`);}
    else if (action === 'reservation-preset') dialog.querySelector('[name=reservationMinutes]').value = b.dataset.minutes;
    else if (action === 'use-booking') { const r = chain(id); if (!r) throw new Error(T('预约链不存在')); draft.reservationChainId = id; await save({ type: 'settings', lastReservationChainId: id }); closeAllDialogs(); if (b.dataset.go) changeRoute('focus'); else render(); }
    else if (action === 'create-reservation') reservationChainForm();
    else if (action === 'reservation-detail') reservationDetail(chain(id));
    else if (action === 'fill-sign') { const input = dialog.querySelector('[name=trigger]'); if (input) { input.value = b.dataset.value; input.dispatchEvent(new Event('input', { bubbles: true })); } }
    else if (action === 'edit-category') categoryForm(state.categories.find(c => c.id === id));
    else if (action === 'archive-category') { const c = state.categories.find(c => c.id === id); await save({ type: 'archive_category', categoryId: id, archived: !c.archived }); render(); }
    else if (action === 'toggle-pin') { const c = chain(id); await save({ type: 'pin_chain', chainId: id, pinned: !c.pinned }); closeDialog(); render(); }
    else if (action === 'chain-detail') chainDetail(chain(id), b.dataset.role);
    else if (action === 'group-detail') groupDetail(id);
    else if(action==='flow-node-menu') nodeMenu(state.nodes.find(n=>n.id===id));
    else if (action === 'record-detail') recordFromChain(state.events.find(e => e.id === id));
    else if (action === 'select-chain') { const c = chain(id); if (state.session || state.groupRun) throw new Error(T('请先结算当前任务与排程')); await rememberChain(id); draft = { chainId: id, task: c.defaultTask, kind: c.kind, goalMinutes: c.goalMinutes, runKey: '' }; closeAllDialogs(); lastResult = null; changeRoute('focus'); }
    else if (action === 'begin-group') { await save({ type: 'begin_group', nodeId: id }); closeAllDialogs(); lastResult = null; changeRoute('focus'); }
    else if (action === 'unit-details') { const n = state.nodes.find(n => n.id === id), c = chain(n.chainId); showDialog(n.name, T`<div class="detail-contract"><span>分类 <strong>${esc(T.data(C.categoryName(state, n.kind)))}</strong></span><span>目标 <strong>${n.goalMinutes}分钟</strong></span><span>使用链条 <strong>${esc(c.name)}</strong></span><span>重复 <strong>${n.repeat}次</strong></span></div><div class="dialog-actions"><button class="button primary" data-modal="edit-node" data-id="${id}">编辑任务</button></div>`); } else if (action === 'edit-chain') chainForm(chain(id)); else if (action === 'rules') rulesDialog(chain(id)); else if (action === 'add-rule') ruleForm(chain(id));
    else if (action === 'archive-chain' || action === 'restore-chain') { await save({ type: action === 'archive-chain' ? 'archive_chain' : 'restore_chain', chainId: id }); closeDialog(); render(); }
    else if (action === 'allow-focus') ruleForm(chain(state.session.chainId), 'interruption'); else if (action === 'allow-reservation') ruleForm(bookingChain(), 'reservation');
    else if (action === 'fail-focus') failForm(false); else if (action === 'fail-reservation') failForm(true);
    else if (action === 'subgroup') nodeForm('group', id); else if (action === 'unit') nodeForm('unit', id);
    else if (action === 'edit-node') { const n = state.nodes.find(n => n.id === id); nodeForm(n.nodeType, n.parentId, n); }
    else if (action === 'move-node') moveForm(state.nodes.find(n => n.id === id));
    else if (['node-up', 'node-down', 'archive-node'].includes(action)) { await save({ type: action === 'archive-node' ? 'archive_node' : 'reorder_node', nodeId: id, direction: action === 'node-up' ? -1 : 1 }); closeDialog(); render(); }
    else if (action === 'confirm-import') { if (!pendingImport) return; const mode = dialog.querySelector('#import-mode').value; b.disabled = true; try { const incoming = mode === 'merge' ? window.LianxuImport.merge(state, pendingImport) : pendingImport; await restoreState(incoming); pendingImport = null; toast(T('数据已导入')); } finally { if (b.isConnected) b.disabled = false; } }
  } catch (error) { toast(error.message); } });
  window.addEventListener('hashchange', async () => { const next = location.hash.slice(1); if (routes.includes(next)) { try { if (route === 'policies') await policyUI.flush(); captureDraft(); route = next; render(); } catch (error) { location.hash = route; toast(error.message); } } });
  window.addEventListener('storage', async e => { if (![KEY, KEY + '.revision'].includes(e.key)) return; try { await saveQueue; const raw = await S.load(KEY); if (!raw || raw === savedRaw) return; const latest = C.validateState(JSON.parse(raw), true); if (latest.revision === state.revision) return; const editing = route === 'policies' && document.activeElement && document.activeElement.closest('#policy-properties'); state = latest; savedRaw = raw; if (editing) policyUI.refresh(true); else render(); } catch (error) { storageProblem = error.message; render(); } });
  function wake() { if (route === 'policies') policyUI.refresh(true); else if(route==='records')render();else updateEligibility(); scheduleEligibility(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); else scheduleEligibility(); }); window.addEventListener('focus', wake);
  window.addEventListener('resize', fitHome);
  let resizeTimer; window.addEventListener('resize', () => { clearTimeout(resizeTimer); if (dialog.open || !['chains', 'records'].includes(route)) return; resizeTimer = setTimeout(() => { if (!dialog.open && ['chains', 'records'].includes(route)) render(); }, 160); });
  if (window.chrome && window.chrome.webview) window.chrome.webview.addEventListener('message', e => { if (e.data && e.data.type === 'backup-result') toast(T.native(e.data.message)); });
  window.addEventListener('lianxu-native-result', e => toast(T.native(e.detail) || T('已处理')));
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (state.settings.theme === 'system') setTheme(); });
  // The host uses the same language for its own dialogs and messages.
  if (window.LianxuAndroid && window.LianxuAndroid.setLanguage) window.LianxuAndroid.setLanguage(T.lang);
  if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage({ type: 'language', value: T.lang });
  window.LianxuChoicePicker.install();
  render(); document.body.dataset.ready = 'true';
})();
