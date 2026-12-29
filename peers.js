const ARTICLES_URL = process.env.ARTICLES_URL || 'http://localhost:3001';
const USERS_URL = process.env.USERS_URL || 'http://localhost:3003';
const PAYMENTS_URL = process.env.PAYMENTS_URL || 'http://localhost:3004';
const MEDIA_URL = process.env.MEDIA_URL || 'http://localhost:3005';
const NOTIFICATIONS_URL = process.env.NOTIFICATIONS_URL || 'http://localhost:3002';

// Keep optional lookups and delivery inside the current trace, with no retries.
async function request(url, options) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(1500),
      ...options,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return data;
  } catch (err) {
    console.warn(`[peers] ${url} failed: ${err.message}`);
  }
}

async function getUser(id) {
  const data = await request(`${USERS_URL}/users/${encodeURIComponent(id)}`);
  return data?.user;
}

async function notify(event, user, details) {
  if (!user?.id) return;
  const recipient = user.email ? user : await getUser(user.id);
  if (!recipient) return;
  await request(`${NOTIFICATIONS_URL}/notify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, user: { id: recipient.id, email: recipient.email }, ...details }),
  });
}

module.exports = {
  ARTICLES_URL, MEDIA_URL, PAYMENTS_URL, USERS_URL,
  getUser,
  notify,
  getPreferences: id => request(`${USERS_URL}/users/${encodeURIComponent(id)}/preferences`),
  getTransactions: id => request(`${PAYMENTS_URL}/payments/transactions/${encodeURIComponent(id)}`),
  getMedia: id => request(`${MEDIA_URL}/media/${encodeURIComponent(id)}`),
};
