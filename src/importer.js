(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'), require('./policy-core.js'));
  else root.LianxuImport = factory(root.LianxuCore, root.LianxuPolicy);
})(typeof globalThis === 'object' ? globalThis : this, function (C, P) {
  'use strict';
  const T = globalThis.LianxuT || require('./i18n.js');
  const clone = P.clone, uid = P.uid;
  const fail = message => { throw new Error(message); };
  const integer = (v, fallback = 0, max = 1e8) => Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Math.round(Number(v)))) : fallback;
  function detect(value) { if (value && value.format === 'lianxu-backup') return 'lianxu'; if (value && ['1.0', '2.0', '3.0'].includes(String(value.version)) && Array.isArray(value.chains)) return 'momentum'; fail(T('未识别备份格式，请选择链序或Momentum导出的JSON')); }
  function convert(input, options = {}, now = Date.now()) {
    if (detect(input) !== 'momentum') return { state: C.importBackup(JSON.stringify(input)), report: [] };
    const report = [], keep = options.statistics !== false, timestamps = options.timestamps !== false, history = options.history !== false;
    const s = C.initial(now); s.chains = []; s.nodes = []; s.events = [];
    const rows = input.chains; if (rows.length > 2000) fail(T('源文件链条超过2000个'));
    const ids = new Map(), nodeIds = new Map(), policyIds = new Map(), groupIds = new Map(), seen = new Set();
    const stamp = (v, fallback = now) => { if (!timestamps) return now; const at = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(at) && at >= 0 ? at : fallback; };
    function txt(value, max, name, fallback = '') { const v = String(value == null ? fallback : value); if (v.length > max) { report.push(T`${name}超过本软件长度，保留前${max}字`); return v.slice(0, max); } return v || fallback; }
    function counters(c, auxiliary = false) { const streak = keep ? integer(auxiliary ? c.auxiliaryStreak : c.currentStreak) : 0, failures = keep ? integer(auxiliary ? c.auxiliaryFailures : c.totalFailures) : 0; return { streak, best: Math.max(streak, keep ? integer(auxiliary ? c.auxiliaryBestStreak : c.bestStreak) : 0), total: Math.max(streak, keep ? integer(auxiliary ? c.auxiliaryTotalCompletions : c.totalCompletions) : 0), cycle: failures + 1 }; }
    rows.forEach(c => { if (!c || typeof c.id !== 'string' || seen.has(c.id)) fail(T('源文件链条编号缺失或重复')); seen.add(c.id); if (c.type === 'group') nodeIds.set(c.id, uid()); else ids.set(c.id, uid()); });
    const kinds = { unit: 'study', assault: 'study', recon: 'research', command: 'plan', special_ops: 'errands', engineering: 'exercise', quartermaster: 'cooking' };
    function rules(c, target) {
      const add = (value, scope, pause, actionType) => { const behavior = txt(typeof value === 'string' ? value : value.name, 120, T('例外名称'), T('导入的例外')), condition = txt(typeof value === 'string' ? value : value.description, 300, T('适用条件'), T('从Momentum导入；请按自己的约定核对')); const existing = target.rules.find(r => r.behavior === behavior && r.scope === scope && r.condition === condition); if (existing) return existing; const rule = { id: uid(), scope, behavior, condition, pause, actionType, usageCount: 0, cycle: scope === 'focus' ? target.cycle : target.aux.cycle, createdAt: stamp(c.createdAt) }; target.rules.push(rule); return rule; };
      (c.exceptions || []).forEach(r => add(r, 'focus', false, 'allow')); (c.auxiliaryExceptions || []).forEach(r => add(r, 'reservation', false, 'reservation'));
      const all = Array.isArray(input.exceptionRules) ? input.exceptionRules : input.exceptionRules && input.exceptionRules.rules || [];
      all.filter(r => r && r.isActive !== false && !r.isArchived && (!r.chainId || r.chainId === c.id)).forEach(r => { const rule = add(r, 'focus', r.type === 'pause_only', r.type === 'early_completion_only' ? 'early' : 'pause'); if (!r.chainId) { const uses = input.exceptionRules && input.exceptionRules.usageRecords; rule.usageCount = keep && Array.isArray(uses) ? uses.filter(u => u.ruleId === r.id && u.chainId === c.id).length : 0; if (keep && !Array.isArray(uses) && r.usageCount) report.push(T`全局判例「${r.name}」原总引用${r.usageCount}次，缺少逐链使用记录；不重复计入每条链`); } else rule.usageCount = keep ? integer(r.usageCount) : 0; });
    }
    rows.forEach(c => {
      const common = { name: txt(c.name, c.type === 'group' ? 80 : 40, T('任务名称'), T('未命名任务')), createdAt: stamp(c.createdAt), archived: !!c.deletedAt, ...counters(c), aux: counters(c, true), rules: [], reservationMinutes: Math.max(1, integer(c.auxiliaryDuration, 15, 1440)), auxiliarySignal: txt(c.auxiliarySignal, 120, T('辅助链信号'), T('点击预约按钮')), auxiliaryCondition: txt(c.auxiliaryCompletionTrigger || c.trigger, 300, T('辅助链完成条件'), T('准备好材料，开始任务')) };
      if (c.type === 'group') {
        const id = nodeIds.get(c.id); s.nodes.push(Object.assign(common, { id, nodeType: 'group', parentId: c.parentId ? nodeIds.get(c.parentId) || null : null, order: integer(c.sortOrder), repeat: Math.max(1, integer(c.groupRepeatCount, 1, 20)), windowMinutes: integer(Number(c.timeLimitHours || 0) * 60, 0, 43200), archivedBy: c.deletedAt ? id : undefined }));
      } else {
        if (!kinds[c.type]) report.push(T`「${common.name}」未知兵种，已归入学习分类`);
        const id = ids.get(c.id), item = Object.assign(common, { id, tier: C.TIERS[c.tier] ? c.tier : 'ordinary', kind: kinds[c.type] || 'study', goalMinutes: Math.max(1, integer(c.duration, 30, 1440)), description: txt(c.description, 300, T('任务说明')), defaultTask: '', trigger: txt(c.trigger, 120, T('启动标志'), T('写下本次目标后开始')), color: 'jade', pinned: false, durationless: !!c.isDurationless, minimumMinutes: integer(c.minimumDuration, 0, 1440), requireEarlyRule: false, auxiliaryFollowMain: c.auxiliaryCompletionTrigger === c.trigger, secondarySignal: '', secondaryMinutes: 0, parentGroupId: c.parentId ? nodeIds.get(c.parentId) || null : null });
        s.chains.push(item);
        if (item.parentGroupId) { const nId = uid(); s.nodes.push({ id: nId, nodeType: 'unit', name: common.name, chainId: id, kind: item.kind, goalMinutes: item.goalMinutes, parentId: item.parentGroupId, repeat: Math.max(1, integer(c.taskRepeatCount, 1, 20)), order: integer(c.sortOrder), archived: common.archived, archivedBy: common.archived ? nId : undefined, createdAt: common.createdAt }); }
        else if (c.parentId) report.push(T`「${common.name}」上级任务群缺失，已放在链条页`);
      }
      const target = c.type === 'group' ? s.nodes.find(n => n.id === nodeIds.get(c.id)) : s.chains.find(n => n.id === ids.get(c.id)); rules(c, target);
      if ((c.timeLimitExceptions || []).length) report.push(T`「${common.name}」的整组时间例外需在任务群超时判定时重新确认`);
    });
    s.nodes.filter(n => n.nodeType === 'group' && n.archived).forEach(g => { const pending = [g.id], visited = new Set(); while (pending.length) { const id = pending.pop(); if (visited.has(id)) fail(T('源文件任务群存在循环')); visited.add(id); s.nodes.filter(n => n.parentId === id).forEach(n => { if (!n.archived) { n.archived = true; n.archivedBy = g.id; } if (n.nodeType === 'group') pending.push(n.id); }); } });
    if (history) {
      const list = input.completionHistory || []; if (!Array.isArray(list) || list.length > 50000) fail(T('源文件任务历史无效或过多'));
      const count = new Map(); list.slice().sort((a, b) => stamp(a.completedAt) - stamp(b.completedAt)).forEach(h => {
        const c = s.chains.find(c => c.id === ids.get(h.chainId)); if (!c) { report.push(T('一条任务历史引用缺失的链条，未导入')); return; }
        const previous = count.get(c.id) || { streak: 0, cycle: 1 }; if (h.wasSuccessful) previous.streak++; const cycle = previous.cycle;
        const actual = h.actualDuration != null ? Number(h.actualDuration) : Number(h.duration || 0); if (!Number.isFinite(actual) || actual < 0) fail(T('任务历史实际时长无效'));
        s.events.unshift({ id: uid(), type: h.wasSuccessful ? 'focus_success' : 'focus_failed', chainId: c.id, chainName: c.name, tier: c.tier, kind: c.kind, kindName: C.categoryName(s, c.kind), at: stamp(h.completedAt), cycle, sequence: previous.streak || 1, goalMinutes: Math.max(1, integer(h.duration, c.goalMinutes, 1440)), elapsedMs: Math.round(actual * C.MINUTE), task: txt(h.description, 160, T('任务历史描述'), c.name), note: txt(h.notes, 600, T('任务备注')), reason: txt(h.reasonForFailure, 300, T('失败原因')) });
        if (!h.wasSuccessful) { previous.streak = 0; previous.cycle++; } count.set(c.id, previous);
      });
      s.chains.forEach(c => { const durations = s.events.filter(e => e.chainId === c.id && e.type === 'focus_success').map(e => e.sequence); if (keep) c.best = Math.max(c.best, ...durations, 0); });
    }
    (input.rsipGroups || []).forEach(g => { const id = uid(); groupIds.set(g.id, id); s.policies.push(P.make({ id, kind: 'group', title: txt(g.title, 100, T('国策组名称'), T('国策组')), tolerance: integer(g.faultTolerance, 0, 1000), notes: txt(g.emoji, 12000, T('国策组备注')) }, stamp(g.createdAt))); });
    (input.rsipNodes || []).forEach(n => { if (policyIds.has(n.id)) fail(T('源文件国策编号重复')); policyIds.set(n.id, uid()); });
    (input.rsipNodes || []).forEach(n => {
      const parentId=policyIds.get(n.parentId)||null,groupId=groupIds.get(n.groupId)||null;
      const item = P.make({ id: policyIds.get(n.id), title: txt(n.title, 100, T('国策名称'), T('未命名国策')), rule: txt(n.rule, 2000, T('国策规则')), parentId,groupId,relation:'branch', passive: !!n.isPassive, timerMinutes: n.useTimer ? integer(n.timerMinutes, 0, 10080) : 0, customFields: [[T('原类型'), n.type], [T('表情'), n.emoji], [T('拆分目标'), n.splitFromGoal]].filter(([, v]) => v).map(([name, value]) => ({ name, value: txt(value, 2000, name) })) }, stamp(n.createdAt));
      if (n.parentId && !policyIds.has(n.parentId)) report.push(T`「${item.title}」原父国策缺失，已改放根节点或所属组`);
      if(n.groupId&&n.parentId&&groupIds.has(n.groupId))report.push(T`「${item.title}」的父子依赖与所属国策组分别保留`);
      item.status = options.policiesAsDraft ? 'draft' : 'active'; item.everActivated = !options.policiesAsDraft; item.activatedAt = options.policiesAsDraft ? null : stamp(n.createdAt); item.totalDays = keep ? integer(n.cumulativeExecutionDays || n.totalExecutions) : 0; item.currentDays = keep ? integer(n.consecutiveExecutions) : 0;
      const level = keep ? integer(n.reinforcementLevel, 0, 30) : 0; item.levelRules = Array.from({ length: level }, (_, i) => T`源文件第${i + 1}级强化（原文未包含条件，请自行补全）`); item.reinforcement = level; item.maxReinforcement = keep ? Math.max(level, integer(n.maxReinforcementLevel)) : 0;
      if (n.lastExecutedAt) item.lastDoneDay = P.day(stamp(n.lastExecutedAt));
      item.maintenanceBase=item.totalDays;item.maintenanceBaseLastDay=item.lastDoneDay||P.day(now);item.maintenanceSegments=item.status==='active'?[{start:now,end:null}]:[];
      s.policies.push(item);
    });
    const meta = input.rsipMeta || {}; s.policySettings.mode = meta.allowMultiplePerDay ? 'free' : 'strict'; s.policySettings.lastActivatedDay = meta.lastAddedAt ? P.day(stamp(meta.lastAddedAt)) : ''; s.policySettings.runNumber = Math.max(1, integer(meta.currentRunNumber, 1)); s.policySettings.runStartedAt = s.policies.some(n => n.status === 'active') ? stamp(meta.currentRunStartedAt) : null; s.policySettings.peak = s.policies.filter(n => n.status === 'active').length;
    (input.rsipPolicyLibrary || []).forEach(e => { const n = P.make({ title: txt(e.title, 100, T('国策库名称'), T('国策')), rule: txt(e.rule, 2000, T('国策库规则')), passive: !!e.isPassive, timerMinutes: e.useTimer ? integer(e.timerMinutes, 0, 10080) : 0 }, stamp(e.lastActiveAt)); n.totalDays = keep ? integer(e.cumulativeExecutionDays) : 0;n.maintenanceBase=n.totalDays; s.policyLibrary.push({ id: uid(), node: n, archivedAt: stamp(e.lastActiveAt), originalParentId: null, batchId: uid(), reason: T('Momentum国策库导入') }); });
    if (history) {
      (input.rsipExecutionRecords || []).forEach(e => { const id = policyIds.get(e.nodeId); if (!id) { report.push(T('一条国策执行记录的节点已不存在，未导入')); return; } const n = s.policies.find(n => n.id === id), at = stamp(e.executedAt); s.policyEvents.push({ id: uid(), type: ({ executed: 'executed', violated: 'violated', skipped: 'not_triggered', pending: 'import_pending' }[e.status]) || 'import_pending', at, nodeId: id, originId: n.originId, title: n.title, day: P.day(at), notes: txt(e.notes, 600, T('执行备注')), reason: txt(e.reasonCode, 600, T('原因分类')) }); });
      (input.rsipRunHistory || []).forEach(r => { if (r.endedAt) s.policyRuns.push({ id: uid(), number: integer(r.runNumber, 1), startedAt: stamp(r.startedAt), endedAt: stamp(r.endedAt), peak: integer(r.maxNodeCount), reason: txt(r.collapseReason, 600, T('回退原因')), nodeTitle: txt(r.collapseNodeTitle, 100, T('回退节点')) }); });
    }
    (input.rsipTaskLinks || []).forEach(l => { const nodeId = policyIds.get(l.rsipNodeId), targetId = ids.get(l.chainId) || nodeIds.get(l.chainId); if (!nodeId || !targetId) { report.push(T('一条联动引用已缺失，未导入')); return; } const trigger = l.triggerEvent === 'rsip_mark_executed' ? 'policy_executed' : l.triggerEvent, effect = ({ mark_rsip_executed: 'mark_done', mark_rsip_violated: 'mark_failed', prompt_start_chain: 'prompt_start', prompt_schedule_chain: 'prompt_reserve' })[l.effect]; s.policyLinks.push({ id: uid(), nodeId, targetId, trigger, effect, mode: l.automation === 'auto' ? 'auto' : 'confirm', enabled: l.isActive !== false, lastDay: '' }); });
    C.validateState(s, false); const positions = P.layout(s); positions.forEach((p, id) => Object.assign(P.node(s, id), p)); s.policyEvents.sort((a, b) => b.at - a.at);
    if (input.petState) report.push(T('宠物数据按你的要求不导入'));
    ['checkIns', 'checkin', 'betting', 'points', 'cloudSync', 'userPreferences'].forEach(k => { if (input[k]) report.push(T`${k}未导入：不启用签到、下注、云同步或原站账号偏好`); });
    report.unshift(T('重新生成所有对象编号；原站兵种转换为任务分类，未标注普通/精锐的任务设为普通链。'), T('原站未提供的历史最佳值仅取已知连续纪录的最大值，原始记录仍保留。'));
    return { state: C.validateState(s, false), report: [...new Set(report)] };
  }
  function merge(current, incoming) {
    const base = C.validateState(current, false), added = C.validateState(incoming, false), map = new Map(), refs = new Set(['id', 'originId', 'parentId', 'layoutParentId', 'groupId', 'originalGroupId', 'layoutClusterId', 'originalParentOriginId', 'originalGroupOriginId', 'chainId', 'rootId', 'nodeId', 'targetId', 'from', 'to', 'originalParentId', 'archivedBy', 'parentGroupId', 'baseChainId', 'successorId', 'ruleId', 'linkId', 'batchId', 'qualityId', 'kind']);
    const arrays = ['chains', 'nodes', 'events', 'policies', 'policyEvents', 'policyLibrary', 'policyRuns', 'policyLinks', 'policyPrompts', 'policyAssociations', 'policyIcons'];
    const visitIds = v => { if (Array.isArray(v)) v.forEach(visitIds); else if (v && typeof v === 'object') { if (typeof v.id === 'string') map.set(v.id, uid()); Object.values(v).forEach(visitIds); } };
    arrays.forEach(k => visitIds(added[k])); added.categories.forEach(c => { const same = base.categories.find(b => b.name.toLowerCase() === c.name.toLowerCase()); map.set(c.id, same ? same.id : uid()); if (!same) base.categories.push({ ...c, id: map.get(c.id) }); });
    added.policySettings.qualities.forEach(q => { const same = base.policySettings.qualities.find(b => b.name === q.name && b.color === q.color); map.set(q.id, same ? same.id : uid()); if (!same) base.policySettings.qualities.push({ ...q, id: map.get(q.id) }); });
    function remap(v, key = '') { if (Array.isArray(v)) return v.map(item => remap(item, key)); if (v && typeof v === 'object') { const o = {}; Object.entries(v).forEach(([k, value]) => { o[k] = remap(value, k); }); return o; } return typeof v === 'string' && (refs.has(key) || ['affected', 'passed', 'additionalParentIds', 'originalAdditionalParentIds', 'preservedMembers'].includes(key)) && map.has(v) ? map.get(v) : v; }
    arrays.forEach(k => { base[k].push(...remap(added[k])); });
    added.policyMedia.forEach(f => { const old = base.policyMedia.find(m => m.id === f.id); if (old && (old.size !== f.size || old.mime !== f.mime || old.width !== f.width || old.height !== f.height)) fail(T('图片编号冲突，停止合并')); if (!old) base.policyMedia.push(f); });
    base.policyMediaFiles = incoming.policyMediaFiles || []; base.events.sort((a, b) => b.at - a.at); base.policyEvents.sort((a, b) => b.at - a.at); base.policySettings.peak = Math.max(base.policySettings.peak, base.policies.filter(n => n.kind === 'policy' && n.status === 'active').length);
    if (added.policySettings.lastActivatedDay > base.policySettings.lastActivatedDay) base.policySettings.lastActivatedDay = added.policySettings.lastActivatedDay;
    return C.validateState(base, false);
  }
  return { detect, convert, merge };
});
