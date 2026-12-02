# CLAUDE.md — Happie Foundation

## What this project is
A website and management platform for Happie Foundation, an Indian NGO. Public site (Home, About, Events, Donate, Volunteer, Gallery, Contact, Privacy) plus a Super Administrator dashboard. The full plan is in `docs/BLUEPRINT.md`. Read it before starting any task.

## Who I am and how we work
I'm Bipin, the developer. You are my pair programmer, not an autonomous agent.
- Before writing code, show me a short plan and wait for my OK.
- Work on **one task at a time**. When the task's acceptance criteria are met, stop and report. Do not start the next task.
- When you make a non-obvious decision (library choice, pattern, trade-off), explain it in 1–2 sentences so I learn it.
- If something in the blueprint looks wrong or unclear, ask. Don't guess.

## Stack
- `client/`: React + TypeScript (Vite), Tailwind CSS, React Router, i18next, Vitest + React Testing Library
- `server/`: Node.js + Express + TypeScript, Mongoose, Zod, express-session + connect-mongo, Jest/Vitest + Supertest
- MongoDB Atlas, Cloudinary, email provider behind `NotificationService`
- Deploy: client on Vercel, server on Google Cloud Run (`asia-south1`) via Docker

## Conventions
- TypeScript strict mode in both apps. No `any` without a comment explaining why.
- API is versioned at `/api/v1`. JSON responses: `{ data }` on success, `{ error: { code, message } }` on failure.
- Server code is organised by module in `server/src/modules/<name>/` with `*.routes.ts`, `*.schema.ts` (Zod), `*.service.ts`, `*.model.ts`, `*.test.ts`.
- Routes stay thin; business logic lives in services.
- Translatable fields always use `{ en: string, hi?: string, mr?: string }`.
- All UI text goes through i18next (`t('key')`), even in English.
- Components are function components with hooks. Keep pages thin; reusable UI in `components/`.
- Use Conventional Commit messages (`feat:`, `fix:`, `test:`, `chore:`).

## Hard rules
- **Never invent foundation data**: no made-up addresses, phone numbers, team members, UPI IDs, bank details or donation figures. Use clearly labelled placeholders like `[FOUNDATION_PHONE]`.
- Payment details come **only** from the `settings` collection, never hard-coded.
- Never commit secrets. All config through environment variables, documented in `.env.example`.
- Never expose secrets or provider keys in client code.
- Donation screenshots are **private** Cloudinary assets and are deleted after review.
- Every new feature ships with tests. Run the tests and show me they pass before reporting done.
- Do not add dependencies without telling me why.
- Do not build v2 features (WhatsApp, payment gateway, AI chatbot, Hindi/Marathi content) unless the task says so.

## Commands
Run the server and client in two terminals; the client proxies `/api` to the server.

- Server setup: `cd server && npm install && cp .env.example .env` (then fill in `.env`)
- Server dev: `cd server && npm run dev` (tsx watch, loads `server/.env`, port 8080)
- Server tests: `cd server && npm test` (`npm run test:watch` for watch mode; uses an in-memory MongoDB via mongodb-memory-server, no Atlas needed)
- Create the Super Admin: `cd server && npm run seed:admin` (reads ADMIN_EMAIL/ADMIN_PASSWORD; `-- --reset` for recovery, see README)
- Seed placeholder content (dev only): `cd server && npm run seed:content` (`-- --reset` deletes existing content first; refuses in production)
- Server typecheck: `cd server && npm run typecheck`
- Server build / start: `cd server && npm run build && npm start` (runs `dist/server.js`; env vars must already be set, `.env` isn't loaded)
- Health check: `curl http://localhost:8080/api/v1/health`
- Client setup: `cd client && npm install` (optional: `cp .env.example .env.local` to change the proxy target)
- Client dev: `cd client && npm run dev` (http://localhost:5173, strict port; proxies `/api` → `API_PROXY_TARGET`, default `http://localhost:8080`)
- Client tests: `cd client && npm test` (`npm run test:watch` for watch mode; fetch is mocked)
- Client typecheck / lint: `cd client && npm run typecheck` / `npm run lint` (oxlint)
- Client build / preview: `cd client && npm run build && npm run preview`
- Link-preview (Open Graph) check, no JavaScript: `node client/scripts/check-og.mjs <site-url> <event-slug>`
