# Happie Foundation — Development Blueprint v1.2

**Date:** 17 November 2026
**Project:** NGO website and management platform for Happie Foundation (India)
**Stack:** MERN + TypeScript
**Languages:** English first; Hindi and Marathi in v2 (multilingual-ready from day one)

> **Core principle:** Build a reliable NGO website and management platform first. WhatsApp, payment gateway, Hindi/Marathi content and the AI assistant come after the core content, donation and volunteer workflows are live.

---

## Changes from v1.1

| # | Change | Reason |
|---|---|---|
| 1 | Release split into **v1 (M1–M5 + M9)** and **v2** | One volunteer developer on shifts; ship something usable first |
| 2 | WhatsApp notifications moved to v2 | Meta business verification, template approval and per-conversation cost |
| 3 | No speculative payment-gateway adapter; a thin `paymentService` boundary only | Write the adapter when the provider is chosen |
| 4 | Hosting changed to **Vercel (client) + Google Cloud Run `asia-south1` (API) + MongoDB Atlas Mumbai region** | Render free tier sleeps for 30–60s; India-region latency; Google Cloud career goal |
| 5 | API is served **same-site** (Vercel rewrite `/api/*` or `api.<domain>`) | Cross-site session cookies are blocked by Safari and increasingly by other browsers |
| 6 | Donation screenshots stored as **private Cloudinary assets** and deleted after verification | They can show names, bank names and balances |
| 7 | Added `subscribers` and `notifications` collections; `payments.donationId` link | Event announcements had no subscriber store; notifications need retries |
| 8 | One translation pattern everywhere: embedded `{ en, hi, mr }` | v1.1 mixed embedded objects and a `language` field |
| 9 | Admin recovery path documented; email-based reset moved to M5 (after email exists) | Single super admin is a lock-out risk; reset depends on email |
| 10 | Tests required in every milestone | Catch regressions early; Claude Code writes tests on request |
| 11 | 80G / PAN handling marked as an open decision | Changes the donation form and data sensitivity |

---

## 1. Confirmed configuration

| Decision | Configuration |
|---|---|
| Organisation | Happie Foundation (India) |
| Ownership | Domain, hosting, Cloudinary, email, payment and bank accounts are owned by the foundation |
| Donations (v1) | UPI QR + UPI deep-link button + donor confirmation form (UTR) |
| Donations (v2) | Online payment gateway (provider not yet chosen) |
| Administration | One Super Administrator, created by seed script; no public registration |
| Notifications (v1) | Email |
| Notifications (v2) | WhatsApp Business Platform |
| Languages | English in v1; Hindi and Marathi content in v2; schema and UI multilingual-ready from M1 |
| Events | View only; no event registration |
| AI assistant | v2; informational only; not an agent; API cost paid by the project contributor |
| Image storage | Cloudinary (public assets for site images; private assets for donation screenshots) |
| Database | MongoDB Atlas, Mumbai region |

## 2. Technology stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React + TypeScript (Vite) | Public site, admin dashboard, chat widget (v2) |
| Styling | Tailwind CSS | Responsive design system |
| Routing | React Router | Public and protected admin routes |
| i18n | i18next + react-i18next | UI strings (English in v1) |
| Backend | Node.js + Express + TypeScript | REST API at `/api/v1`, business logic, integrations |
| Validation | Zod | Request validation, shared types where useful |
| Database | MongoDB Atlas + Mongoose | Records and dynamic content |
| Auth | bcrypt + `express-session` + `connect-mongo`, HTTP-only Secure cookies | Super Administrator sessions |
| Images | Cloudinary | Events, gallery, banners, QR image, private screenshots |
| Email | Provider behind a `NotificationService` interface (e.g. Resend or SMTP via Nodemailer) | Transactional email |
| Testing | Vitest + React Testing Library (client); Jest or Vitest + Supertest (server) | Tests in every milestone |
| Hosting | Vercel (client); Google Cloud Run `asia-south1` (API, Docker) | Deployment |
| Version control | Git + GitHub | Source control |
| AI (v2) | OpenAI API | Grounded answers from approved content |

## 3. Architecture

```
React + TypeScript client (Vercel)
  Public website · Admin dashboard · Chat widget (v2)
        │   same-site requests to /api/v1 (Vercel rewrite or api.<domain>)
        ▼
Node.js + Express API (Cloud Run, asia-south1)
  Auth · Validation · Business logic · Permissions
        │
        ▼
MongoDB Atlas (Mumbai) · Cloudinary · Email provider
v2: Payment gateway · WhatsApp · OpenAI
```

Secrets and provider credentials never appear in client code.

### Repository structure

