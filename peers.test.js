const { test } = require('node:test');
const assert = require('node:assert/strict');

process.env.USERS_URL = 'http://users:3003';
process.env.NOTIFICATIONS_URL = 'http://notifications:3002';
process.env.PAYMENTS_URL = 'http://payments:3004';
process.env.MEDIA_URL = 'http://media:3005';
const { notify, getPreferences, getTransactions, getMedia } = require('./peers');

test('delivery resolves a recipient directly and sends one notification', async t => {
  const user = { id: 'u-001', email: 'alice@example.com' };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ user }));
  await notify('payment_charged', { id: user.id }, { amount: 999 });

  const calls = fetch.mock.calls.map(call => call.arguments);
  assert.deepEqual(calls.map(([url]) => url), [
    'http://users:3003/users/u-001',
    'http://notifications:3002/notify',
  ]);
  assert.equal(calls[1][1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[1][1].body), { event: 'payment_charged', user, amount: 999 });
  for (const [, options] of calls) assert.ok(options.signal instanceof AbortSignal);
});

test('peer lookups use service URLs and keep IDs in a single path segment', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await getPreferences('u-001');
  await getTransactions('u-001');
  await getMedia('cover/1?x');
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [
    'http://users:3003/users/u-001/preferences',
    'http://payments:3004/payments/transactions/u-001',
    'http://media:3005/media/cover%2F1%3Fx',
  ]);
});

test('failed peers do not reject the original operation or retry delivery', async t => {
  t.mock.method(console, 'warn', () => {});
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }));
  await notify('media_uploaded', { id: 'u-001' }, { media_id: 'm1' });
  assert.equal(fetch.mock.callCount(), 1);

  fetch.mock.mockImplementation(async () => { throw new Error('offline'); });
  await notify('article_created', { id: 'u-001', email: 'alice@example.com' }, {});
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(fetch.mock.calls[1].arguments[0], 'http://notifications:3002/notify');
});
