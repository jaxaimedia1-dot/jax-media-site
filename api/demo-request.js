// Vercel serverless function: validates a missed-call follow-up demo request on the server and emails it to the business.
// It only sends when RESEND_API_KEY, DEMO_REQUEST_TO and DEMO_REQUEST_FROM are configured. Without them it
// answers 503 "not_configured" so the page can fall back to a mailto link instead of pretending it worked.

const hits = new Map(); // best-effort per-instance rate limit (resets when the instance restarts)
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;

function clean(v, max) {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
}

function validate(b) {
  const out = {
    name: clean(b.name, 120),
    business: clean(b.business, 160),
    email: clean(b.email, 200),
    phone: clean(b.phone, 40),
    website: clean(b.website, 200),
    locations: clean(b.locations, 20),
    message: typeof b.message === 'string' ? b.message.replace(/\u0000/g, '').trim().slice(0, 2000) : '',
  };
  const bad = [];
  if (out.name.length < 2) bad.push('name');
  if (out.business.length < 2) bad.push('business');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) bad.push('email');
  const digits = out.phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) bad.push('phone');
  if (out.website && !/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(out.website)) bad.push('website');
  if (b.consent !== true) bad.push('consent');
  return { out, bad };
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch (e) {
    return false;
  }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: 'forbidden' });

  let b = req.body;
  if (typeof b === 'string') {
    try { b = JSON.parse(b); } catch (e) { b = null; }
  }
  if (!b || typeof b !== 'object') return res.status(400).json({ error: 'invalid_body' });

  // spam traps: filled honeypot or an impossibly fast submit are acknowledged but dropped
  if (clean(b.company2, 50) || (Number(b.elapsed) || 0) < 2500) return res.status(200).json({ ok: true });

  const ip = clean(String(req.headers['x-forwarded-for'] || '').split(',')[0], 64) || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_HITS) return res.status(429).json({ error: 'rate_limited' });
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 2000) hits.clear();

  const { out, bad } = validate(b);
  if (bad.length) return res.status(400).json({ error: 'invalid', fields: bad });

  const key = process.env.RESEND_API_KEY;
  const to = process.env.DEMO_REQUEST_TO;
  const from = process.env.DEMO_REQUEST_FROM;
  if (!key || !to || !from) return res.status(503).json({ error: 'not_configured' });

  const text = [
    'New missed-call follow-up demo request',
    '',
    `Name: ${out.name}`,
    `Business: ${out.business}`,
    `Email: ${out.email}`,
    `Phone: ${out.phone}`,
    `Website: ${out.website || '-'}`,
    `Locations: ${out.locations || '-'}`,
    '',
    out.message || '(no message)',
    '',
    'The requester agreed to be contacted about this demo request.',
  ].join('\n');

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: to.split(',').map((s) => s.trim()).filter(Boolean), reply_to: out.email, subject: `Missed-call follow-up demo request — ${out.business}`, text }),
    });
    if (!r.ok) {
      console.error('demo-request: email provider returned', r.status);
      return res.status(502).json({ error: 'delivery_failed' });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('demo-request: email provider unreachable');
    return res.status(502).json({ error: 'delivery_failed' });
  }
};