```
happie-foundation/
├── CLAUDE.md
├── README.md
├── .gitignore
├── docs/
│   ├── BLUEPRINT.md
│   ├── API.md
│   └── DATABASE.md
├── client/
│   ├── .env.example
│   └── src/
│       ├── assets/  components/  layouts/  pages/
│       ├── services/  hooks/  locales/  types/
│       └── App.tsx
└── server/
    ├── .env.example
    ├── Dockerfile
    └── src/
        ├── config/  middleware/  integrations/  utils/
        ├── modules/
        │   ├── auth/  events/  donations/  volunteers/  contacts/
        │   ├── gallery/  pages/  faqs/  settings/  subscribers/
        │   └── notifications/
        ├── scripts/        # seed-admin, seed-placeholder-content
        ├── app.ts
        └── server.ts
```

Each module owns its routes, Zod schemas, service logic, Mongoose model and tests.

## 4. Database design

Translatable fields always use one shape: `{ en: string, hi?: string, mr?: string }`.

| Collection | Main properties |
|---|---|
| `admins` | email, passwordHash, role (`super_admin`), lastLogin, status |
| `events` | title*, slug, description*, startsAt, endsAt, location*, coverImage {url, publicId}, gallery [{url, publicId}], status (`draft`/`published`) |
| `donations` | donorName, email, phone, amount, currency (`INR`), method (`upi`/`gateway`), utr, screenshot {publicId} (private), pan? (only if 80G confirmed), status (`pending`/`verified`/`rejected`), reviewedBy, reviewedAt, submittedAt |
| `payments` (v2) | donationId, provider, orderId, transactionId, amount, currency, paymentStatus, webhookEventId |
| `volunteers` | name, email, phone, city, skills, interests, availability, status, consentAt |
| `contacts` | name, email, subject, message, status, consentAt, createdAt |
| `subscribers` | email, phone?, channels (`email`/`whatsapp`), consentAt, unsubscribedAt, unsubscribeToken |
| `gallery` | title*, image {url, publicId}, category, eventId?, displayOrder |
| `pages` | key (`home`/`about`/`privacy`), sections [{ key, heading*, body* }], status |
| `faqs` | question*, answer*, order, status (approved source for AI in v2) |
| `settings` | singleton: upiId, payeeName, qrImage {url, publicId}, bankDetails, fcraRegistered (bool), donationNotice*, socialLinks, contactDetails |
| `notifications` | channel, to, template, data, status (`queued`/`sent`/`failed`), attempts, lastError, sentAt |
| `auditLogs` | adminId, action, resource, resourceId, timestamp, metadata |

`*` = translatable field.

### Data protection

- Never store passwords in plain text, card numbers or payment credentials.
- Donor and volunteer records are visible to the Super Administrator only.
- Donation screenshots: private Cloudinary delivery, short-lived signed URLs for admin viewing, deleted after verification or rejection.
- Retention: donation submissions and contact enquiries reviewed for deletion after a defined period (to be confirmed with trustees; suggestion 24 months, unless tax records require longer).
- MongoDB stores image URLs, public IDs and metadata only.
- Comply with India's Digital Personal Data Protection Act 2023: privacy notice, consent capture, purpose limitation.

## 5. Donations

### v1 — UPI workflow

1. Visitor opens Donate and sees the official QR code, payee name and the donation notice from `settings`.
2. On mobile, a **Pay with UPI** button opens a UPI app via `upi://pay?pa=<upiId>&pn=<payeeName>&am=<amount>&cu=INR`. Preset amounts (₹500, ₹1000, ₹2500) plus custom.
3. Visitor pays in their UPI app.
4. Visitor submits name, email, phone, amount, UTR and an optional screenshot.
5. Backend creates a `pending` donation record and queues an admin email.
6. Super Administrator checks the UTR against the bank statement and marks it `verified` or `rejected`.
7. The decision is audit-logged, the screenshot is deleted, and the donor gets an email.

### v2 — Gateway workflow

1. Backend creates an order with the selected provider through `paymentService`.
2. Visitor pays in the provider's hosted checkout.
3. Provider sends a webhook; the backend verifies the signature and transaction state.
4. Only a verified server-side result marks a payment successful. Idempotent on `webhookEventId`.

### Controls and compliance

- A UTR is a donor-submitted reference, not proof of payment.
- AI never generates or infers UPI IDs, bank details or payment instructions.
- Payment details come only from `settings`, edited by the Super Administrator.
- **FCRA:** if `settings.fcraRegistered` is false, the Donate page shows "Donations accepted from Indian citizens and residents only." Trustees or their CA confirm the wording before launch.
- Legal review before launch.

## 6. Notifications

| Trigger | Recipient | v1 channel |
|---|---|---|
| New donation submission | Admin | Email |
| Donation verified / rejected | Donor | Email |
| New volunteer application | Admin | Email |
| Application received | Volunteer | Email |
| New contact enquiry | Admin | Email |
| Admin password reset | Admin | Email |
| Event published | Opted-in subscribers | v2 (email + WhatsApp) |

- One `NotificationService` interface; email in v1, WhatsApp added in v2 without touching callers.
- Every send is written to `notifications` first, then attempted; failures retry (max 3 attempts) via a protected `/api/v1/internal/notifications/retry` endpoint called by Cloud Scheduler.
- A notification failure never undoes a form submission or a verification.

