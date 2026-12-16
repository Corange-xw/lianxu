const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const T = require('../src/i18n.js'), C = require('../src/core.js'), P = require('../src/policy-core.js');
const english = run => { const before = T.use('en'); try { return run(); } finally { T.use(before); } };

test('所有界面文字都已包裹并有英文', () => {
  const r = spawnSync(process.execPath, ['--expose-internals', path.join(__dirname, '../tools/check_i18n.cjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
test('中文模式原样返回', () => {
  assert.equal(T('保存'), '保存');
  assert.equal(T`已选择 ${2} 项${''}`, '已选择 2 项');
});
test('英文模式处理单复数、月份和词序', () => english(() => {
  const days = n => T`${n} 天`;
  assert.equal(days(1), '1 day'); assert.equal(days('<b>3</b>'), '<b>3</b> days');
  assert.equal(T`${2026}年${12}月`, 'Dec 2026');
}));
test('用户自己写的内容不会被翻译，也不会破坏标签', () => english(() => {
  const name = '保存 {0} 天';
  assert.equal(T`<b title="删除「${name}」的复盘">${name}</b>`, '<b title="Delete the review of “' + name + '”">' + name + '</b>');
}));
test('内置分类和品质在数据里始终是中文，只在显示时翻译', () => english(() => {
  const s = C.initial(1700000000000);
  assert.equal(C.categories(s)[0].name, '学习'); assert.equal(T.data('学习'), 'Study');
  P.ensure(s); assert.equal(s.policySettings.qualities[0].name, '稀有'); assert.equal(T.data('稀有'), 'Rare');
  assert.equal(T.data('我自己的分类'), '我自己的分类');
}));
test('安卓、Windows 或另一台设备发来的中文消息也能显示成英文', () => english(() => {
  assert.equal(T.native('对方属于另一个资料库'), 'That device belongs to another dataset');
  assert.equal(T.native('图片校验失败：a.png'), 'Image check failed: a.png');
  assert.equal(T.native('Already English'), 'Already English');
}));
test('英文模式下修改承诺仍会先请求确认', () => english(() => {
  let s = C.initial(1700000000000); s = C.apply(s, { type: 'create_chain', name: 'Math', tier: 'ordinary', kind: s.categories[0].id, goalMinutes: 30, trigger: 'Sit down' }, 1700000000000);
  const chain = s.chains.find(c => c.name === 'Math'); chain.streak = 3;
  assert.throws(() => C.apply(s, { ...chain, type: 'edit_chain', chainId: chain.id, trigger: 'Stand up' }, 1700000001000), /new .*round.*Please confirm/i);
}));
test('永久删除的国策不再计入实践统计', () => {
  const day = 86400000, now = 1700000000000; let s = C.initial(now - 20 * day);
  const act = (type, p, at) => { s = C.apply(s, { type, ...p }, at); };
  act('policy_settings', { patch: { mode: 'free' } }, now - 5 * day);
  act('policy_create', { node: { id: 'tst', title: 'test', rule: 'x' } }, now - 5 * day);
  act('policy_activate', { id: 'tst', verified: true }, now - 4 * day);
  act('policy_fail', { id: 'tst', reason: 'x' }, now - 3 * day);
  assert.equal(P.insights(s, now).failures, 1);
  act('policy_delete', { id: 'tst' }, now - 2 * day);
  assert.equal(P.insights(s, now).failures, 0); assert.equal(P.insights(s, now).passes, 0);
});
