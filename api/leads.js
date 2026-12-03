import { kv } from '@vercel/kv';
import { timingSafeEqual } from 'crypto';

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export default async function handler(req, res) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    return res.status(500).json({ error: 'Admin access is not configured.' });
  }

  const provided =
    (req.headers.authorization || '').replace(/^Bearer\s+/i, '') ||
    (typeof req.query.secret === 'string' ? req.query.secret : '');
  if (!safeEqual(provided, secret)) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  const leadTokens = await kv.lrange('leads:index', 0, -1);
  const leads = [];
  for (const token of leadTokens) {
    const lead = await kv.get(`lead:${token}`);
    if (lead) leads.push({ token, ...lead });
  }

  const optoutIds = await kv.lrange('optouts:index', 0, -1);
  const optouts = [];
  for (const id of optoutIds) {
    const stored = await kv.get(`optout:${id}`);
    if (stored) {
      const { token: _token, ...filing } = stored;
      optouts.push(filing);
    }
  }

  return res.status(200).json({ leads, optouts });
}