```ts
interface NotificationService {
  send(channel: 'email' | 'whatsapp', to: string, template: string, data: Record<string, unknown>): Promise<void>;
}
```

## 7. Multilingual strategy

- All UI strings go through i18next from M2, even in English-only v1.
- All dynamic content uses the `{ en, hi, mr }` shape; the API returns the requested language with English fallback.
- Selected language persists in `localStorage` (wrapped in try/catch).
- v2: Hindi and Marathi content, Devanagari font testing (e.g. Noto Sans Devanagari), fluent human review of donation, privacy and legal text.

## 8. Security and reliability

| Area | Requirement |
|---|---|
| Admin auth | bcrypt; server sessions in MongoDB; HTTP-only, Secure, SameSite=Lax cookies; login rate limiting; session rotation on login |
| Same-site API | Vercel rewrite `/api/*` → Cloud Run, or `api.<domain>` on the same registrable domain |
| Authorisation | Every admin route checks the session and role on the server |
| API | Zod validation, request size limits, HTTPS, strict CORS, `helmet`, rate limits on public forms |
| Spam | Honeypot field + rate limit on contact, volunteer and donation forms |
| Uploads | Validate MIME type and size server-side; upload to Cloudinary from the server or via signed upload |
| Secrets | Environment variables / Google Secret Manager; `.env` never committed |
| Privacy | Collect only what is needed; consent timestamps; privacy page |
| Monitoring | Structured logs (Cloud Logging), admin audit log, failed-login alerts |
| Backups | Atlas backups enabled; restore procedure tested once before launch |

### Admin bootstrap and recovery

- Initial admin created by `npm run seed:admin` using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the environment, run once.
- Recovery if the password is lost and email reset fails: someone with access to the server environment re-runs `seed:admin --reset`. Documented in README and handed to the trustees.
- Email-based password reset is added in M5 once email exists.

## 9. AI assistant (v2)

- Visitor-support only: no actions, no admin access, no form submission, no payments.
- Answers only from published pages, approved FAQs and published events. The content is small enough to place directly in the prompt; no vector database needed at first.
- Never invents events, contacts, bank details, UPI IDs or donation instructions; donation questions get a link to the Donate page.
- Unknown questions → "I can't confirm that" + link to Contact Us.
- Server-side API key, input length limit, per-IP rate limit, monthly spending cap.
- No donor or volunteer personal data sent to the AI provider.
- Site works fully when the AI is unavailable.
- Answers in the visitor's selected language.

## 10. Roadmap

### v1 (first release)

| Milestone | Deliverables |
|---|---|
| M1 – Foundation | Repo, Express + TS API, MongoDB, error handling, validation, health check, test setup; React + TS client, Tailwind, Router, layouts, placeholder routes, i18next |
| M2 – Content models + public APIs | Mongoose models, translation pattern, public read APIs, placeholder seed data |
| M3 – Admin auth | Seed admin, sessions, login/logout, protected routes, audit logs, rate limiting |
| M4 – Content management | Admin CRUD for events, gallery, pages, FAQs, settings; Cloudinary; public pages wired to the API |
| M5 – Core workflows | Donation (UPI) submission and verification, volunteers, contacts, email notifications with retry, password reset, privacy page |
| M9 – Production | Docker, Cloud Run, Vercel, security review, backups, monitoring, handover docs |

### v2

| Milestone | Deliverables |
|---|---|
| M6 – WhatsApp + subscribers | WhatsApp Business Platform, templates, subscriber opt-in/out, event announcements |
| M7 – Languages | Hindi and Marathi content and layout testing |
| M8 – AI assistant | Grounded chatbot with guardrails and cost controls |
| M10 – Payment gateway | Provider adapter, webhooks, reconciliation |

## 11. Open decisions

| Item | Current position | Resolve before |
|---|---|---|
| Domain | To be confirmed (foundation-owned) | Launch |
| 80G / 12A registration | Unknown; decides whether PAN is collected and receipts issued | M5 |
| FCRA registration | Unknown; decides the donation notice | M5 |
| UPI QR | Must be a foundation-owned merchant/business QR | UPI going live |
| Email provider | Resend or SMTP | M5 |
| Data retention period | Suggest 24 months; trustees to confirm | Launch |
| Brand identity | Existing logo/colours or new | M4 UI work |
| Real content | Mission, story, photos, contacts, events | Launch |
| Payment gateway / WhatsApp provider | Not chosen | v2 |

## 12. Definition of done — v1

- All public pages responsive on mobile and desktop, showing approved content.
- Super Administrator can log in securely and manage events, gallery, pages, FAQs and donation settings.
- Published events appear publicly without a redeploy.
- Visitors can submit donation confirmations, volunteer applications and contact enquiries.
- Admin can review, verify or reject donations and manage volunteers and enquiries.
- Email notifications work, with retries.
- Donation screenshots are private and deleted after review.
- Every milestone has passing tests.
- Deployed on Vercel + Cloud Run (`asia-south1`) with Atlas Mumbai, backups enabled and a tested restore.
- README covers local setup, deployment, admin recovery and handover.
