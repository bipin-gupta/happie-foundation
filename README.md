# Happie Foundation

The website and management platform for Happie Foundation: a public site plus a Super Administrator dashboard.

- `client/`: React + TypeScript (Vite), deployed to Vercel
- `server/`: Node.js + Express + TypeScript API at `/api/v1`, deployed to Google Cloud Run (`asia-south1`)
- Database: MongoDB Atlas (Mumbai region)

The plan is in [docs/BLUEPRINT.md](docs/BLUEPRINT.md). The API is described in [docs/API.md](docs/API.md) and the database in [docs/DATABASE.md](docs/DATABASE.md).

## Local setup

You need Node.js 22.22 or newer and a MongoDB Atlas database. Add your IP to the cluster's Network Access list.

```bash
# Server: terminal 1
cd server
npm install
cp .env.example .env          # then fill in MONGODB_URI, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
                              # (and CLOUDINARY_* to enable image uploads)
npm run seed:admin            # creates the Super Administrator (once)
npm run seed:content          # optional: placeholder content for development
npm run dev                   # http://localhost:8080

# Client: terminal 2
cd client
npm install
npm run dev                   # http://localhost:5173 (proxies /api to the server)
```

Sign in at http://localhost:5173/admin/login. After seeding the admin, delete `ADMIN_PASSWORD` from `server/.env`.

Tests: run `npm test` in `server/` and in `client/`. Server tests use an in-memory MongoDB, so they don't need Atlas.

## Admin accounts

There is exactly **one** Super Administrator, and **no sign-up page**. The account is created and recovered only with a script, by someone who has access to the server's environment variables.

Passwords must be at least 12 characters, and at most 72 bytes because bcrypt ignores anything longer. They can't contain the email name or common words like "password" or "admin". A long passphrase, such as four random words, is ideal.

### Creating the admin (first time)

1. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment (`server/.env` locally).
2. Run `npm run seed:admin` in `server/`. It refuses to run if an admin already exists.
3. Remove `ADMIN_PASSWORD` from the environment.

### Admin recovery (lost password)

Use this when the admin can't sign in and the email-based reset doesn't work or doesn't exist yet. Email reset arrives in milestone M5.

**Who can do this:** anyone with access to the production environment variables (Google Cloud project) and the MongoDB connection string. The trustees should keep a record of who has that access.

1. Choose a new strong password and share it with the admin through a secure channel, not plain email or chat.
2. Run the reset with `ADMIN_EMAIL` set to the **existing** admin's email and `ADMIN_PASSWORD` set to the new password:
   - **Locally, against the production database:** temporarily put the production `MONGODB_URI`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`, then run:
     ```bash
     cd server
     npm run seed:admin -- --reset
     ```
   - **From the deployed image** (Cloud Run job or a shell with the built app):
     ```bash
     node dist/scripts/seed-admin.js --reset   # or: npm run seed:admin:dist -- --reset
     ```
     The exact Cloud Run job command is added when deployment is set up (M9).
3. The reset sets the new password and re-activates the account if it was disabled. It also **signs out every existing session**, so a stolen session stops working, and writes an `admin.password.reset` entry to the audit log.
4. **Remove `ADMIN_PASSWORD`** (and the production `MONGODB_URI`, if you used your machine) from the environment straight away.
5. Ask the admin to sign in. Review recent `auditLogs` entries, in particular `auth.login.failure`, for anything suspicious.

If you get "No admin with ADMIN_EMAIL …", the message shows a masked version of the existing admin's email. Set `ADMIN_EMAIL` to that address and run the reset again. The script never changes the admin's email.

## Security notes

### Sessions

Admins sign in with a server-side session stored in MongoDB. The browser holds only a random session ID, in an HTTP-only, `SameSite=Lax` cookie that is `Secure` in production. A session ends after a fixed 8 hours, at logout, or when the password is reset.

### Rate limiting

Sign-in is limited to **5 failed attempts per 15 minutes per IP + email**, plus **20 failed attempts per 15 minutes per IP**. The client IP comes from `X-Forwarded-For`, according to `TRUST_PROXY` (see `server/.env.example`).

> **Current limitation:** rate-limit counters live **in memory**. That means:
> - they are **per instance**. With several Cloud Run instances, each has its own counters, so the effective limit is multiplied by the number of instances;
> - they **reset whenever an instance restarts**, which happens on deploys, scale-to-zero and crashes.
>
> This is acceptable at our current scale, with one admin and low traffic. **Planned upgrade:** a MongoDB-backed rate-limit store, so counters are shared across instances and survive restarts. It's worth doing before the public forms (donations, volunteers, contact) go live, or if Cloud Run is set to more than one instance.
