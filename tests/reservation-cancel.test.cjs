const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const start = 1794268800000;
const apply = (state, type, data = {}, now = start) => C.apply(state, {type, ...data}, now);

test('取消未开始的预约和缓冲期预约不消耗主链或辅助链', () => {
  const initial = C.initial(start);
  const chainId = initial.chains[0].id;
  const reserved = apply(initial, 'reserve', {chainId, reservationMinutes: 45});
  for (const time of [start, reserved.session.deadline + 1000]) {
    const canceled = apply(reserved, 'cancel_reservation', {reservationId: reserved.session.id}, time);
    assert.equal(canceled.session, null);
    assert.deepEqual(canceled.chains, reserved.chains);
    assert.deepEqual(canceled.events, reserved.events);
  }
});

test('取消预约拒绝旧按钮、已开跑任务和逾期预约', () => {
  const initial = C.initial(start);
  const reserved = apply(initial, 'reserve', {chainId: initial.chains[0].id});
  const data = {reservationId: reserved.session.id};
  assert.throws(() => apply(reserved, 'cancel_reservation', {reservationId: 'stale'}), /已变更/);
  assert.throws(() => apply(apply(reserved, 'start_reserved'), 'cancel_reservation', data), /已变更/);
  assert.throws(() => apply(reserved, 'cancel_reservation', data, C.reservationDeadline(reserved.session) + 1), /缓冲已结束/);
});

test('取消任务群预约保留群计数、任务结构与记录', () => {
  let state = apply(C.initial(start), 'create_node', {nodeType: 'group', name: '复习'});
  const nodeId = state.nodes[0].id;
  state = apply(state, 'create_node', {nodeType: 'unit', name: '教材', parentId: nodeId, chainId: state.chains[0].id});
  const booked = apply(state, 'reserve_group', {nodeId, reservationMinutes: 45});
  const canceled = apply(booked, 'cancel_reservation', {reservationId: booked.groupReservation.id});
  assert.equal(canceled.groupReservation, null);
  assert.equal(canceled.groupRun, null);
  assert.deepEqual(canceled.nodes, booked.nodes);
  assert.deepEqual(canceled.events, booked.events);
});

test('关闭取消预约后链条和任务群都不能取消，操作偏好随备份恢复', () => {
  let state = C.initial(start);
  delete state.settings.policyTwoFingerPan;
  delete state.settings.allowReservationCancel;
  assert.equal(C.validateState(state).settings.allowReservationCancel, true);
  assert.equal(C.validateState(state).settings.policyTwoFingerPan, false);
  state = apply(state, 'settings', {allowReservationCancel: false, policyTwoFingerPan: true});
  state = C.importBackup(C.exportBackup(state, start));
  assert.equal(state.settings.policyTwoFingerPan, true);
  const chainId = state.chains[0].id;
  state = apply(state, 'create_node', {nodeType: 'group', name: '复习'});
  const nodeId = state.nodes[0].id;
  state = apply(state, 'create_node', {nodeType: 'unit', name: '阅读', parentId: nodeId, chainId});
  for (const [type, data, field] of [
    ['reserve', {chainId}, 'session'],
    ['reserve_group', {nodeId}, 'groupReservation']
  ]) {
    const booked = apply(state, type, data);
    const reservationId = booked[field].id;
    assert.throws(() => apply(booked, 'cancel_reservation', {reservationId}), /已关闭取消预约/);
    const enabled = apply(booked, 'settings', {allowReservationCancel: true});
    assert.equal(apply(enabled, 'cancel_reservation', {reservationId})[field], null);
  }
});
