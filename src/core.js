(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./legacy-core.js'), require('./policy-core.js'));
  else root.LianxuCore = factory(root.LianxuLegacyCore, root.LianxuPolicy);
})(typeof globalThis === 'object' ? globalThis : this, function (legacy, P) {
  'use strict';
  const T = globalThis.LianxuT || require('./i18n.js');
  const MINUTE = 60000;
  const EARLY_MINUTES = 15;
  const JOURNAL_TYPES = ['focus_success','focus_failed','contract_changed','group_complete','group_failed','reservation_failed','group_reservation_failed'];
  const RESERVATION_GRACE_MINUTES = 2;
  const GOALS = [5, 15, 25, 30, 45, 60, 90, 120, 180];
  const KINDS = { study: '学习', research: '资料查阅', plan: '计划复盘', errands: '日常事务', exercise: '运动', cooking: '做饭' };
  const KIND_TASKS = { study: T('学习、实验、读论文'), research: T('查资料、信息搜集'), plan: T('制定计划、复盘安排'), errands: T('处理杂事、办理事务'), exercise: T('运动锻炼'), cooking: T('做饭、备餐') };
  const TIERS = { ordinary: T('普通链'), elite: T('精锐链'), scout: T('侦查链') };
  const COLORS = ['jade', 'blue', 'amber', 'plum'];
  const PALETTES = { green: T('绿色'), blue: T('蓝色'), orange: T('橙色') };
  const interactionDefaults = { policyTwoFingerPan: false, allowReservationCancel: true };
  function timeDisplay(ms) {
    const value = Number.isFinite(ms) ? Math.max(0, ms) : 0;
    const hours = value / (60 * MINUTE);
    if (hours > 10000) return { value: String(Number((hours / 1000).toFixed(2))), unit: T('千小时') };
    if (value > 100 * MINUTE) return { value: String(Number(hours.toFixed(2))), unit: T('小时') };
    return { value: String(Number((value / MINUTE).toFixed(1))), unit: T('分钟') };
  }
  function formatDuration(ms) {
    const value = Number.isFinite(ms) ? Math.max(0, ms) : 0;
    if (value > 100 * MINUTE) { const display = timeDisplay(value); return display.value + T.gap + display.unit; }
    const seconds = Math.floor(value / 1000), minutes = Math.floor(seconds / 60), rest = seconds % 60;
    return (minutes ? T`${minutes}分` : '') + (rest || !minutes ? T`${rest}秒` : '');
  }
  const clone = value => JSON.parse(JSON.stringify(value));
  const uid = () => 'lx2-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 11);
  function need(ok, message) { if (!ok) throw new Error(message); }
  function text(value, max, name) { need(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, T`${name}不能为空，最多${max}字`); return value.trim(); }
  function number(value, min, max, name) { const n = Number(value); need(Number.isInteger(n) && n >= min && n <= max, T`${name}应为${min}—${max}之间的整数`); return n; }
  function counter() { return { streak: 0, best: 0, total: 0, cycle: 1 }; }
  function keepOnlyElite(chains, selected) {
    const elites = chains.filter(chain => chain.tier === 'elite');
    if (elites.length < 2) return;
    // Prefer an active chain and the most recent explicit assignment when
    // loading old backups or merging changes made on different devices.
    const preferred = selected || elites.sort((a, b) =>
      Number(!!a.archived) - Number(!!b.archived) ||
      (b.eliteAssignedAt ?? b.createdAt) - (a.eliteAssignedAt ?? a.createdAt) ||
      String(a.id).localeCompare(String(b.id))
    )[0];
    for (const chain of elites) {
      if (chain !== preferred) chain.tier = 'ordinary';
    }
  }
  function appointElite(state, chain, now) {
    chain.tier = 'elite';
    chain.eliteAssignedAt = now;
    keepOnlyElite(state.chains, chain);
  }
  function normalize(state) {
    P.ensure(state);
    state.chains.forEach(c => {
      const defaults = { auxiliarySignal: T('点击预约按钮'), auxiliaryCondition: c.trigger, auxiliaryFollowMain: true, durationless: false, minimumMinutes: 0, requireEarlyRule: false, baseChainId: null };
      Object.keys(defaults).forEach(k => { if (c[k] == null) c[k] = defaults[k]; });
      // Neutral values keep the chain shape compatible with older sync packets.
      c.secondarySignal = '';
      c.secondaryMinutes = 0;
      c.successorId = null;
      (c.rules || []).forEach(r => { if (!r.actionType) r.actionType = r.scope === 'reservation' ? 'reservation' : r.pause ? 'pause' : 'allow'; if (r.usageCount == null) r.usageCount = 0; });
    });
    keepOnlyElite(state.chains);
    if (state.session) {
      // Keep an existing reservation's current deadline, including a deadline
      // already set by a second signal before the application was updated.
      delete state.session.secondarySignal;
      delete state.session.secondaryMinutes;
      delete state.session.reservationStage;
      delete state.session.instantAt;
    }
    state.nodes.filter(n => n.nodeType === 'group').forEach(n => {
      if (n.oneTime == null) n.oneTime = false;
      Object.keys(counter()).forEach(k => { if (n[k] == null) n[k] = counter()[k]; });
      if (!n.aux) n.aux = counter(); if (!n.rules) n.rules = [];
      if (n.reservationMinutes == null) n.reservationMinutes = 15;
      if (n.auxiliarySignal == null) n.auxiliarySignal = T('点击任务群预约');
      if (n.auxiliaryCondition == null) n.auxiliaryCondition = T('准备好材料并开始第一个单元');
      if (n.windowMinutes == null) n.windowMinutes = 0;
    });
    if (state.groupReservation == null) state.groupReservation = null;
    if (state.groupProgress == null) state.groupProgress = [];
    if (state.groupRun && Array.isArray(state.groupRun.queue)) {
      const r=state.groupRun,counts=new Map();
      r.queue.forEach(q=>{const i=(counts.get(q.nodeId)||0)+1;counts.set(q.nodeId,i);if(!q.key)q.key=q.nodeId+':'+i;});
      if(!Array.isArray(r.completedKeys))r.completedKeys=r.queue.slice(0,r.index+(r.pendingStep?1:0)).map(q=>q.key);
      if(r.queue[r.index])checkpointGroup(state,r,r.startedAt);
    }
    if (state.settings) {
      if (state.settings.lastChainId == null) state.settings.lastChainId = '';
      for (const [key, value] of Object.entries(interactionDefaults)) {
        if (state.settings[key] == null) state.settings[key] = value;
      }
    }
    return state;
  }
  function defaultCategories() { return Object.entries(KINDS).map(([id, name]) => ({ id, name, archived: false })); }
  function categories(state) { return state.categories || defaultCategories(); }
  function categoryName(state, id) { const item = categories(state).find(c => c.id === id); return item ? item.name : '未分类'; }
  function hasCategory(state, id) { return categories(state).some(c => c.id === id); }
  function optionalText(value, max, name) { const result = value == null ? '' : String(value).trim(); need(result.length <= max, T`${name}最多${max}字`); return result; }
  function newCategory(state, name) {
    const label = text(name, 20, T('分类名称'));
    need(!state.categories.some(c => c.name.toLocaleLowerCase() === label.toLocaleLowerCase()), T('这个分类名称已存在'));
    need(state.categories.length < 100, T('分类最多100个'));
    const category = { id: uid(), name: label, archived: false }; state.categories.push(category); return category;
  }
  function inputKind(state, input) { return input.kind === '__new__' ? newCategory(state, input.newKindName).id : input.kind; }
  function sortedChains(state, includeArchived = false) {
    return state.chains.filter(c => !isReservation(c) && (includeArchived || !c.archived)).slice().sort((a, b) => {
      if (state.settings.eliteFirst !== false && (a.tier === 'elite') !== (b.tier === 'elite')) return a.tier === 'elite' ? -1 : 1;
      return Number(!!b.pinned) - Number(!!a.pinned) || a.createdAt - b.createdAt;
    });
  }
  // 2.11: a chain row is either a focus chain (role 'focus', or no role on
  // rows from older versions) or a standalone reservation chain. Reservation
  // chains keep their count in .aux and their precedents with scope
  // 'reservation', the same shape older rows use, so sync needs no change.
  function isReservation(c) { return !!c && c.role === 'reservation'; }
  function legacyReservation(c) { return !!c && !isReservation(c) && !c.auxRetired && !!c.aux && (c.aux.total > 0 || c.aux.cycle > 1 || c.aux.best > 0 || (c.rules || []).some(r => r.scope === 'reservation' && !r.archived)); }
  function reservationChains(state, includeArchived = false) {
    const own = state.chains.filter(c => isReservation(c) && (includeArchived || !c.archived));
    const legacy = state.chains.filter(c => legacyReservation(c) && (includeArchived || !c.archived));
    return own.concat(legacy).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || Number(isReservation(b)) - Number(isReservation(a)) || a.createdAt - b.createdAt);
  }
  function reservationName(c) { return isReservation(c) ? c.name : T`${c.name} · 预约`; }
  const CHAIN_LEVELS = [[T('新芽'), 0], [T('成长'), 10], [T('坚韧'), 30], [T('卓越'), 100], [T('传奇'), 300], [T('不朽'), 1000]];
  function ladder(value, steps) {
    let i = 0; while (i + 1 < steps.length && value >= steps[i + 1][1]) i++;
    const next = steps[i + 1] || null, from = steps[i][1];
    return { index: i, level: i + 1, name: steps[i][0], value, from, next: next ? next[1] : null, nextName: next ? next[0] : '', progress: next ? Math.min(1, (value - from) / (next[1] - from)) : 1, max: !next };
  }
  function chainHours(state, c) { return state.events.reduce((n, e) => e.chainId === c.id && e.type === 'focus_success' ? n + creditedMs(e) : n, 0) / (60 * MINUTE); }
  // Focus chains rise with the hours they hold; reservation chains with the
  // number of times a reservation was kept. Both are derived, never stored.
  function chainLevel(state, c, reservation = isReservation(c)) {
    if (reservation) return Object.assign(ladder(c.aux ? c.aux.total : 0, CHAIN_LEVELS), { unit: T('次') });
    return Object.assign(ladder(chainHours(state, c), CHAIN_LEVELS), { unit: 'h' });
  }
  function makeChain(input, now, state) {
    const c = Object.assign({ id: uid(), name: text(input.name, 40, T('链条名称')), tier: input.tier || 'ordinary', kind: input.kind || 'study',
      goalMinutes: number(input.goalMinutes || input.minutes || 30, 1, 1440, T('目标分钟')), reservationMinutes: number(input.reservationMinutes || 15, 1, 1440, T('预约窗口')), pinned: !!input.pinned,
      trigger: text(input.trigger || T('写下本次目标，戴上耳机'), 120, T('启动标志')), defaultTask: String(input.defaultTask || '').slice(0, 160),
      description: String(input.description || '').slice(0, 300), color: COLORS.includes(input.color) ? input.color : 'jade',
      auxiliarySignal: text(input.auxiliarySignal || T('点击预约按钮'), 120, T('预约信号')), auxiliaryCondition: text(input.auxiliaryFollowMain !== false ? input.trigger || T('写下本次目标，戴上耳机') : input.auxiliaryCondition, 300, T('预约完成条件')), auxiliaryFollowMain: input.auxiliaryFollowMain !== false,
      secondarySignal: '', secondaryMinutes: 0, durationless: !!input.durationless, minimumMinutes: number(input.minimumMinutes || 0, 0, 1440, T('最低投入')), requireEarlyRule: !!input.requireEarlyRule,
      baseChainId: input.baseChainId || null, successorId: null, aux: counter(), rules: [], createdAt: now, archived: false }, counter());
    c.role = input.role === 'reservation' ? 'reservation' : 'focus';
    c.icon = typeof input.icon === 'string' ? input.icon.slice(0, 40) : '';
    if (c.role === 'reservation') { if (state && !hasCategory(state, c.kind)) c.kind = categories(state)[0].id; c.tier = 'ordinary'; c.baseChainId = null; c.auxiliaryFollowMain = true; return c; }
    need(TIERS[c.tier] && (state ? hasCategory(state, c.kind) : KINDS[c.kind]), T('链条类型或任务分类无效'));
    c.rules.push({ id: uid(), scope: 'focus', behavior: T('必要的饮水或如厕'), condition: T('仅限必要的生理需要，回来后继续任务；暂停期间不计入实际投入'), pause: true, cycle: 1, createdAt: now });
    return c;
  }
  function initial(now = Date.now()) {
    return normalize({ schema: 2, revision: 0, createdAt: now, chains: [
      makeChain({ name: T('日常专注'), tier: 'ordinary', kind: 'study', goalMinutes: 30, color: 'jade' }, now),
      makeChain({ name: T('深度研究'), tier: 'elite', kind: 'study', goalMinutes: 60, color: 'blue' }, now),
      makeChain({ name: T('侦查启动'), tier: 'scout', kind: 'research', goalMinutes: 5, color: 'amber' }, now)
    ], categories: defaultCategories(), nodes: [], events: [], session: null, groupRun: null, settings: { theme: 'light', palette: 'green', eliteFirst: true, chainView: 'list', groupCardView: 'list' } });
  }
  function chainOf(state, chainId) { const c = state.chains.find(c => c.id === chainId); need(c && !c.archived, T('链条不存在或已归档')); return c; }
  function validateChainRelations(state) { state.chains.forEach(c => { const seen = new Set([c.id]); let current = c; while (current.baseChainId) { need(!seen.has(current.baseChainId), T('基础链不能循环引用')); seen.add(current.baseChainId); current = state.chains.find(x => x.id === current.baseChainId); need(current, T('基础链不存在')); } }); }
  function nodeOf(state, nodeId) { const node = state.nodes.find(n => n.id === nodeId); need(node, T('任务节点不存在')); return node; }
  function event(state, type, chain, now, extra = {}) {
    if(!JOURNAL_TYPES.includes(type))return;
    state.events.unshift(Object.assign({ id: uid(), type, at: now, chainId: chain ? chain.id : null, chainName: chain ? chain.name : '', tier: chain ? chain.tier : null, cycle: chain ? chain.cycle : null }, extra));
    need(state.events.length <= 50000, T('记录容量已满，请先备份'));
  }
  function increment(c) { c.streak++; c.total++; c.best = Math.max(c.best, c.streak); }
  function elapsed(session, now = Date.now()) {
    if (!session || session.phase === 'reserved') return 0;
    return Math.max(0, session.elapsedMs + (session.phase === 'running' ? Math.max(0, now - session.segmentStartedAt) : 0));
  }
  function requiredMs(session) { if (session.durationless) return (session.minimumMinutes || 0) * MINUTE; const goal = session.goalMinutes; return (goal <= EARLY_MINUTES ? goal : goal - EARLY_MINUTES) * MINUTE; }
  function canComplete(session, now = Date.now()) { return !!session && session.phase !== 'reserved' && elapsed(session, now) >= requiredMs(session); }
  function earliestAt(session, now = Date.now()) { return !session || session.phase !== 'running' ? null : now + Math.max(0, requiredMs(session) - elapsed(session, now)); }
  function reservationDeadline(reservation) { return reservation && Number.isFinite(reservation.deadline) ? reservation.deadline + RESERVATION_GRACE_MINUTES * MINUTE : null; }
  function reservationOverdue(reservation, now = Date.now()) { const deadline = reservationDeadline(reservation); return deadline != null && now > deadline; }
  function reservationInGrace(reservation, now = Date.now()) { return !!reservation && now > reservation.deadline && !reservationOverdue(reservation, now); }
  function overdue(session, now = Date.now()) { return !!session && session.phase === 'reserved' && reservationOverdue(session, now); }
  function ruleCase(behavior, condition) {
    const title = String(behavior || '').trim(), detail = String(condition || '').trim();
    return JSON.stringify([title, detail === title ? '' : detail]);
  }
  function latestRules(chain, scope) {
    const latest = new Map();
    // Older versions appended a copy when a rule was enabled again. Keep the
    // last definition and its stop state, and retain the original rule records.
    for (const rule of chain.rules) {
      if (rule.scope === scope) latest.set(ruleCase(rule.behavior, rule.condition), rule);
    }
    return [...latest.values()];
  }
  function currentRules(chain, scope = 'focus') {
    const cycle = scope === 'reservation' ? chain.aux.cycle : chain.cycle;
    return latestRules(chain, scope).filter(rule => !rule.archived)
      .sort((a,b) => Number(b.cycle === cycle) - Number(a.cycle === cycle) || b.cycle - a.cycle);
  }
  function archivedRules(chain, scope = 'focus') { return latestRules(chain, scope).filter(rule => rule.archived); }
  function chainLineage(state, chain, requireActive = false) {
    const lineage = [chain], seen = new Set([chain.id]);
    let current = chain;
    while (current.baseChainId) {
      const id = current.baseChainId;
      need(!seen.has(id), T('基础链不能循环引用'));
      current = state.chains.find(candidate => candidate.id === id);
      need(current && (!requireActive || !current.archived), T('基础链已归档或不存在，请先调整链条关系'));
      lineage.push(current);
      seen.add(id);
    }
    return lineage;
  }
  function launchTrigger(state, chain) { return chainLineage(state, chain).at(-1).trigger; }
  function reservationCondition(state, chain) {
    return chain.auxiliaryFollowMain ? launchTrigger(state, chain) : chain.auxiliaryCondition;
  }
  function effectiveRules(state, chain, scope = 'focus', requireActive = false) {
    if (scope !== 'focus') return currentRules(chain, scope);
    return chainLineage(state, chain, requireActive).flatMap(owner => currentRules(owner, scope));
  }
  function ruleCondition(value, scope, actionType) {
    return scope === 'reservation' || actionType === 'pause'
      ? optionalText(value, 300, T('适用条件'))
      : text(value, 300, T('适用条件'));
  }
  function addRule(state, chain, input, now) {
    const scope = input.scope === 'reservation' ? 'reservation' : 'focus';
    const actionType = scope === 'reservation' ? 'reservation' : input.actionType === 'early' ? 'early' : input.pause ? 'pause' : 'allow';
    const behavior = text(input.behavior, 120, T('行为描述'));
    const condition = ruleCondition(input.condition, scope, actionType);
    const existing = currentRules(chain, scope).find(r => ruleCase(r.behavior, r.condition) === ruleCase(behavior, condition));
    if (existing) {
      need(existing.actionType === actionType, T('已有相同行为和条件的判例，请在判例管理中编辑它的作用'));
      return existing;
    }
    const rule = { id: uid(), scope, behavior, condition, actionType, usageCount: 0, pause: actionType === 'pause', cycle: scope === 'focus' ? chain.cycle : chain.aux.cycle, createdAt: now };
    chain.rules.push(rule); event(state, 'rule_added', chain, now, { scope, behavior, condition }); return rule;
  }
  function children(state, parentId, includeArchived = false) { return state.nodes.filter(n => n.parentId === parentId && (includeArchived || !n.archived)).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt); }
  function depthOf(state, nodeId) { let depth = 0, id = nodeId; const seen = new Set(); while (id != null) { need(!seen.has(id), T('任务层级不能循环')); seen.add(id); const n = nodeOf(state, id); depth++; id = n.parentId; need(depth <= 8, T('任务层级最多8层')); } return depth; }
  function descendants(state, nodeId) { const result = [], queue = [nodeId], seen = new Set(); while (queue.length) { const id = queue.shift(); need(!seen.has(id), T('任务层级不能循环')); seen.add(id); result.push(id); children(state, id, true).forEach(n => queue.push(n.id)); } return result; }
  function nodePath(state, nodeId) { const path = []; let id = nodeId; const seen = new Set(); while (id != null) { need(!seen.has(id), T('任务层级不能循环')); seen.add(id); const n = nodeOf(state, id); path.unshift(n.name); id = n.parentId; } return path; }
  function flatten(state, rootId, {includeArchived=false}={}) {
    const root = nodeOf(state, rootId); need((!root.archived || includeArchived) && root.nodeType === 'group', T('请选择可用的任务群或任务组')); const queue = [],occurrences=new Map();
    function walk(node) {
      if (node.archived && !(includeArchived && root.archived && node.archivedBy===root.archivedBy)) return;
      for (let i = 0; i < node.repeat; i++) {
        if (node.nodeType === 'group') children(state, node.id, includeArchived).forEach(walk);
        else { const c = includeArchived?state.chains.find(c=>c.id===node.chainId):chainOf(state, node.chainId);need(c,T('任务使用的链条不存在'));const i=(occurrences.get(node.id)||0)+1;occurrences.set(node.id,i);queue.push({ key:node.id+':'+i,nodeId: node.id, chainId: c.id, task: node.name, kind: node.kind || c.kind, goalMinutes: node.goalMinutes || c.goalMinutes, durationless: !!c.durationless, minimumMinutes: c.minimumMinutes || 0, path: nodePath(state, node.id) }); need(queue.length <= 500, T('单次排程最多500个单元，请拆分执行')); }
      }
    }
    walk(root); need(queue.length > 0, T('这个任务群没有单元，请先添加单元')); return queue;
  }
  function mutableTree(state) { need(!state.groupRun && !state.groupReservation, T('请先结束任务群排程或预约，再调整层级')); }
  const stepSignature=q=>checksum([q.nodeId,q.chainId,q.kind,q.goalMinutes,q.durationless,q.minimumMinutes]);
  function checkpointGroup(state,r,now){
    if(!Array.isArray(state.groupProgress))return;
    const group=state.nodes.find(n=>n.id===r.rootId);if(!group)return;
    const p={rootId:r.rootId,runId:r.id,cycle:group.cycle,nextKey:r.queue[r.index].key,completedKeys:[...r.completedKeys],steps:r.queue.map(q=>({key:q.key,signature:stepSignature(q)})),startedAt:r.startedAt,deadline:r.deadline||null,pendingStep:!!r.pendingStep,updatedAt:now};
    state.groupProgress=state.groupProgress.filter(p=>p.rootId!==r.rootId);state.groupProgress.push(p);
  }
  function rememberedGroup(state,group,queue){
    const p=(state.groupProgress||[]).find(p=>p.rootId===group.id&&p.cycle===group.cycle);
    const closed=runId=>state.events.some(e=>['group_complete','group_failed'].includes(e.type)&&e.groupRunId===runId);
    if(p&&!closed(p.runId)){
      const valid=new Set(queue.filter(q=>p.steps.some(s=>s.key===q.key&&s.signature===stepSignature(q))).map(q=>q.key)),done=new Set(p.completedKeys.filter(k=>valid.has(k)));
      state.events.filter(e=>e.groupRunId===p.runId&&e.type==='focus_success'&&valid.has(e.stepKey)).forEach(e=>done.add(e.stepKey));
      if(done.size<queue.length||p.pendingStep){const next=queue.find(q=>q.key===p.nextKey&&!done.has(q.key))||queue.find(q=>!done.has(q.key));return {...p,nextKey:p.pendingStep?p.nextKey:next.key,completedKeys:[...done]};}
      return null;
    }
    // Older releases did not keep a cursor. Recover the latest unfinished run from its task records.
    const ids=new Set(queue.map(q=>q.nodeId)),latest=state.events.find(e=>e.groupRunId&&(!e.groupId||e.groupId===group.id)&&ids.has(e.nodeId)&&['focus_success','focus_failed'].includes(e.type));if(!latest)return null;
    if(state.events.some(e=>['group_complete','group_failed','contract_changed'].includes(e.type)&&e.groupId===group.id&&(e.groupRunId===latest.groupRunId||e.at>=latest.at)))return null;
    const rows=state.events.filter(e=>e.groupRunId===latest.groupRunId&&e.type==='focus_success').slice().sort((a,b)=>a.at-b.at),done=new Set();
    rows.forEach(e=>{const q=queue.find(q=>q.nodeId===e.nodeId&&!done.has(q.key));if(q)done.add(q.key);});if(done.size===queue.length)return null;
    const next=queue.find(q=>!done.has(q.key));return {runId:latest.groupRunId,completedKeys:[...done],nextKey:next.key,startedAt:Math.min(...state.events.filter(e=>e.groupRunId===latest.groupRunId).map(e=>e.startedAt||e.at)),deadline:null};
  }
  function advanceGroup(state,now){
    const r=state.groupRun,done=new Set(r.completedKeys);if(done.size===r.queue.length){
      const group=nodeOf(state,r.rootId);increment(group);event(state,'group_complete',null,now,{groupId:group.id,groupName:group.name,groupRunId:r.id,sequence:group.streak,cycle:group.cycle,units:r.queue.length,startedAt:state.session&&Number.isFinite(state.session.startedAt)?state.session.startedAt:now,autoArchived:!!group.oneTime,elapsedMs:state.events.filter(e=>e.groupRunId===r.id).reduce((n,e)=>n+creditedMs(e),0)});
      state.groupProgress=state.groupProgress.filter(p=>p.rootId!==r.rootId);state.groupRun=null;
      if(group.oneTime)archiveNodeBranch(state,group.id);
      P.onEvent(state,'group_cycle_completed',group.id,now);return;
    }
    const after=r.queue.findIndex((q,i)=>i>r.index&&!done.has(q.key));r.index=after>=0?after:r.queue.findIndex(q=>!done.has(q.key));checkpointGroup(state,r,now);
  }
  function archiveNodeBranch(state,nodeId){
    descendants(state,nodeId).forEach(id=>{const item=nodeOf(state,id);if(!item.archived){item.archived=true;item.archivedBy=nodeId;}});
  }
  function moveNode(state, n, parentId) {
    const branch = descendants(state, n.id);
    need(parentId == null || !branch.includes(parentId), T('不能移到自己或自己的下级'));
    if (parentId == null) need(n.nodeType === 'group', T('单元必须放在组中'));
    else { const parent = nodeOf(state, parentId); need(!parent.archived && parent.nodeType === 'group', T('上级必须是可用任务群或任务组')); }
    const relativeDepth = Math.max(...branch.map(id => depthOf(state, id))) - depthOf(state, n.id) + 1;
    need((parentId == null ? 0 : depthOf(state, parentId)) + relativeDepth <= 8, T('任务层级最多8层'));
    if (n.parentId !== parentId) { n.parentId = parentId; n.order = children(state, parentId, true).reduce((v, x) => Math.max(v, x.order + 1), 0); }
  }
  function chainLocked(state, id) { const depends = source => { let c = state.chains.find(c => c.id === source), seen = new Set(); while (c && !seen.has(c.id)) { if (c.id === id) return true; seen.add(c.id); c = state.chains.find(x => x.id === c.baseChainId); } return false; }; return (state.session && (depends(state.session.chainId) || state.session.reservationChainId === id)) || (state.groupRun && state.groupRun.queue.slice(state.groupRun.index).some(q => depends(q.chainId))); }
  function prepare(state, input, now) {
    need(!state.session && !state.groupReservation, T('请先结束当前任务或预约')); const chain = chainOf(state, input.chainId); let step = null;
    if (state.groupRun) { need(!state.groupRun.pendingStep && (!state.groupRun.deadline || now <= state.groupRun.deadline), T('任务群时限已到，请先判定或延长')); need(input.groupRunId === state.groupRun.id, T('请从当前任务群继续，或先结束排程')); step = state.groupRun.queue[state.groupRun.index]; need(step.chainId === chain.id, T('请按当前单元顺序执行')); }
    const goalMinutes = number(step ? step.goalMinutes : input.goalMinutes || chain.goalMinutes, 1, 1440, T('目标分钟'));
    const kind = step ? step.kind : input.kind || chain.kind; need(hasCategory(state, kind), T('任务分类无效'));
    const lineage = chainLineage(state, chain, true), startTrigger = lineage.at(-1).trigger;
    const booking = input.reservationChainId && input.reservationChainId !== chain.id ? chainOf(state, input.reservationChainId) : chain;
    need(!isReservation(chain), T('请选择一条专注链开始专注'));
    need(booking === chain || isReservation(booking), T('预约链无效'));
    const reservationMinutes = number(input.reservationMinutes == null ? booking.reservationMinutes : input.reservationMinutes, 1, 1440, T('预约分钟'));
    return { id: uid(), chainId: chain.id, task: text(input.task || (step ? step.task : chain.defaultTask) || chain.name, 160, T('本次任务')),
      startTrigger, inheritedTriggers: lineage.slice(1).map(owner => ({ chain: owner.name, trigger: owner.trigger })),
      kind, goalMinutes, durationless: chain.durationless, minimumMinutes: chain.minimumMinutes, phase: 'reserved', reservedAt: now, reservationMinutes, deadline: now + reservationMinutes * MINUTE,
      reservationChainId: booking.id, auxiliarySignal: booking.auxiliarySignal, auxiliaryCondition: booking !== chain || chain.auxiliaryFollowMain ? startTrigger : chain.auxiliaryCondition,
      elapsedMs: 0, segmentStartedAt: null, startedAt: null, groupRunId: state.groupRun ? state.groupRun.id : null,
      nodeId: step ? step.nodeId : null, groupPath: step ? step.path : [] };
  }
  function bookingOf(state, s) { return chainOf(state, s.reservationChainId || s.chainId); }
  function startReserved(state, now, allowOverdue) {
    const s = state.session; need(s && s.phase === 'reserved', T('没有等待启动的预约')); const c = bookingOf(state, s);
    need(!overdue(s, now) || allowOverdue, T('预约已逾期，请先判定')); increment(c.aux);
    event(state, 'reservation_success', c, now, { sequence: c.aux.streak, auxCycle: c.aux.cycle, task: s.task, byException: !!allowOverdue, focusChainId: s.chainId });
    s.phase = 'running'; s.startedAt = now; s.segmentStartedAt = now; s.reservedVia = c.id;
  }
  function finish(state, success, action, now) {
    const s = state.session; need(s && s.phase !== 'reserved', T('当前没有主任务')); const c = chainOf(state, s.chainId);
    if (success) need(canComplete(s, now), T`目标${s.goalMinutes}分钟，至少完成${requiredMs(s) / MINUTE}分钟后才能成功结束`);
    const ms = elapsed(s, now);
    if (success && !s.durationless && ms < s.goalMinutes * MINUTE && c.requireEarlyRule) {
      const rule = effectiveRules(state, c).find(r => r.id === action.ruleId && r.actionType === 'early'); need(rule, T('提前完成需要选择有效的提前完成判例')); rule.usageCount++; event(state, 'rule_used', c, now, { ruleId: rule.id, behavior: rule.behavior, scope: 'focus', actionType: 'early', task: s.task });
    }
    const extra = { task: s.task, kind: s.kind, kindName: categoryName(state, s.kind), elapsedMs: ms, minutes: ms / MINUTE, goalMinutes: s.goalMinutes, durationless: !!s.durationless, minimumMinutes: s.minimumMinutes || 0, startedAt: s.startedAt, groupRunId: s.groupRunId, groupId:state.groupRun?state.groupRun.rootId:null,groupName:state.groupRun?state.groupRun.name:'',stepKey:state.groupRun?state.groupRun.queue[state.groupRun.index].key:null,nodeId: s.nodeId, groupPath: s.groupPath, note: String(action.note || '').slice(0, 600) };
    if (s.reservedVia) { extra.reservationChainId = s.reservedVia; extra.reservedAt = s.reservedAt; }
    if (success) { increment(c); extra.sequence = c.streak; event(state, 'focus_success', c, now, extra); }
    else { extra.reason = optionalText(action.reason, 300, T('失败原因')); extra.previousStreak = c.streak; event(state, 'focus_failed', c, now, extra); c.streak = 0; c.cycle++; }
    if (success && state.groupRun && state.groupRun.id === s.groupRunId) {
      const r=state.groupRun;if(!r.completedKeys.includes(r.queue[r.index].key))r.completedKeys.push(r.queue[r.index].key);
      if (state.groupRun.deadline && now > state.groupRun.deadline) state.groupRun.pendingStep = true;
      else advanceGroup(state,now);
    }
    if(state.groupRun)checkpointGroup(state,state.groupRun,now);
    state.session = null; P.onEvent(state, success ? 'task_completed' : 'task_interrupted', c.id, now);
  }
  function beginGroup(state, group, now) {
    const queue = flatten(state, group.id),p=rememberedGroup(state,group,queue),done=p?p.completedKeys:[],next=p?queue.findIndex(q=>q.key===p.nextKey):-1,first=queue.findIndex(q=>!done.includes(q.key));
    state.groupRun = { id:p?p.runId:uid(), rootId: group.id, name: group.name, index:next>=0?next:Math.max(0,first), completedKeys:done,queue, startedAt:p?p.startedAt:now, deadline:p&&p.deadline?p.deadline:group.windowMinutes?(p?p.startedAt:now)+group.windowMinutes*MINUTE:null,...(p&&p.pendingStep?{pendingStep:true}:{}) };
    checkpointGroup(state,state.groupRun,now);
  }
  function startGroupReserved(state, now, allow) {
    const r = state.groupReservation; need(r, T('没有等待启动的任务群预约')); need(!reservationOverdue(r, now) || allow, T('任务群预约已逾期，请先判定'));
    const group = nodeOf(state, r.nodeId); state.groupReservation = null; beginGroup(state, group, now);
    const q = state.groupRun.queue[state.groupRun.index]; state.session = prepare(state, { chainId: q.chainId, groupRunId: state.groupRun.id }, now); state.session.phase = 'running'; state.session.startedAt = now; state.session.segmentStartedAt = now;
    increment(group.aux); event(state, 'group_reservation_success', null, now, { groupId: group.id, groupName: group.name, sequence: group.aux.streak, task: q.task, signal: r.signal, condition: r.condition, byException: !!allow });
  }
  function apply(original, action, now = Date.now()) {
    need(Number.isFinite(now), T('时间无效')); const state = normalize(clone(original));P.refreshRuntime(state,now); if (!state.categories) state.categories = defaultCategories(); let c, n; const s = state.session;if(s)state.settings.lastChainId=s.chainId;
    if (typeof action.type === 'string' && action.type.startsWith('policy_')) { P.apply(state, action, now); if (state.session) state.settings.lastChainId = state.session.chainId; state.revision++; return state; }
    switch (action.type) {
      case 'create_chain': {
        c = makeChain(Object.assign({}, action, { kind: inputKind(state, action) }), now, state);
        state.chains.push(c);
        if (c.tier === 'elite') appointElite(state, c, now);
        event(state, 'chain_created', c, now);
        break;
      }
      case 'edit_chain': {
        c = chainOf(state, action.chainId); need(!chainLocked(state, c.id), T('执行中或排程中的链不能修改')); const next = makeChain(Object.assign({}, isReservation(c) ? { kind: c.kind, goalMinutes: c.goalMinutes, trigger: c.trigger } : {}, action, { kind: isReservation(c) ? c.kind : inputKind(state, action), role: isReservation(c) ? 'reservation' : 'focus' }), now, state);
        if (isReservation(c)) {
          const changed = next.reservationMinutes !== c.reservationMinutes || next.auxiliarySignal !== c.auxiliarySignal;
          if (changed) { need(action.confirmNewCycle, T('修改承诺将开启对应主链或辅助链的新轮，请确认')); event(state, 'contract_changed', c, now, { previousStreak: c.aux.streak, scope: 'reservation' }); c.aux.streak = 0; c.aux.cycle++; }
          ['name', 'reservationMinutes', 'auxiliarySignal', 'description', 'color', 'icon'].forEach(key => c[key] = next[key]); break;
        }
        const mainChange = ['goalMinutes', 'trigger', 'durationless', 'minimumMinutes', 'requireEarlyRule', 'baseChainId'].some(key => next[key] !== c[key]);
        const auxChange = c.role !== 'focus' && (['reservationMinutes', 'auxiliarySignal', 'auxiliaryFollowMain'].some(key => next[key] !== c[key]) ||
          reservationCondition(state, {...next, id: c.id}) !== reservationCondition(state, c));
        if (mainChange || auxChange) { need(action.confirmNewCycle, T('修改承诺将开启对应主链或辅助链的新轮，请确认')); event(state, 'contract_changed', c, now, { previousStreak: c.streak, scope: mainChange && auxChange ? 'both' : mainChange ? 'focus' : 'reservation' }); if (mainChange) { c.streak = 0; c.cycle++; } if (auxChange) { c.aux.streak = 0; c.aux.cycle++; } }
        if (next.tier === 'elite' && c.tier !== 'elite') appointElite(state, c, now);
        ['name', 'tier', 'kind', 'goalMinutes', 'reservationMinutes', 'trigger', 'defaultTask', 'description', 'color', 'auxiliarySignal', 'auxiliaryCondition', 'auxiliaryFollowMain', 'durationless', 'minimumMinutes', 'requireEarlyRule', 'baseChainId'].forEach(key => c[key] = next[key]); if (action.icon != null) c.icon = next.icon; break;
      }
      case 'archive_chain': c = chainOf(state, action.chainId); need(!chainLocked(state, c.id), T('执行中或排程中的链不能归档')); c.archived = true; event(state, 'chain_archived', c, now); break;
      case 'restore_chain': c = state.chains.find(c => c.id === action.chainId); need(c, T('链条不存在')); c.archived = false; event(state, 'chain_restored', c, now); break;
      case 'promote': {
        c = chainOf(state, action.chainId);
        need(!chainLocked(state, c.id), T('请在当前任务和排程结束后继任'));
        need(c.tier !== 'elite', T('已经是精锐链')); need(!isReservation(c), T('预约链没有精锐等级'));
        appointElite(state, c, now);
        event(state, 'promoted', c, now);
        break;
      }
      case 'pin_chain': c = chainOf(state, action.chainId); c.pinned = !!action.pinned; break;
      case 'create_category': newCategory(state, action.name); break;
      case 'edit_category': {
        const category = state.categories.find(x => x.id === action.categoryId); need(category, T('分类不存在'));
        const name = text(action.name, 20, T('分类名称')); need(!state.categories.some(x => x.id !== category.id && x.name.toLocaleLowerCase() === name.toLocaleLowerCase()), T('这个分类名称已存在'));
        state.events.forEach(e => { if (e.kind && !e.kindName) e.kindName = categoryName(state, e.kind); }); category.name = name; break;
      }
      case 'archive_category': {
        const category = state.categories.find(x => x.id === action.categoryId); need(category, T('分类不存在'));
        if (action.archived) need(state.categories.filter(x => !x.archived).length > 1, T('至少保留一个可选分类'));
        category.archived = !!action.archived; break;
      }
      case 'reserve': state.session = prepare(state, action, now); c = chainOf(state, action.chainId); event(state, 'reserved', c, now, { task: state.session.task, deadline: state.session.deadline }); break;
      case 'start_direct': state.session = prepare(state, action, now); state.session.phase = 'running'; state.session.startedAt = now; state.session.segmentStartedAt = now; break;
      case 'start_reserved': startReserved(state, now, false); break;
      case 'cancel_reservation': {
        need(state.settings.allowReservationCancel, T('已关闭取消预约，可在设置中开启'));
        const reservation = state.groupReservation || (s?.phase === 'reserved' ? s : null);
        need(reservation && reservation.id === action.reservationId, T('预约已变更，请刷新后再操作'));
        need(!reservationOverdue(reservation, now), T('预约缓冲已结束，请先判定'));
        if (state.groupReservation) state.groupReservation = null;
        else state.session = null;
        break;
      }
      case 'judge_reservation': {
        need(s && s.phase === 'reserved', T('当前没有预约')); c = bookingOf(state, s);
        if (action.allow) { need(overdue(s, now), T('预约未逾期，可以直接开始')); const r = action.ruleId ? currentRules(c, 'reservation').find(r => r.id === action.ruleId) : addRule(state, c, Object.assign({}, action, { scope: 'reservation' }), now); need(r, T('请选择有效的辅助链判例')); r.usageCount++; event(state, 'rule_used', c, now, { ruleId: r.id, behavior: r.behavior, scope: 'reservation', task: s.task }); startReserved(state, now, true); }
        else { event(state, 'reservation_failed', c, now, { task: s.task, focusChainId: s.chainId, previousStreak: c.aux.streak, reason: optionalText(action.reason, 300, T('失约原因')) }); c.aux.streak = 0; c.aux.cycle++; state.session = null; } break;
      }
      case 'pause': {
        need(s && s.phase === 'running', T('当前没有可暂停的任务')); c = chainOf(state, s.chainId);
        const r = effectiveRules(state, c).find(r => r.id === action.ruleId && r.pause); need(r, T('暂停需要有效的允许暂停判例'));
        s.elapsedMs = elapsed(s, now); s.phase = 'paused'; s.segmentStartedAt = null; s.pauseRuleId = r.id; r.usageCount++; event(state, 'paused', c, now, { ruleId: r.id, behavior: r.behavior, task: s.task }); break;
      }
      case 'resume': need(s && s.phase === 'paused', T('任务没有暂停')); s.phase = 'running'; s.segmentStartedAt = now; delete s.pauseRuleId; break;
      case 'allow_interruption': {
        need(s && s.phase !== 'reserved', T('当前没有主任务')); c = chainOf(state, s.chainId); const rule = addRule(state, c, Object.assign({}, action, { scope: 'focus' }), now);
        if (rule.pause && s.phase === 'running') { s.elapsedMs = elapsed(s, now); s.phase = 'paused'; s.segmentStartedAt = null; s.pauseRuleId = rule.id; } break;
      }
      case 'add_rule': c = chainOf(state, action.chainId); addRule(state, c, action, now); break;
      case 'edit_rule': {
        c = chainOf(state, action.chainId); const r = c.rules.find(r => r.id === action.ruleId); need(r, T('判例已不存在'));
        need(currentRules(c, r.scope).includes(r), T('请先在判例列表中启用该判例'));
        const previous = clone(r);
        const behavior = text(action.behavior, 120, T('允许行为'));
        const actionType = r.scope === 'reservation' ? 'reservation' : ['pause', 'early', 'allow'].includes(action.actionType) ? action.actionType : r.actionType;
        const condition = ruleCondition(action.condition, r.scope, actionType);
        const oldCase = ruleCase(r.behavior, r.condition), newCase = ruleCase(behavior, condition);
        if (oldCase !== newCase) {
          need(!latestRules(c, r.scope).some(other => other !== r && ruleCase(other.behavior, other.condition) === newCase), T('已有相同情形的判例，请编辑已有判例'));
          for (const other of c.rules) {
            if (other !== r && other.scope === r.scope && ruleCase(other.behavior, other.condition) === oldCase) other.archived = true;
          }
        }
        Object.assign(r, {behavior, condition, actionType, pause:actionType === 'pause', updatedAt:now});
        event(state, 'rule_edited', c, now, { ruleId: r.id, behavior: r.behavior, condition: r.condition, scope: r.scope, previous }); break;
      }
      case 'delete_rule':
      case 'archive_rule': {
        c = chainOf(state, action.chainId);
        const r = c.rules.find(rule => rule.id === action.ruleId);
        need(r && latestRules(c, r.scope).includes(r), T('判例已变化，请刷新列表'));
        if (action.type === 'delete_rule') {
          const key = ruleCase(r.behavior, r.condition);
          c.rules = c.rules.filter(rule => rule.scope !== r.scope || ruleCase(rule.behavior, rule.condition) !== key);
          break;
        }
        r.archived = action.archived !== false;
        event(state, 'rule_edited', c, now, {ruleId:r.id, behavior:r.behavior, scope:r.scope, archived:r.archived});
        break;
      }
      case 'complete_focus': finish(state, true, action, now); break;
      case 'fail_focus': finish(state, false, action, now); break;
      case 'create_node': {
        mutableTree(state); const parentId = action.parentId || null; const type = action.nodeType || 'group'; need(['group', 'unit'].includes(type), T('节点类型无效'));
        if (parentId != null) { const parent = nodeOf(state, parentId); need(!parent.archived && parent.nodeType === 'group', T('上级必须是可用任务群或任务组')); need(depthOf(state, parentId) < 8, T('任务层级最多8层')); }
        else need(type === 'group', T('单元需要放在任务群或子组中'));
        n = { id: uid(), parentId, nodeType: type, name: text(action.name, 80, type === 'group' ? T('任务群名称') : T('单元名称')), repeat: number(action.repeat || 1, 1, 20, T('重复次数')), order: children(state, parentId, true).reduce((v, x) => Math.max(v, x.order + 1), 0), archived: false, createdAt: now };
        if (type === 'group') { need(action.oneTime == null || typeof action.oneTime === 'boolean',T('任务群类型无效')); n.oneTime=!!action.oneTime; }
        if (type === 'unit') { c = chainOf(state, action.chainId); n.chainId = c.id; n.kind = inputKind(state, action) || c.kind; need(hasCategory(state, n.kind), T('任务分类无效')); n.goalMinutes = number(action.goalMinutes || c.goalMinutes, 1, 1440, T('目标分钟')); }
        state.nodes.push(n); break;
      }
      case 'edit_node': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(!n.archived, T('请先恢复节点')); n.name = text(action.name, 80, T('节点名称')); n.repeat = number(action.repeat || 1, 1, 20, T('重复次数'));
        if (Object.prototype.hasOwnProperty.call(action, 'parentId')) moveNode(state, n, action.parentId || null);
        if (n.nodeType === 'group' && action.oneTime != null) { need(typeof action.oneTime==='boolean',T('任务群类型无效'));n.oneTime=action.oneTime; }
        if (n.nodeType === 'unit') { c = chainOf(state, action.chainId); n.chainId = c.id; n.kind = inputKind(state, action) || c.kind; need(hasCategory(state, n.kind), T('任务分类无效')); n.goalMinutes = number(action.goalMinutes || c.goalMinutes, 1, 1440, T('目标分钟')); } break;
      }
      case 'move_node': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(!n.archived, T('请先恢复节点'));
        moveNode(state, n, action.parentId || null);
        n.order = children(state, n.parentId, true).reduce((v, x) => Math.max(v, x.order + 1), 0); break;
      }
      case 'place_node': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(!n.archived, T('请先恢复节点'));
        const siblings = children(state, n.parentId).filter(x => x.id !== n.id);
        const index = action.beforeId == null ? siblings.length : siblings.findIndex(x => x.id === action.beforeId);
        need(index >= 0, T('只能拖动到同一个组里的位置'));
        siblings.splice(index, 0, n); siblings.forEach((x, i) => x.order = i); break;
      }
      case 'reorder_node': {
        mutableTree(state); n = nodeOf(state, action.nodeId); const siblings = children(state, n.parentId); const index = siblings.findIndex(x => x.id === n.id), to = index + Number(action.direction);
        need([1, -1].includes(Number(action.direction)) && index >= 0 && to >= 0 && to < siblings.length, T('已经到达边界'));
        [siblings[index], siblings[to]] = [siblings[to], siblings[index]]; siblings.forEach((x, i) => x.order = i); break;
      }
      case 'archive_node': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(!n.archived, T('节点已经归档'));
        archiveNodeBranch(state, n.id); break;
      }
      case 'restore_node': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(n.archived, T('节点未归档'));
        if (n.parentId != null) need(!nodeOf(state, n.parentId).archived, T('请先恢复上级任务群'));
        state.nodes.forEach(item => { if (item.archivedBy === n.id) { item.archived = false; delete item.archivedBy; } }); break;
      }
      case 'begin_group': {
        need(!s && !state.groupRun && !state.groupReservation, T('请先结束当前任务和排程')); n = nodeOf(state, action.nodeId); beginGroup(state, n, now); break;
      }
      case 'seek_group': {
        need(!s&&state.groupRun,T('请先结算当前任务，再选择起点'));const r=state.groupRun;
        need(!r.pendingStep&&(!r.deadline||now<=r.deadline),T('请先处理任务群超时'));
        let index=action.index;
        if(action.nodeId){const ids=new Set(descendants(state,action.nodeId));index=r.queue.findIndex(q=>ids.has(q.nodeId)&&!r.completedKeys.includes(q.key));if(index<0)index=r.queue.findIndex(q=>ids.has(q.nodeId));}
        r.index=number(index,0,r.queue.length-1,T('起点步骤'));checkpointGroup(state,r,now);break;
      }
      case 'configure_group': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(n.nodeType === 'group', T('请选择任务群'));
        const signal = text(action.auxiliarySignal || n.auxiliarySignal, 120, T('群组预约信号')), condition = text(action.auxiliaryCondition || n.auxiliaryCondition, 300, T('群组预约完成条件')), minutes = number(action.reservationMinutes == null ? n.reservationMinutes : action.reservationMinutes, 1, 1440, T('预约分钟'));
        const windowMinutes = number(action.windowMinutes == null ? n.windowMinutes : action.windowMinutes, 0, 43200, T('整组完成窗口')), mainChanged = windowMinutes !== n.windowMinutes;
        const changed = signal !== n.auxiliarySignal || condition !== n.auxiliaryCondition || minutes !== n.reservationMinutes;
        if (changed && n.aux.streak) need(action.confirmNewCycle, T('修改群组预约承诺将开启辅助链新轮，请确认'));
        if (changed) { n.aux.streak = 0; n.aux.cycle++; }
        if (mainChanged) { if (n.streak) need(action.confirmNewCycle, T('修改整组完成窗口将开启群组主链新轮，请确认')); n.streak = 0; n.cycle++; }
        n.auxiliarySignal = signal; n.auxiliaryCondition = condition; n.reservationMinutes = minutes; n.windowMinutes = windowMinutes;
        if(changed||mainChanged)event(state,'contract_changed',null,now,{groupId:n.id,groupName:n.name,cycle:n.cycle,scope:mainChanged?'focus':'reservation'});break;
      }
      case 'reserve_group': {
        need(!s && !state.groupRun && !state.groupReservation, T('请先结算当前任务和排程')); n = nodeOf(state, action.nodeId); flatten(state, n.id);
        const minutes = number(action.reservationMinutes || n.reservationMinutes, 1, 1440, T('预约分钟')); state.groupReservation = { id: uid(), nodeId: n.id, name: n.name, signal: n.auxiliarySignal, condition: n.auxiliaryCondition, reservedAt: now, deadline: now + minutes * MINUTE };
        event(state, 'group_reserved', null, now, { groupId: n.id, groupName: n.name, signal: n.auxiliarySignal, condition: n.auxiliaryCondition, deadline: state.groupReservation.deadline }); break;
      }
      case 'start_reserved_group': startGroupReserved(state, now, false); break;
      case 'judge_group_reservation': {
        const r = state.groupReservation; need(r, T('当前没有任务群预约')); n = nodeOf(state, r.nodeId);
        if (action.allow) {
          need(reservationOverdue(r, now), T('预约尚未逾期，可直接开始'));
          const rule = addRule(state, n, {...action, scope:'reservation'}, now);
          rule.usageCount++; startGroupReserved(state, now, true);
        } else { event(state, 'group_reservation_failed', null, now, { groupId: n.id, groupName: n.name, reason: optionalText(action.reason, 300, T('失约原因')), previousStreak: n.aux.streak }); n.aux.streak = 0; n.aux.cycle++; state.groupReservation = null; } break;
      }
      case 'fail_group': need(!s && state.groupRun, T('请先结算当前单元')); n = nodeOf(state, state.groupRun.rootId); event(state, 'group_failed', null, now, { groupId: n.id,groupRunId:state.groupRun.id, groupName: n.name, previousStreak: n.streak, units: state.groupRun.index, reason: optionalText(action.reason, 300, T('原因')) }); n.streak = 0; n.cycle++; state.groupProgress=state.groupProgress.filter(p=>p.rootId!==n.id);state.groupRun = null; break;
      case 'extend_group': {
        need(state.groupRun, T('没有当前任务群')); const run = state.groupRun; n = nodeOf(state, run.rootId); need(run.deadline && now > run.deadline, T('当前任务群尚未超时')); run.deadline = now + number(action.minutes, 1, 43200, T('延长分钟')) * MINUTE;
        event(state, 'group_exception', null, now, { groupId: n.id, groupName: n.name, behavior: text(action.behavior, 120, T('例外行为')), condition: text(action.condition, 300, T('适用条件')), deadline: run.deadline });
        if (run.pendingStep) { delete run.pendingStep;advanceGroup(state,now); } break;
      }
      case 'copy_chain': {
        c = chainOf(state, action.chainId); const copied = clone(c); copied.id = uid(); copied.name = (T`${c.name.slice(0, 35)} 副本`).slice(0, 40); copied.createdAt = now; copied.parentGroupId = null;
        if (copied.tier === 'elite') copied.tier = 'ordinary';
        delete copied.eliteAssignedAt;
        if (!action.includeHistory) { Object.assign(copied, counter()); copied.aux = counter(); copied.rules = copied.rules.map(r => Object.assign({}, r, { id: uid(), cycle: 1, usageCount: 0 })); }
        else state.events.filter(e => e.chainId === c.id).slice().reverse().forEach(e => state.events.unshift(Object.assign({}, e, { id: uid(), chainId: copied.id, chainName: copied.name })));
        state.chains.push(copied); event(state, 'chain_created', copied, now, { copiedFrom: c.id }); break;
      }
      case 'import_group_units': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(n.nodeType === 'group' && !n.archived, T('请选择可用任务群')); need(Array.isArray(action.chainIds) && action.chainIds.length > 0, T('请选择任务链')); need(['link', 'copy', 'move'].includes(action.mode), T('请选择关联、复制或移动'));
        [...new Set(action.chainIds)].forEach(id => {
          const original = chainOf(state, id); need(!chainLocked(state, id), T('当前任务正在执行，暂不能移动或复制')); let item = original;
          if (action.mode === 'copy') {
            item = clone(original); item.id = uid(); item.createdAt = now;
            if (item.tier === 'elite') item.tier = 'ordinary';
            delete item.eliteAssignedAt;
            Object.assign(item, counter()); item.aux = counter();
            item.rules = item.rules.map(r => Object.assign({}, r, { id: uid(), cycle: 1, usageCount: 0 }));
            state.chains.push(item);
          }
          else state.nodes.filter(u => u.nodeType === 'unit' && u.chainId === id && original.parentGroupId === u.parentId).forEach(u => u.archived = true);
          if (action.mode !== 'link') item.parentGroupId = n.id;
          state.nodes.push({ id: uid(), parentId: n.id, nodeType: 'unit', name: item.name, chainId: item.id, kind: item.kind, goalMinutes: item.goalMinutes, repeat: 1, order: children(state, n.id, true).length, archived: false, createdAt: now });
        }); break;
      }
      case 'purge_chain': {
        c = state.chains.find(c => c.id === action.chainId); need(c && c.archived && !chainLocked(state, c.id), T('请先归档并结算该链'));
        need(!state.chains.some(x => x.baseChainId === c.id), T('请先取消其他链对它的基础链引用'));
        state.nodes = state.nodes.filter(n => n.nodeType !== 'unit' || n.chainId !== c.id); state.chains = state.chains.filter(x => x.id !== c.id); state.events = state.events.filter(e => e.chainId !== c.id); state.policyLinks = state.policyLinks.filter(l => l.targetId !== c.id); break;
      }
      case 'purge_node': {
        mutableTree(state); n = nodeOf(state, action.nodeId); need(n.archived, T('请先归档节点')); const ids = descendants(state, n.id); state.nodes = state.nodes.filter(x => !ids.includes(x.id)); state.events = state.events.filter(e => !ids.includes(e.groupId)); state.chains.forEach(c => { if (ids.includes(c.parentGroupId)) c.parentGroupId = null; }); state.policyLinks = state.policyLinks.filter(l => !ids.includes(l.targetId)); break;
      }
      case 'reset_task_history': {
        need(!s && !state.groupRun && !state.groupReservation, T('请先结算任务')); state.events = [];
        state.groupProgress=[];
        if (action.resetCounts) { [...state.chains, ...state.nodes.filter(n => n.nodeType === 'group')].forEach(c => { c.rules.forEach(r => { r.cycle = 1; r.usageCount = 0; }); Object.assign(c, counter()); c.aux = counter(); }); } break;
      }
      case 'edit_record': {
        const e = state.events.find(e => e.id === action.recordId); need(e, T('记录已不存在'));
        if (action.task != null) e.task = text(action.task, 160, T('任务名称'));
        if (action.kind != null) { need(hasCategory(state, action.kind), T('任务分类无效')); e.kind = action.kind; e.kindName = categoryName(state, e.kind); }
        if (action.at != null) { const at = Number(action.at); need(Number.isFinite(at) && at >= 0 && at <= 8640000000000000, T('记录时间无效')); if (Number.isFinite(e.startedAt)) e.startedAt += at - e.at; e.at = at; }
        if (action.elapsedMs != null) { const ms = Number(action.elapsedMs); need(e.elapsedMs != null && Number.isFinite(ms) && ms >= 0 && ms <= 1e12, T('累计时间无效')); e.elapsedMs = Math.round(ms); if (e.minutes != null) e.minutes = e.elapsedMs / MINUTE; }
        if (action.note != null) e.note = optionalText(action.note, 600, T('备注'));
        if (action.annotation != null) e.annotation = optionalText(action.annotation, 12000, T('笔记'));
        if (action.favorite != null) { need(typeof action.favorite === 'boolean', T('收藏状态无效')); e.favorite = action.favorite; }
        e.editedAt = now; state.events.sort((a, b) => b.at - a.at || b.id.localeCompare(a.id)); break;
      }
      case 'delete_record': {
        need(state.events.some(e => e.id === action.recordId), T('记录已不存在'));
        state.events = state.events.filter(e => e.id !== action.recordId); break;
      }
      case 'end_group': need(!s, T('请先结算当前单元')); need(state.groupRun, T('没有正在执行的任务群')); checkpointGroup(state,state.groupRun,now);state.groupRun = null; break;
      case 'settings': {
        for (const key of Object.keys(interactionDefaults)) {
          if (action[key] == null) continue;
          need(typeof action[key] === 'boolean', T('操作偏好应为开或关'));
          state.settings[key] = action[key];
        }
        if (action.theme != null) { need(['light', 'dark', 'system'].includes(action.theme), T('主题无效')); state.settings.theme = action.theme; }
        if (action.palette != null) { need(Object.prototype.hasOwnProperty.call(PALETTES, action.palette), T('配色无效')); state.settings.palette = action.palette; }
        if (action.eliteFirst != null) state.settings.eliteFirst = !!action.eliteFirst;
        if (action.chainView != null) { need(['list', 'grid'].includes(action.chainView), T('预览模式无效')); state.settings.chainView = action.chainView; }
        if (action.groupCardView != null) { need(['list', 'grid'].includes(action.groupCardView), T('任务群预览模式无效')); state.settings.groupCardView = action.groupCardView; }
        if (action.levelStyle != null) { need(['realm', 'dan'].includes(action.levelStyle), T('等级风格无效')); state.settings.levelStyle = action.levelStyle; }
        if (action.lastReservationChainId != null) { need(typeof action.lastReservationChainId === 'string' && action.lastReservationChainId.length <= 100, T('预约链编号无效')); if (action.lastReservationChainId) chainOf(state, action.lastReservationChainId); state.settings.lastReservationChainId = action.lastReservationChainId; }
        if (action.lastChainId != null) { need(typeof action.lastChainId === 'string' && action.lastChainId.length <= 100, T('最近链条编号无效')); if (action.lastChainId) chainOf(state, action.lastChainId); state.settings.lastChainId = action.lastChainId; }
        break;
      }
      default: throw new Error(T('不支持的操作'));
    }
    state.groupProgress=state.groupProgress.filter(p=>state.nodes.some(n=>n.id===p.rootId&&!n.archived));normalize(state);if(state.session)state.settings.lastChainId=state.session.chainId;P.refreshRuntime(state,now,true);validateChainRelations(state);state.revision++;return state;
  }
  function queryEvents(state, filter = {}) {
    // A saved completion represents the whole execution, without changing the
    // independent favorite flags of its children. This also expands old saves.
    const savedRunRecords = new Set();
    if (filter.favorite) recordBuckets(state.events).forEach(b => {
      if (b.group && b.records.some(e => e.type === 'group_complete' && e.favorite)) b.records.forEach(e => savedRunRecords.add(e.id));
    });
    return state.events.filter(e => {
      if(filter.journal&&!JOURNAL_TYPES.includes(e.type))return false;
      if (filter.favorite && !e.favorite && !savedRunRecords.has(e.id)) return false;
      if (filter.search && ![e.task, e.chainName, e.groupName, e.note, e.annotation, e.reason].join(' ').toLocaleLowerCase().includes(filter.search.trim().toLocaleLowerCase())) return false;
      if (filter.tier && filter.tier !== 'all' && e.tier !== filter.tier) return false;
      if (filter.chainId && filter.chainId !== 'all' && e.chainId !== filter.chainId) return false;
      if (filter.kind && filter.kind !== 'all' && e.kind !== filter.kind) return false;
      const type = filter.type || 'all';
      if (type === 'focus' && !['focus_success', 'focus_failed'].includes(e.type)) return false;
      if (type === 'success' && e.type !== 'focus_success') return false;
      if (type === 'failed' && !e.type.endsWith('_failed')) return false;
      if (type === 'reservation' && !['reserved', 'reservation_success', 'reservation_failed'].includes(e.type)) return false;
      if (type === 'rule' && !['rule_added', 'rule_edited', 'rule_used', 'paused'].includes(e.type)) return false;
      if (type === 'group' && !e.groupRunId&&!e.groupId&&!e.type.startsWith('group_')) return false;
      if (type === 'cycle' && e.type!=='contract_changed')return false;
      return true;
    });
  }
  function creditedMs(e){return e.type==='focus_success'?(Number.isFinite(e.elapsedMs)?e.elapsedMs:Number(e.minutes||0)*MINUTE):0;}
  function recordBuckets(events){
    const buckets=[],byRun=new Map();
    for(const e of events){if(e.groupRunId){let b=byRun.get(e.groupRunId);if(!b){b={id:e.groupRunId,group:true,name:e.groupName||(e.groupPath||[])[0]||T('任务群'),at:e.at,records:[]};byRun.set(e.groupRunId,b);buckets.push(b);}b.records.push(e);b.at=Math.max(b.at,e.at);}else buckets.push({id:e.id,group:false,at:e.at,records:[e]});}
    for(let i=buckets.length-1;i>=0;i--){const b=buckets[i],e=b.records[0];if(!b.group&&e.type==='group_complete'){const group=[...byRun.values()].find(g=>g.name===e.groupName&&g.records.some(r=>r.type==='focus_success'&&r.at===e.at));if(group){group.records.push(e);group.at=Math.max(group.at,e.at);buckets.splice(i,1);}}}
    for (const b of buckets) if (b.group) b.records.sort((a, b) =>
      Number(['group_complete','group_failed'].includes(a.type)) - Number(['group_complete','group_failed'].includes(b.type)) || a.at - b.at || a.id.localeCompare(b.id));
    return buckets.sort((a,b)=>b.at-a.at);
  }
  function stats(state, filter = {}) { const records = queryEvents(state, Object.assign({}, filter, { type: 'success' })); return { units: records.length, elapsedMs: records.reduce((n, e) => n + creditedMs(e), 0) }; }
  // A session belongs to the day its timer was started, so one that runs past
  // midnight still counts for the evening it began. Everything else uses the
  // moment it happened. Older group completions borrow their last step's start.
  function recordDayAt(e, events = null) {
    let start = ['focus_success', 'focus_failed', 'group_complete'].includes(e.type) ? e.startedAt : null;
    if (!Number.isFinite(start) && e.type === 'group_complete' && e.groupRunId && events) start = (events.find(x => x.type === 'focus_success' && x.groupRunId === e.groupRunId && x.at === e.at) || {}).startedAt;
    return Number.isFinite(start) && start <= e.at ? start : e.at;
  }
  function homeStats(state, now = Date.now()) {
    const day = new Date(now); day.setHours(0, 0, 0, 0);
    const today = queryEvents(state, { type: 'focus' }).filter(e => { const at = recordDayAt(e); return at >= day.getTime() && at <= now; });
    return { todayMs: today.reduce((n, e) => n + creditedMs(e), 0), todayUnits: today.filter(e => e.type === 'focus_success').length,
      totalMs: stats(state).elapsedMs, longest: Math.max(0, ...state.chains.filter(c => !c.archived && !isReservation(c)).map(c => c.streak)) };
  }
  function checksum(value) { let hash = 2166136261; const input = JSON.stringify(value); for (let i = 0; i < input.length; i++) { hash ^= input.charCodeAt(i); hash = Math.imul(hash, 16777619); } return (hash >>> 0).toString(16).padStart(8, '0'); }
  function exportBackup(state, now = Date.now(), files = []) {
    const data = normalize(clone(state)); P.refreshRuntime(data,now);data.session = null; data.groupRun = null; data.groupReservation = null;
    const ids = P.mediaIds(data); need(ids.every(id => files.some(f => f.id === id)), T('请从软件设置导出包含图片的完整备份'));
    data.policyMedia = data.policyMedia.filter(f => ids.includes(f.id)); if (files.length) data.policyMediaFiles = files.filter(f => ids.includes(f.id));
    return JSON.stringify({ format: 'lianxu-backup', version: 3, exportedAt: now, checksum: checksum(data), data }, null, 2);
  }
  function migrateV1(input) {
    const old = legacy.validateState(input, false), migrated = { schema: 2, revision: old.revision, createdAt: old.createdAt, chains: old.chains.map(c => { const item = Object.assign({}, c, { goalMinutes: c.minutes, defaultTask: '' }); delete item.minutes; return item; }), nodes: [], events: old.events.map(e => {
      const item = Object.assign({}, e); if (['focus_success', 'focus_failed'].includes(e.type)) { item.elapsedMs = Math.round(Number(e.minutes || 0) * MINUTE); const c = old.chains.find(c => c.id === e.chainId); item.goalMinutes = c ? c.minutes : 30; } return item;
    }), session: null, groupRun: null, settings: { theme: old.settings.theme } };
    old.groups.forEach((g, i) => { migrated.nodes.push({ id: g.id, nodeType: 'group', name: g.name, parentId: null, order: i, repeat: 1, archived: !!g.archived, archivedBy: g.archived ? g.id : undefined, createdAt: g.createdAt });
      g.steps.forEach((step, j) => { const c = migrated.chains.find(c => c.id === step.chainId); migrated.nodes.push({ id: uid(), nodeType: 'unit', name: c.name, chainId: c.id, kind: c.kind, goalMinutes: c.goalMinutes, parentId: g.id, order: j, repeat: step.repeat, archived: !!g.archived, archivedBy: g.archived ? g.id : undefined, createdAt: g.createdAt }); });
    }); return migrated;
  }
  function validateState(input, keepActive = false) {
    need(input && input.schema === 2 && Array.isArray(input.chains) && Array.isArray(input.nodes) && Array.isArray(input.events), T('数据格式不受支持'));
    input = normalize(clone(input));
    if(input.syncMeta!=null)need(input.syncMeta&&input.syncMeta.schema===1&&/^[a-f0-9]{32}$/.test(input.syncMeta.datasetId)&&['rows','ops','bases','clocks'].every(k=>input.syncMeta[k]&&typeof input.syncMeta[k]==='object'&&!Array.isArray(input.syncMeta[k])),T('同步元数据损坏，请从完整备份恢复'));
    if (!input.categories) input.categories = defaultCategories();
    need(Array.isArray(input.categories) && input.categories.length > 0 && input.categories.length <= 100, T('任务分类损坏'));
    const categoryIds = new Set(), categoryNames = new Set();
    for (const category of input.categories) {
      text(category.id, 100, T('分类编号')); const label = text(category.name, 20, T('分类名称')).toLocaleLowerCase();
      need(!categoryIds.has(category.id) && !categoryNames.has(label) && typeof category.archived === 'boolean', T('分类重复或状态损坏'));
      categoryIds.add(category.id); categoryNames.add(label);
    }
    need(input.categories.some(c => !c.archived), T('至少保留一个可选分类'));
    input.events.forEach(e => { if (e.kind && !e.kindName) e.kindName = categoryName(input, e.kind); });
    need(input.chains.length <= 2000 && input.nodes.length <= 5000 && input.events.length <= 50000, T('数据超过容量限制'));
    const safeId = value => need(typeof value === 'string' && /^[a-zA-Z0-9_-]{1,160}$/.test(value), T('数据编号包含无效字符')); input.categories.forEach(c => safeId(c.id));
    const ids = new Set(), nodeIds = new Set(), eventIds = new Set();
    function validateCounter(c) { need(c && typeof c === 'object', T('计数损坏')); ['streak', 'best', 'total'].forEach(key => number(c[key], 0, 1e8, T('计数'))); number(c.cycle, 1, 1e8, T('轮次')); need(c.best >= c.streak && c.total >= c.streak, T('计数关系损坏')); }
    for (const c of input.chains) {
      text(c.id, 100, T('链条编号')); safeId(c.id); need(!ids.has(c.id), T('链条编号重复')); ids.add(c.id); text(c.name, 40, T('链条名称')); text(c.trigger, 120, T('启动标志'));
      need(TIERS[c.tier] && categoryIds.has(c.kind) && COLORS.includes(c.color), T('链条类型损坏')); number(c.goalMinutes, 1, 1440, T('目标分钟')); number(c.reservationMinutes, 1, 1440, T('预约窗口')); validateCounter(c); validateCounter(c.aux); if (c.pinned == null) c.pinned = false; need(typeof c.pinned === 'boolean', T('置顶状态损坏'));
      need(Array.isArray(c.rules) && c.rules.length <= 5000, T('判例损坏')); const ruleIds = new Set();
      text(c.auxiliarySignal, 120, T('预约信号')); text(c.auxiliaryCondition, 300, T('预约完成条件')); need(typeof c.auxiliaryFollowMain === 'boolean' && typeof c.durationless === 'boolean' && typeof c.requireEarlyRule === 'boolean', T('任务或预约开关损坏')); number(c.minimumMinutes, 0, 1440, T('最低投入'));
      for (const r of c.rules) {
        text(r.id, 100, T('判例编号')); safeId(r.id); need(!ruleIds.has(r.id), T('判例编号重复')); ruleIds.add(r.id);
        text(r.behavior, 120, T('判例行为'));
        need(['focus', 'reservation'].includes(r.scope) && typeof r.pause === 'boolean' && ['pause', 'early', 'allow', 'reservation'].includes(r.actionType), T('判例范围损坏'));
        ruleCondition(r.condition, r.scope, r.actionType);
        number(r.cycle, 1, 1e8, T('判例轮次')); number(r.usageCount, 0, 1e8, T('判例引用次数'));
      }
    }
    for (const n of input.nodes) { text(n.id, 100, T('节点编号')); safeId(n.id); need(!nodeIds.has(n.id), T('节点编号重复')); nodeIds.add(n.id); text(n.name, 80, T('节点名称')); need(['group', 'unit'].includes(n.nodeType), T('节点类型损坏')); number(n.repeat, 1, 20, T('重复次数')); number(n.order, 0, 1e8, T('节点顺序')); need(typeof n.archived === 'boolean', T('节点状态损坏')); }
    for (const n of input.nodes) {
      if (n.parentId != null) { const p = input.nodes.find(p => p.id === n.parentId); need(p && p.nodeType === 'group', T('上级节点不存在或不是组')); } else need(n.nodeType === 'group', T('单元缺少上级组'));
      depthOf(input, n.id);
      if (n.nodeType === 'unit') { need(ids.has(n.chainId) && categoryIds.has(n.kind), T('单元引用或分类损坏')); number(n.goalMinutes, 1, 1440, T('单元目标')); }
      else { need(typeof n.oneTime==='boolean',T('任务群类型损坏')); validateCounter(n); validateCounter(n.aux); text(n.auxiliarySignal, 120, T('群组预约信号')); text(n.auxiliaryCondition, 300, T('群组预约条件')); number(n.reservationMinutes, 1, 1440, T('群组预约分钟')); number(n.windowMinutes, 0, 43200, T('群组完成窗口')); need(Array.isArray(n.rules), T('群组判例无效')); }
    }
    validateChainRelations(input);
    need(Array.isArray(input.groupProgress)&&input.groupProgress.length<=5000,T('任务群进度损坏'));
    const progressIds=new Set();for(const p of input.groupProgress){need(p&&typeof p==='object',T('任务群进度损坏'));safeId(p.rootId);safeId(p.runId);need(!progressIds.has(p.rootId),T('任务群进度重复'));progressIds.add(p.rootId);need(input.nodes.some(n=>n.id===p.rootId&&n.nodeType==='group'),T('任务群进度引用损坏'));number(p.cycle,1,1e8,T('任务群进度轮次'));need(Array.isArray(p.steps)&&p.steps.length>0&&p.steps.length<=500&&p.steps.every(q=>q&&typeof q.key==='string'&&/^[a-zA-Z0-9_-]{1,160}:\d+$/.test(q.key)&&typeof q.signature==='string'&&/^[a-f0-9]{8}$/.test(q.signature)),T('任务群进度步骤损坏'));const keys=new Set(p.steps.map(q=>q.key));need(keys.size===p.steps.length&&keys.has(p.nextKey)&&Array.isArray(p.completedKeys)&&p.completedKeys.length<=500&&p.completedKeys.every(k=>keys.has(k))&&new Set(p.completedKeys).size===p.completedKeys.length,T('任务群完成标记损坏'));need(Number.isFinite(p.startedAt)&&Number.isFinite(p.updatedAt)&&(p.deadline==null||Number.isFinite(p.deadline)),T('任务群进度时间损坏'));}
    const types = ['reservation_success', 'rule_added', 'rule_edited', 'rule_used', 'reservation_instant', 'focus_failed', 'chain_created', 'contract_changed', 'chain_archived', 'chain_restored', 'promoted', 'reserved', 'reservation_failed', 'paused', 'focus_success', 'group_complete', 'group_stopped', 'group_reserved', 'group_reservation_success', 'group_reservation_failed', 'group_failed', 'group_exception'];
    for (const e of input.events) { text(e.id, 100, T('记录编号')); safeId(e.id); need(!eventIds.has(e.id), T('历史编号重复')); eventIds.add(e.id); need(types.includes(e.type) && Number.isFinite(e.at) && e.at >= 0, T('历史记录损坏')); if (e.chainId) need(ids.has(e.chainId), T('历史引用损坏')); if (e.tier != null) need(TIERS[e.tier], T('历史链条类型损坏')); if (e.kind != null) need(categoryIds.has(e.kind), T('历史任务分类损坏')); if (e.kindName != null) text(e.kindName, 20, T('历史分类名称'));
      if (['focus_success', 'focus_failed'].includes(e.type)) need(Number.isFinite(e.elapsedMs) && e.elapsedMs >= 0 && e.elapsedMs <= 1e12, T('累计时间损坏'));
      if (e.type === 'focus_success') number(e.sequence, 1, 1e8, T('成功编号'));
      for (const [field, max] of [['task', 160], ['note', 600], ['reason', 300], ['annotation', 12000]]) if (e[field] != null) need(typeof e[field] === 'string' && e[field].length <= max, T('历史文本损坏'));
      if (e.favorite != null) need(typeof e.favorite === 'boolean', T('收藏状态损坏'));
      if (e.editedAt != null) need(Number.isFinite(e.editedAt) && e.editedAt >= 0, T('记录编辑时间损坏'));
    }
    need(input.settings && ['light', 'dark', 'system'].includes(input.settings.theme), T('外观设置损坏')); if (input.settings.eliteFirst == null) input.settings.eliteFirst = true; need(typeof input.settings.eliteFirst === 'boolean', T('置顶设置损坏')); number(input.revision, 0, 1e9, T('数据版本')); need(Number.isFinite(input.createdAt), T('创建时间损坏'));
    if (input.settings.palette == null) input.settings.palette = 'green';
    need(Object.prototype.hasOwnProperty.call(PALETTES, input.settings.palette), T('配色损坏'));
    if (input.settings.chainView == null) input.settings.chainView = 'list';
    need(['list', 'grid'].includes(input.settings.chainView), T('预览模式损坏'));
    if (input.settings.groupCardView == null) input.settings.groupCardView = 'list';
    need(['list', 'grid'].includes(input.settings.groupCardView), T('任务群预览模式损坏'));
    need(typeof input.settings.lastChainId === 'string' && input.settings.lastChainId.length <= 100, T('最近链条编号无效'));
    for (const key of Object.keys(interactionDefaults)) need(typeof input.settings[key] === 'boolean', T('操作偏好损坏'));
    P.validate(input);P.refreshRuntime(input);const result = clone(input);
    if (keepActive && result.session) {
      const s = result.session; need(ids.has(s.chainId) && ['reserved', 'running', 'paused'].includes(s.phase), T('当前任务损坏')); text(s.id, 100, T('任务编号')); text(s.task, 160, T('任务目标')); need(categoryIds.has(s.kind), T('任务分类损坏')); number(s.goalMinutes, 1, 1440, T('目标分钟')); if (s.reservationMinutes != null) number(s.reservationMinutes, 1, 1440, T('预约分钟'));
      need(Number.isFinite(s.elapsedMs) && s.elapsedMs >= 0 && s.elapsedMs <= 1e12 && Number.isFinite(s.deadline) && Number.isFinite(s.reservedAt), T('任务计时损坏'));
      if (s.phase === 'running') need(Number.isFinite(s.segmentStartedAt), T('计时起点损坏')); if (s.phase !== 'reserved') need(Number.isFinite(s.startedAt), T('开始时间损坏'));
    }
    if (keepActive && result.groupRun) { const r = result.groupRun; need(nodeIds.has(r.rootId) && Array.isArray(r.queue) && r.queue.length > 0 && r.queue.length <= 500, T('排程损坏')); number(r.index, 0, r.queue.length - 1, T('排程进度')); for (const step of r.queue) { need(ids.has(step.chainId) && nodeIds.has(step.nodeId) && categoryIds.has(step.kind), T('排程单元损坏')); number(step.goalMinutes, 1, 1440, T('排程目标')); text(step.task, 160, T('单元任务')); } if (result.session && result.session.groupRunId) need(result.session.groupRunId === r.id, T('排程关联损坏')); }
    if (keepActive && result.groupReservation) { const r = result.groupReservation; need(nodeIds.has(r.nodeId) && Number.isFinite(r.deadline) && Number.isFinite(r.reservedAt) && !result.session && !result.groupRun, T('任务群预约数据损坏')); }
    if (!keepActive) { result.session = null; result.groupRun = null; result.groupReservation = null; } return result;
  }
  function importBackup(raw) {
    need(typeof raw === 'string' && raw.length <= 256 * 1024 * 1024, T('备份不能超过256MB')); let envelope;
    try { envelope = JSON.parse(raw); } catch (_) { throw new Error(T('请选择有效的JSON备份')); }
    need(envelope && envelope.format === 'lianxu-backup' && [1, 2, 3].includes(envelope.version) && envelope.data && typeof envelope.data === 'object', T('请选择链序备份或通过Momentum转换入口导入'));
    need(envelope.checksum === checksum(envelope.data), T('备份校验失败，文件可能不完整'));
    const restored = validateState(envelope.version === 1 ? migrateV1(envelope.data) : envelope.data, false);
    const files = restored.policyMediaFiles || []; need(Array.isArray(files) && files.length <= 20000, T('图片备份格式损坏'));
    const used = P.mediaIds(restored); need(used.every(id => files.some(f => f.id === id)), T('备份缺少图片文件'));
    files.forEach(f => { const meta = restored.policyMedia.find(m => m.id === f.id); need(meta && f.mime === meta.mime && f.width === meta.width && f.height === meta.height && typeof f.data === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(f.data) && f.data.length <= 9 * 1024 * 1024, T('图片备份内容损坏')); });
    return restored;
  }
  return { MINUTE, EARLY_MINUTES, RESERVATION_GRACE_MINUTES, GOALS, KINDS, KIND_TASKS, TIERS, COLORS, PALETTES, JOURNAL_TYPES, timeDisplay, formatDuration, categories, categoryName, sortedChains, recordDayAt, isReservation, legacyReservation, reservationChains, reservationName, chainLevel, chainHours, CHAIN_LEVELS, initial, apply, elapsed, requiredMs, canComplete, earliestAt, reservationDeadline, reservationOverdue, reservationInGrace, overdue, currentRules, archivedRules, chainLineage, launchTrigger, reservationCondition, effectiveRules, children, descendants, depthOf, nodePath, flatten, queryEvents, recordBuckets,creditedMs,stats, homeStats, exportBackup, importBackup, validateState, checksum, migrateV1 };
});
