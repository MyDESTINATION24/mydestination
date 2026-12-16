// Run: node middlewares/__tests__/readOnlyAdmin.test.mjs
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-only-secret';
const { createReadOnlyAdminGuard, readOnlySocketFilter } = await import('../readOnlyAdmin.js');

const lookup = async (id) => {
  if (id === 'db-down') throw new Error('db down');
  return id === 'viewer';
};
const app = express();
app.use('/api', createReadOnlyAdminGuard(lookup));
app.use((_req, res) => res.json({ reached: true }));
app.use((_err, _req, res, _next) => res.status(500).json({ failed: true }));
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

const sign = (id, role, extra = {}) => jwt.sign({ id, sub: id, role, ...extra }, process.env.JWT_SECRET);
const viewer = sign('viewer', 'admin');
const call = async (method, path, token, scheme = 'Bearer') => {
  const res = await fetch(base + path, { method, headers: token ? { Authorization: `${scheme} ${token}` } : {} });
  return res.status;
};

try {
  // Changes are refused in every panel, whatever the method.
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const path of ['/api/admin/delete-user', '/api/taxi/admin/users/1', '/api/v1/admin/wallet/users/1/adjust', '/api/wedding/admin/venues', '/api/cms/landing-page', '/api/some-future-route']) {
      assert.equal(await call(method, path, viewer), 403, `${method} ${path}`);
    }
  }
  // Ways around it: another role name, upper case, another scheme word, a stale "not read-only" claim.
  assert.equal(await call('DELETE', '/api/taxi/admin/users/1', sign('viewer', 'super-admin')), 403);
  assert.equal(await call('DELETE', '/api/taxi/admin/users/1', sign('viewer', 'SuperAdmin')), 403);
  assert.equal(await call('DELETE', '/api/taxi/admin/users/1', viewer, 'Token'), 403);
  assert.equal(await call('PUT', '/api/admin/hotel-status', sign('viewer', 'admin', { readOnly: false })), 403);
  assert.equal(await call('POST', '/api/admin/auth/admin/login', viewer), 403);

  // Viewing works, except pages that hand out keys.
  assert.equal(await call('GET', '/api/admin/users', viewer), 200);
  assert.equal(await call('GET', '/api/taxi/admin/integration-settings/map', viewer), 200);
  for (const page of ['payment-gateways', 'payment-settings', 'sms', 'firebase', 'mail', 'SMS/', 'mapping']) {
    assert.equal(await call('GET', `/api/taxi/admin/integration-settings/${page}`, viewer), 403, page);
    assert.equal(await call('GET', `/api/v1/admin/integration-settings/${page}`, viewer), 403, page);
  }

  // Signing in still works with an old view-only token in the browser.
  assert.equal(await call('POST', '/api/auth/admin/login', viewer), 200);

  // Everyone else is untouched.
  const full = sign('boss', 'superadmin');
  assert.equal(await call('DELETE', '/api/admin/delete-user', full), 200);
  assert.equal(await call('GET', '/api/taxi/admin/integration-settings/sms', full), 200);
  assert.equal(await call('POST', '/api/bookings', sign('viewer', 'user')), 200);
  assert.equal(await call('POST', '/api/bookings'), 200);
  assert.equal(await call('POST', '/api/bookings', 'garbage'), 200);

  // If the check itself fails, the change does not go through.
  assert.equal(await call('DELETE', '/api/admin/delete-user', sign('db-down', 'admin')), 500);

  // Sockets: may subscribe, may not send.
  const emitted = [];
  const filter = readOnlySocketFilter({ emit: (...args) => emitted.push(args) });
  const passes = (event) => { let ok = false; filter([event, {}], () => { ok = true; }); return ok; };
  assert.equal(passes('chat:join'), true);
  assert.equal(passes('ride:join'), true);
  for (const event of ['chat:send', 'chat:read', 'ride:message:send', 'anything:new']) assert.equal(passes(event), false, event);
  assert.equal(emitted.length, 4);

  console.log('readOnlyAdmin: all checks passed');
} finally {
  server.close();
}
