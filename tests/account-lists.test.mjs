import test from 'node:test';
import assert from 'node:assert/strict';
import { accountListCounts, accountListStatus, accountStatusLabel } from '../src/lib/accountStatus.js';

test('account lists separate accepted, declined, pending, and banned accounts without counting admins', () => {
  const rows = [
    { role: 'admin', status: 'approved' },
    { role: 'teacher', status: 'approved' },
    { role: 'student', status: 'approved', details: { accessRestriction: { banned: true } } },
    { role: 'student', status: 'pending' },
    { role: 'teacher', status: 'rejected' },
  ];
  assert.deepEqual(accountListCounts(rows), { all: 4, pending: 1, approved: 1, rejected: 1, banned: 1 });
  rows[2].details.accessRestriction.banned = false;
  assert.deepEqual(accountListCounts(rows), { all: 4, pending: 1, approved: 2, rejected: 1, banned: 0 });
  rows[3].status = 'approved';
  assert.equal(accountListCounts(rows).approved, 3);
  assert.equal(accountListCounts(rows).pending, 0);
  assert.equal(accountStatusLabel('approved'), 'Accepted');
  assert.equal(accountStatusLabel('rejected'), 'Declined');
});

test('admin list links retain a selected status through URLs and reject unknown filters', () => {
  for (const status of ['all', 'pending', 'approved', 'rejected', 'banned']) {
    assert.equal(accountListStatus(`?status=${status}`), status);
  }
  assert.equal(accountListStatus('?status=unknown'), 'all');
  assert.equal(accountListStatus('?registration=example', 'pending'), 'pending');
  assert.deepEqual(accountListCounts([]), { all: 0, pending: 0, approved: 0, rejected: 0, banned: 0 });
});
