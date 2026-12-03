import { kv } from '@vercel/kv';
import { randomBytes } from 'crypto';

const DEVICE_TYPES = ['Phone', 'Tablet', 'Watch', 'Smart speaker', 'Car', 'Appliance', 'Other'];

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const body = req.body || {};

  // Step 1: file the device registration. The filing is stored as pending;
  // the contract is accepted in a second call (action: 'accept').
  if (body.action === 'file') {
    const deviceType = typeof body.deviceType === 'string' ? body.deviceType.trim() : '';
    const deviceName = typeof body.deviceName === 'string' ? body.deviceName.trim() : '';
    const brand = typeof body.brand === 'string' ? body.brand.trim() : '';
    const appName = typeof body.appName === 'string' ? body.appName.trim() : '';

    const errors = [];
    if (!DEVICE_TYPES.includes(deviceType)) errors.push('Please select a device type.');
    if (!deviceName) errors.push('Device name is required.');
    if (!brand) errors.push('Brand is required.');
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });

    const filingId = randomBytes(16).toString('hex');
    const token = randomBytes(32).toString('hex');
    const filing = {
      id: filingId,
      deviceType,
      deviceName,
      brand,
      appName,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    await kv.set(`optout:${filingId}`, { ...filing, token });
    await kv.lpush('optouts:index', filingId);

    return res.status(200).json({ ok: true, filingId, token });
  }

  // Step 2: accept the Opt-Out Contract, completing the filing.
  if (body.action === 'accept') {
    const filingId = typeof body.filingId === 'string' ? body.filingId : '';
    const token = typeof body.token === 'string' ? body.token : '';
    if (!filingId || !token) {
      return res.status(400).json({ error: 'Missing filing reference.' });
    }
    const stored = await kv.get(`optout:${filingId}`);
    if (!stored || stored.token !== token) {
      return res.status(404).json({ error: 'Filing not found.' });
    }
    if (stored.status !== 'accepted') {
      const { token: _token, ...filing } = stored;
      filing.status = 'accepted';
      filing.acceptedAt = new Date().toISOString();
      await kv.set(`optout:${filingId}`, filing);
    }
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: 'Unknown action.' });
}
