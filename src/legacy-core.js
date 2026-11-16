(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LianxuLegacyCore = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const KINDS = { study: '突击', research: '侦查', plan: '指挥', errands: '特勤', exercise: '工程', cooking: '炊事' };
  const TIERS = { ordinary: '普通链', elite: '精锐链', scout: '侦查链' };
  const COLORS = ['jade', 'blue', 'amber', 'plum'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const id = () => 'lx-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  function need(condition, message) { if (!condition) throw new Error(message); }
  function text(value, max, label) { need(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, label + '不能为空，且不能超过' + max + '字'); return value.trim(); }
  function integer(value, low, high, label) { const n = Number(value); need(Number.isInteger(n) && n >= low && n <= high, label + '应为' + low + '—' + high + '之间的整数'); return n; }
  function freshAux() { return { streak: 0, best: 0, total: 0, cycle: 1 }; }
  function makeChain(input, now) {
    const chain = {
      id: id(), name: text(input.name, 40, '链条名称'), tier: input.tier || 'ordinary', kind: input.kind || 'study',
      minutes: integer(input.minutes, 1, 240, '专注时长'), reservationMinutes: integer(input.reservationMinutes || 15, 1, 120, '预约窗口'),
      trigger: text(input.trigger || '写下本次目标，戴上耳机', 120, '启动标志'), description: String(input.description || '').slice(0, 300),
      color: COLORS.includes(input.color) ? input.color : 'jade', streak: 0, best: 0, total: 0, cycle: 1,
      aux: freshAux(), archived: false, createdAt: now, rules: []
    };
    need(TIERS[chain.tier] && KINDS[chain.kind], '链条分类无效');
    chain.rules.push({ id: id(), scope: 'focus', behavior: '必要的饮水或如厕', condition: '仅限必要的生理需要；暂停后回来补足专注时间', pause: true, cycle: 1, createdAt: now });
    return chain;
  }
  function initial(now = Date.now()) {
    const presets = [
      { name: '日常专注', tier: 'ordinary', kind: 'study', minutes: 30, color: 'jade', description: '把眼前的一件事，认真推进一点。' },
      { name: '深度学习', tier: 'elite', kind: 'study', minutes: 60, color: 'blue', description: '留给状态好、环境合适的一段完整时间。' },
      { name: '五分钟侦查', tier: 'scout', kind: 'research', minutes: 5, color: 'amber', description: '先投入五分钟，完成后可以停，也可以另开下一次。' }
    ];
    return { schema: 1, revision: 0, createdAt: now, chains: presets.map(p => makeChain(p, now)), groups: [], events: [], session: null, groupRun: null, settings: { theme: 'light', sound: true } };
  }
  function chainOf(state, chainId) { const chain = state.chains.find(c => c.id === chainId); need(chain && !chain.archived, '这条链不存在或已归档'); return chain; }
  function elapsed(session, now = Date.now()) {
    if (!session || session.phase === 'reserved') return 0;
    return Math.min(session.targetMs, Math.max(0, session.elapsedMs + (session.phase === 'running' ? Math.max(0, now - session.segmentStartedAt) : 0)));
  }
  function remaining(session, now = Date.now()) { return session.phase === 'reserved' ? Math.max(0, session.deadline - now) : Math.max(0, session.targetMs - elapsed(session, now)); }
  function overdue(session, now = Date.now()) { return !!session && session.phase === 'reserved' && now > session.deadline; }
  function event(state, type, chain, now, extra = {}) {
    state.events.unshift(Object.assign({ id: id(), type, chainId: chain ? chain.id : null, chainName: chain ? chain.name : '', tier: chain ? chain.tier : null, cycle: chain ? chain.cycle : null, at: now }, extra));
    need(state.events.length <= 50000, '记录已达容量上限，请先导出备份');
  }
  function increment(counter) { counter.streak++; counter.total++; counter.best = Math.max(counter.best, counter.streak); }
  function start(state, chain, now, permitOverdue) {
    const s = state.session;
    need(s && s.chainId === chain.id && s.phase === 'reserved', '没有等待启动的预约');
    need(!overdue(s, now) || permitOverdue, '预约已逾期，请先作出判定');
    increment(chain.aux);
    event(state, 'reservation_success', chain, now, { sequence: chain.aux.streak, auxCycle: chain.aux.cycle, task: s.task, reservationId: s.id, byException: !!permitOverdue });
    s.phase = 'running'; s.startedAt = now; s.segmentStartedAt = now; s.elapsedMs = 0;
  }
  function addRule(state, chain, input, now) {
    const scope = input.scope === 'reservation' ? 'reservation' : 'focus';
    const behavior = text(input.behavior, 120, '行为描述');
    const condition = text(input.condition, 300, '适用条件');
    const cycle = scope === 'focus' ? chain.cycle : chain.aux.cycle;
    const existing = chain.rules.find(r => r.scope === scope && r.cycle === cycle && r.behavior === behavior && r.condition === condition);
    if (existing) return existing;
    const rule = { id: id(), scope, behavior, condition, pause: scope === 'focus' && !!input.pause, cycle, createdAt: now };
    chain.rules.push(rule); event(state, 'rule_added', chain, now, { behavior, condition, scope }); return rule;
  }
  function finishGroupStep(state, success, now) {
    if (!state.groupRun || !state.session || state.session.groupRunId !== state.groupRun.id) return;
    if (success) {
      state.groupRun.index++;
      if (state.groupRun.index === state.groupRun.queue.length) {
        event(state, 'group_complete', null, now, { groupName: state.groupRun.name, units: state.groupRun.queue.length }); state.groupRun = null;
      }
    }
  }
  function failFocus(state, chain, reason, now) {
    const s = state.session;
    need(s && s.chainId === chain.id && s.phase !== 'reserved', '当前没有正在进行的主任务');
    event(state, 'focus_failed', chain, now, { task: s.task, kind: s.kind, reason: text(reason, 300, '失败原因'), previousStreak: chain.streak, minutes: Math.round(elapsed(s, now) / 6000) / 10 });
    chain.streak = 0; chain.cycle++; finishGroupStep(state, false, now); state.session = null;
  }
  function prepareSession(state, input, now) {
    need(!state.session, '请先结束当前任务或预约'); const chain = chainOf(state, input.chainId);
    need(!state.groupRun || input.groupRunId === state.groupRun.id, '任务组正在执行，请从任务组继续，或先结束该排程');
    if (state.groupRun) need(state.groupRun.queue[state.groupRun.index].chainId === chain.id, '请按任务组的当前步骤执行');
    const task = text(input.task || chain.name, 160, '本次任务');
    const kind = input.kind || chain.kind; need(KINDS[kind], '任务类别无效');
    return { id: id(), chainId: chain.id, task, kind, phase: 'reserved', reservedAt: now, deadline: now + chain.reservationMinutes * 60000, targetMs: chain.minutes * 60000, elapsedMs: 0, segmentStartedAt: null, startedAt: null, groupRunId: input.groupRunId || null };
  }
  function apply(original, action, now = Date.now()) {
    need(Number.isFinite(now), '时间无效'); const state = clone(original); let chain, s = state.session;
    switch (action.type) {
      case 'create_chain': chain = makeChain(action, now); state.chains.push(chain); event(state, 'chain_created', chain, now); break;
      case 'edit_chain': {
        chain = chainOf(state, action.chainId); need(!s || s.chainId !== chain.id, '执行中的链条不能修改');
        const edited = makeChain(action, now);
        const changed = ['minutes', 'reservationMinutes', 'trigger'].some(key => edited[key] !== chain[key]);
        if (changed) {
          need(action.confirmNewCycle, '修改时长或标志将开启新轮，请确认');
          event(state, 'contract_changed', chain, now, { previousStreak: chain.streak, note: '修改承诺，主链与预约链开启新轮' });
          chain.streak = 0; chain.cycle++; chain.aux.streak = 0; chain.aux.cycle++;
        }
        ['name', 'tier', 'kind', 'minutes', 'reservationMinutes', 'trigger', 'description', 'color'].forEach(key => chain[key] = edited[key]); break;
      }
      case 'archive_chain': chain = chainOf(state, action.chainId); need(!s || s.chainId !== chain.id, '请先结算当前任务'); need(!state.groupRun || !state.groupRun.queue.slice(state.groupRun.index).some(q => q.chainId === chain.id), '当前任务组仍需使用这条链'); chain.archived = true; event(state, 'chain_archived', chain, now); break;
      case 'restore_chain': chain = state.chains.find(c => c.id === action.chainId); need(chain, '链条不存在'); chain.archived = false; event(state, 'chain_restored', chain, now); break;
      case 'promote': chain = chainOf(state, action.chainId); need(!s || s.chainId !== chain.id, '请在任务结束后继任'); need(chain.tier !== 'elite', '这条链已经是精锐链'); chain.tier = 'elite'; event(state, 'promoted', chain, now, { note: '保留这条链自己的承诺与记录' }); break;
      case 'reserve': state.session = prepareSession(state, action, now); chain = chainOf(state, action.chainId); event(state, 'reserved', chain, now, { task: state.session.task, deadline: state.session.deadline }); break;
      case 'start_direct': state.session = prepareSession(state, action, now); state.session.phase = 'running'; state.session.startedAt = now; state.session.segmentStartedAt = now; break;
      case 'start_reserved': need(s, '没有待启动的预约'); chain = chainOf(state, s.chainId); start(state, chain, now, false); break;
      case 'judge_reservation': {
        need(s && s.phase === 'reserved', '当前没有预约'); chain = chainOf(state, s.chainId);
        if (action.allow) { need(overdue(s, now), '预约尚未逾期，可以直接启动'); addRule(state, chain, Object.assign({}, action, { scope: 'reservation' }), now); start(state, chain, now, true); }
        else { event(state, 'reservation_failed', chain, now, { task: s.task, reason: text(action.reason, 300, '失约原因'), previousStreak: chain.aux.streak, auxCycle: chain.aux.cycle }); chain.aux.streak = 0; chain.aux.cycle++; state.session = null; }
        break;
      }
      case 'pause': {
        need(s && s.phase === 'running', '当前没有可暂停的任务'); chain = chainOf(state, s.chainId);
        const rule = chain.rules.find(r => r.id === action.ruleId && r.scope === 'focus' && r.cycle === chain.cycle && r.pause);
        need(rule, '暂停需要本轮已允许的判例'); s.elapsedMs = elapsed(s, now); s.phase = 'paused'; s.segmentStartedAt = null; s.pauseRuleId = rule.id;
        event(state, 'paused', chain, now, { behavior: rule.behavior, task: s.task }); break;
      }
      case 'resume': need(s && s.phase === 'paused', '当前任务没有暂停'); s.phase = 'running'; s.segmentStartedAt = now; delete s.pauseRuleId; break;
      case 'allow_interruption': {
        need(s && s.phase !== 'reserved', '当前没有主任务'); chain = chainOf(state, s.chainId);
        const rule = addRule(state, chain, Object.assign({}, action, { scope: 'focus' }), now);
        if (action.pause && s.phase === 'running') { s.elapsedMs = elapsed(s, now); s.phase = 'paused'; s.segmentStartedAt = null; s.pauseRuleId = rule.id; }
        break;
      }
      case 'add_rule': chain = chainOf(state, action.chainId); addRule(state, chain, action, now); break;
      case 'fail_focus': need(s, '当前没有任务'); chain = chainOf(state, s.chainId); failFocus(state, chain, action.reason, now); break;
      case 'complete_focus':
        need(s && s.phase !== 'reserved', '当前没有可结算的任务'); chain = chainOf(state, s.chainId); need(elapsed(s, now) >= s.targetMs, '尚未达到承诺时长');
        increment(chain); event(state, 'focus_success', chain, now, { task: s.task, kind: s.kind, sequence: chain.streak, minutes: s.targetMs / 60000, note: String(action.note || '').slice(0, 600), startedAt: s.startedAt, groupRunId: s.groupRunId });
        finishGroupStep(state, true, now); state.session = null; break;
      case 'create_group': {
        const name = text(action.name, 50, '任务组名称'); need(Array.isArray(action.steps) && action.steps.length >= 1 && action.steps.length <= 12, '请安排1—12个步骤');
        const steps = action.steps.map(step => { chainOf(state, step.chainId); return { chainId: step.chainId, repeat: integer(step.repeat || 1, 1, 10, '重复次数') }; });
        need(steps.reduce((n, step) => n + step.repeat, 0) <= 50, '单组最多50个单元');
        state.groups.push({ id: id(), name, steps, createdAt: now, archived: false }); break;
      }
      case 'archive_group': { const group = state.groups.find(g => g.id === action.groupId); need(group, '任务组不存在'); need(!state.groupRun || state.groupRun.groupId !== group.id, '请先结束该组排程'); group.archived = true; break; }
      case 'begin_group': {
        need(!s && !state.groupRun, '请先结束当前任务或排程'); const group = state.groups.find(g => g.id === action.groupId && !g.archived); need(group, '任务组不存在');
        const queue = []; group.steps.forEach(step => { const c = chainOf(state, step.chainId); for (let i = 0; i < step.repeat; i++) queue.push({ chainId: c.id, kind: c.kind, task: c.name }); });
        state.groupRun = { id: id(), groupId: group.id, name: group.name, index: 0, queue, startedAt: now }; break;
      }
      case 'end_group': need(!s, '请先结算正在执行的单元'); need(state.groupRun, '没有正在执行的任务组'); event(state, 'group_stopped', null, now, { groupName: state.groupRun.name, units: state.groupRun.index }); state.groupRun = null; break;
      case 'settings': if (action.theme !== undefined) { need(['light', 'dark', 'system'].includes(action.theme), '主题无效'); state.settings.theme = action.theme; } if (action.sound !== undefined) state.settings.sound = !!action.sound; break;
      default: throw new Error('不支持的操作');
    }
    state.revision++; return state;
  }
  function stats(state, now = Date.now()) {
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    const successes = state.events.filter(e => e.type === 'focus_success');
    const recent = successes.filter(e => e.at >= today.getTime());
    return { todayMinutes: recent.reduce((n, e) => n + e.minutes, 0), todayUnits: recent.length, totalMinutes: successes.reduce((n, e) => n + e.minutes, 0), totalUnits: successes.length, best: Math.max(0, ...state.chains.map(c => c.best)), current: state.chains.filter(c => !c.archived).reduce((n, c) => Math.max(n, c.streak), 0) };
  }
  function checksum(value) { let hash = 2166136261; const input = JSON.stringify(value); for (let i = 0; i < input.length; i++) { hash ^= input.charCodeAt(i); hash = Math.imul(hash, 16777619); } return (hash >>> 0).toString(16).padStart(8, '0'); }
  function exportBackup(state, now = Date.now()) { const data = clone(state); data.session = null; data.groupRun = null; return JSON.stringify({ format: 'lianxu-backup', version: 1, exportedAt: now, checksum: checksum(data), data }, null, 2); }
  function validateState(input, keepActive = false) {
    need(input && input.schema === 1 && Array.isArray(input.chains) && Array.isArray(input.events) && Array.isArray(input.groups), '备份格式不受支持');
    need(input.chains.length <= 2000 && input.events.length <= 50000 && input.groups.length <= 2000, '备份超出容量限制');
    const ids = new Set();
    const counter = obj => { need(obj && typeof obj === 'object', '计数记录损坏'); ['streak', 'best', 'total'].forEach(k => integer(obj[k], 0, 1e8, '计数')); integer(obj.cycle, 1, 1e8, '轮次'); need(obj.best >= obj.streak && obj.total >= obj.streak, '计数关系损坏'); };
    for (const chain of input.chains) {
      text(chain.id, 100, '链条编号'); need(!ids.has(chain.id), '备份包含重复链条编号'); ids.add(chain.id);
      text(chain.name, 40, '链条名称'); text(chain.trigger, 120, '启动标志'); need(TIERS[chain.tier] && KINDS[chain.kind] && COLORS.includes(chain.color), '链条分类损坏');
      integer(chain.minutes, 1, 240, '专注时长'); integer(chain.reservationMinutes, 1, 120, '预约窗口'); counter(chain); counter(chain.aux);
      need(Array.isArray(chain.rules) && chain.rules.length <= 5000, '判例数据损坏'); const ruleIds = new Set();
      for (const rule of chain.rules) { text(rule.id, 100, '判例编号'); need(!ruleIds.has(rule.id), '判例编号重复'); ruleIds.add(rule.id); text(rule.behavior, 120, '判例行为'); text(rule.condition, 300, '判例条件'); need(['focus', 'reservation'].includes(rule.scope) && typeof rule.pause === 'boolean', '判例范围损坏'); integer(rule.cycle, 1, 1e8, '判例轮次'); }
    }
    const groupIds = new Set();
    for (const group of input.groups) { text(group.id, 100, '任务组编号'); need(!groupIds.has(group.id), '任务组编号重复'); groupIds.add(group.id); text(group.name, 50, '任务组名称'); need(Array.isArray(group.steps) && group.steps.length >= 1 && group.steps.length <= 12, '任务组步骤损坏'); let units = 0; for (const step of group.steps) { need(ids.has(step.chainId), '任务组引用了不存在的链条'); units += integer(step.repeat, 1, 10, '重复次数'); } need(units <= 50, '任务组过长'); }
    const eventIds = new Set(); const types = ['reservation_success', 'rule_added', 'focus_failed', 'chain_created', 'contract_changed', 'chain_archived', 'chain_restored', 'promoted', 'reserved', 'reservation_failed', 'paused', 'focus_success', 'group_complete', 'group_stopped'];
    for (const e of input.events) { text(e.id, 100, '记录编号'); need(!eventIds.has(e.id), '历史记录编号重复'); eventIds.add(e.id); need(types.includes(e.type) && Number.isFinite(e.at) && e.at >= 0, '历史记录损坏'); if (e.chainId) need(ids.has(e.chainId), '历史记录引用无效'); if (e.type === 'focus_success') { need(Number.isFinite(e.minutes) && e.minutes > 0 && e.minutes <= 240, '专注时间损坏'); integer(e.sequence, 1, 1e8, '成功编号'); } if (e.task !== undefined) need(typeof e.task === 'string' && e.task.length <= 160, '任务文本损坏'); if (e.note !== undefined) need(typeof e.note === 'string' && e.note.length <= 600, '记录文本损坏'); }
    need(input.settings && ['light', 'dark', 'system'].includes(input.settings.theme) && typeof input.settings.sound === 'boolean', '设置损坏');
    integer(input.revision, 0, 1e9, '数据版本'); need(Number.isFinite(input.createdAt), '创建时间损坏');
    const result = clone(input);
    if (keepActive && result.session) {
      const s = result.session, c = result.chains.find(item => item.id === s.chainId && !item.archived);
      need(c && ['reserved', 'running', 'paused'].includes(s.phase), '进行中的任务数据损坏');
      text(s.id, 100, '任务编号'); text(s.task, 160, '本次任务'); need(KINDS[s.kind], '任务类别损坏');
      need(s.targetMs === c.minutes * 60000 && Number.isFinite(s.elapsedMs) && s.elapsedMs >= 0 && s.elapsedMs <= s.targetMs, '任务计时损坏');
      need(Number.isFinite(s.deadline) && Number.isFinite(s.reservedAt), '预约计时损坏');
      if (s.phase !== 'reserved') need(Number.isFinite(s.startedAt), '任务开始时间损坏');
      if (s.phase === 'running') need(Number.isFinite(s.segmentStartedAt), '计时起点损坏');
    }
    if (keepActive && result.groupRun) {
      const run = result.groupRun;
      need(Array.isArray(run.queue) && run.queue.length > 0 && run.queue.length <= 50, '进行中的任务组损坏');
      integer(run.index, 0, run.queue.length - 1, '任务组进度');
      need(run.queue.every(step => ids.has(step.chainId) && KINDS[step.kind]), '任务组单元损坏');
      if (result.session && result.session.groupRunId) need(result.session.groupRunId === run.id, '任务组关联损坏');
    }
    if (!keepActive) { result.session = null; result.groupRun = null; }
    return result;
  }
  function importBackup(raw) { need(typeof raw === 'string' && raw.length <= 20 * 1024 * 1024, '备份超过20MB'); let envelope; try { envelope = JSON.parse(raw); } catch (_) { throw new Error('文件不是有效的JSON备份'); } need(envelope && envelope.format === 'lianxu-backup' && envelope.version === 1 && envelope.data && typeof envelope.data === 'object', '请选择链序导出的备份文件'); need(envelope.checksum === checksum(envelope.data), '备份校验未通过，文件可能不完整'); return validateState(envelope.data); }
  return { KINDS, TIERS, COLORS, initial, apply, elapsed, remaining, overdue, stats, exportBackup, importBackup, validateState, checksum };
});
