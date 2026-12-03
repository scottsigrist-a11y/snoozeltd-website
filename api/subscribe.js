import { kv } from '@vercel/kv';
import { randomBytes } from 'crypto';

// No email verification: the visitor's details are captured on submit and
// stored as a lead for the distribution list. The thank-you / coming-soon
// message is shown immediately after submit — the lead is already stored
// by then, so nothing is lost by revealing it at that point.

const PLANS = ['Basic', 'Plus', 'Pro', 'Business'];
const BILLING_PERIODS = ['monthly', 'yearly'];

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const company = typeof body.company === 'string' ? body.company.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const plan = body.plan;
  const billingPeriod = body.billingPeriod;

  const errors = [];
  if (!name) errors.push('Full name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('A valid email address is required.');
  if (!phone) errors.push('Phone is required.');
  if (!title) errors.push('Title is required.');
  if (!PLANS.includes(plan)) errors.push('Please choose a plan.');
  if (!BILLING_PERIODS.includes(billingPeriod)) errors.push('Please choose a billing period.');
  if (plan === 'Business' && !company) errors.push('Company is required for the Business plan.');
  if (errors.length) return res.status(400).json({ error: errors.join(' ') });

  const id = randomBytes(16).toString('hex');
  const lead = {
    name,
    email,
    phone,
    company,
    title,
    plan,
    billingPeriod,
    status: 'captured',
    createdAt: new Date().toISOString(),
  };
  await kv.set(`lead:${id}`, lead);
  await kv.lpush('leads:index', id);

  return res.status(200).json({ ok: true });
}
