// Vercel serverless function: validates a website enquiry on the server and emails it to the business.
// It only sends when RESEND_API_KEY, ENQUIRY_TO and ENQUIRY_FROM are configured. Without them it answers
// 503 "not_configured" so the page can offer email/WhatsApp instead of pretending the message was sent.

const SERVICES = ['Web Design', 'Website Redesign', 'AI Automation', 'AI Receptionist', 'Lead Generation', 'Digital Growth', 'Other'];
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
    service: clean(b.service, 40),
    budget: clean(b.budget, 60),
    page: clean(b.page, 80),
    message: typeof b.message === 'string' ? b.message.replace(/\u0000/g, '').trim().slice(0, 2000) : '',
  };
  const bad = [];
  if (out.name.length < 2) bad.push('name');
  if (out.business.length < 2) bad.push('business');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) bad.push('email');
  const digits = out.phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) bad.push('phone');
  if (!SERVICES.includes(out.service)) bad.push('service');
  if (out.message.length < 3) bad.push('message');
  if (b.needsConsent === true && b.consent !== true) bad.push('consent');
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

  // hidden field filled in: a bot. Acknowledge and drop.
  if (clean(b.company2, 50)) return res.status(200).json({ ok: true });
  // implausibly fast: refuse openly, so a real person is offered another way to send it
  if ((Number(b.elapsed) || 0) < 2000) return res.status(429).json({ error: 'too_fast' });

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
  const to = process.env.ENQUIRY_TO;
  const from = process.env.ENQUIRY_FROM;
  if (!key || !to || !from) return res.status(503).json({ error: 'not_configured' });

  const text = [
    'New website enquiry',
    '',
    `Name: ${out.name}`,
    `Business: ${out.business}`,
    `Email: ${out.email}`,
    `Phone: ${out.phone}`,
    `Service: ${out.service}`,
    `Budget: ${out.budget || '-'}`,
    `Sent from: ${out.page || '-'}`,
    '',
    out.message,
  ].join('\n');

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: to.split(',').map((s) => s.trim()).filter(Boolean), reply_to: out.email, subject: `Website enquiry: ${out.service} — ${out.business}`, text }),
    });
    if (!r.ok) {
      console.error('enquiry: email provider returned', r.status);
      return res.status(502).json({ error: 'delivery_failed' });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('enquiry: email provider unreachable');
    return res.status(502).json({ error: 'delivery_failed' });
  }
};
