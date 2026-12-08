# Missed-call follow-up sections: setup and status

## What exists (Phase 1: public marketing content)
- Homepage sections (`#missed-calls` through `#mc-demo` in `index.html`): intro with a labeled sample-data preview, problem,
  how it works, features (AI answering and automated booking marked "Coming soon"), proposed plans, FAQ, demo request form
- `/login/`: clearly marked "not yet enabled"
- `/privacy/` and `/terms/`: DRAFT placeholders for legal review, not legally approved
- `api/demo-request.js`: server-side validation and email delivery for the demo form

## Demo form delivery
The form posts to `/api/demo-request`. Until email delivery is configured the endpoint answers 503 and the page offers a
prefilled "send by email" button. Nothing is reported as submitted unless the server accepted it.
To enable delivery, add these in Vercel → Settings → Environment Variables (see `.env.example`):
`RESEND_API_KEY`, `DEMO_REQUEST_TO`, `DEMO_REQUEST_FROM` (a sender on a domain verified with the email provider).
Rate limiting is best-effort per server instance. Add a shared store if abuse appears.

## Not built yet (needs your decisions or credentials)
Dashboard, Supabase database and row-level security, authentication, Stripe billing, Twilio phone/SMS webhooks,
opt-out handling. None are claimed anywhere on the site.

## Before launching to customers
Legal review of privacy and terms, messaging compliance and provider registration, final pricing and onboarding fee,
a pilot business test, and confirming the support email.
