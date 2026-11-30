# API

Base path: `/api/v1`. The client calls it with a relative path. In development, Vite proxies it to the server; in production, a Vercel rewrite does.

## Conventions

**Success:**

```json
{ "data": … }
```

**Error:**

```json
{ "error": { "code": "NOT_FOUND", "message": "Event not found" } }
```

Validation errors also include `details`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "location": "query", "path": "lang", "message": "Invalid option: expected one of \"en\"|\"hi\"|\"mr\"" }]
  }
}
```

| Code | Status | When |
|---|---|---|
| `VALIDATION_ERROR` | 400 | invalid params, query or body |
| `INVALID_JSON` | 400 | malformed JSON body |
| `INVALID_CREDENTIALS` | 401 | login failed (the same response whatever the reason) |
| `UNAUTHENTICATED` | 401 | admin endpoint called without a valid session |
| `CROSS_SITE_REQUEST` | 403 | admin/auth mutation with a foreign `Origin` (or `Sec-Fetch-Site: cross-site`) |
| `GALLERY_FULL` | 409 | event already has 10 gallery images |
| `CONFLICT` | 409 | unique value already taken |
| `FILE_TOO_LARGE` | 413 | upload over 5 MB |
| `INVALID_FILE_TYPE` | 400 | upload isn't a real JPEG, PNG or WebP (checked from the file's bytes) |
| `FILE_REQUIRED` | 400 | upload endpoint called without an `image` file |
| `UPLOAD_FAILED` | 502 | Cloudinary rejected or failed the upload |
| `UPLOADS_NOT_CONFIGURED` | 503 | Cloudinary env vars not set (development only) |
| `NOT_FOUND` | 404 | unknown route, or the resource doesn't exist or isn't published |
| `PAYLOAD_TOO_LARGE` | 413 | body over 100 kb |
| `RATE_LIMITED` | 429 | too many requests (on routes that use the limiter) |
| `INTERNAL_ERROR` | 500 | unexpected error. No details in production. |

**Language:** every content endpoint accepts `?lang=en|hi|mr`, default `en`. Translatable fields come back as plain strings in that language, falling back to English. Any other value returns 400.

**Pagination** (where supported): `?page=` (≥ 1, default 1) and `?limit=` (≥ 1, default 10; values over 50 are clamped to 50). The response shape is:

```json
{ "data": { "items": [], "page": 1, "limit": 10, "total": 0, "totalPages": 0 } }
```

**Visibility:** public endpoints return `published` content only. Drafts answer exactly as if they didn't exist (404, or left out of lists). Image `publicId`s are never returned.

---

## Health

### `GET /health`

This always returns 200 while the process is up. `db` reports the real connection state. `uptime` is in seconds.

```json
{ "data": { "status": "ok", "db": "connected", "uptime": 42 } }
```

## Events

### `GET /events`

| Query | Values | Default |
|---|---|---|
| `status` | `upcoming` \| `past` | `upcoming` |
| `page`, `limit` | see pagination | 1, 10 |
| `lang` | `en` \| `hi` \| `mr` | `en` |

- `upcoming` is sorted by `startsAt` ascending (soonest first). It includes events in progress.
- `past` is sorted by `startsAt` descending (most recent first).
- List items leave out `gallery`.

```json
{
  "data": {
    "items": [
      {
        "id": "6b0da42d42040346d1e67514",
        "slug": "placeholder-event-1",
        "title": "Placeholder Event 1",
        "description": "[PLACEHOLDER: description for event 1]",
        "startsAt": "2026-12-07T16:28:29.384Z",
        "endsAt": "2026-12-07T22:28:29.384Z",
        "location": "[FOUNDATION_EVENT_LOCATION]",
        "coverImage": { "url": "https://placehold.co/800x600?text=Event%201" }
      }
    ],
    "page": 1,
    "limit": 10,
    "total": 3,
    "totalPages": 1
  }
}
```

`endsAt`, `location` and `coverImage` may be `null`.

### `GET /events/:slug`

Query: `lang`. Returns the same fields as a list item plus `gallery`. Returns 404 if the slug is unknown or the event is a draft.

```json
{
  "data": {
    "id": "6b0da42d42040346d1e67514",
    "slug": "placeholder-event-1",
    "title": "Placeholder Event 1",
    "description": "[PLACEHOLDER: description for event 1]",
    "startsAt": "2026-12-07T16:28:29.384Z",
    "endsAt": "2026-12-07T22:28:29.384Z",
    "location": "[FOUNDATION_EVENT_LOCATION]",
    "coverImage": { "url": "https://placehold.co/800x600?text=Event%201" },
    "gallery": [{ "url": "https://placehold.co/800x600?text=Event%201%20Photo%201" }]
  }
}
```

## Gallery

### `GET /gallery`

| Query | Values |
|---|---|
| `category` | optional; case-insensitive exact match |
| `eventId` | optional; 24-character hex ObjectId (otherwise 400) |
| `lang` | `en` \| `hi` \| `mr` |

Sorted by `displayOrder` ascending, then newest first. Not paginated yet.

```json
{
  "data": [
    {
      "id": "6b0da42d42040346d1e6751b",
      "title": "Placeholder Photo 1",
      "image": { "url": "https://placehold.co/800x600?text=Photo%201" },
      "category": "events",
      "eventId": "6b0da42d42040346d1e67517"
    }
  ]
}
```

## Pages

### `GET /pages/:key`

`key` is `home`, `about` or `privacy`. Query: `lang`. Returns 404 for an unknown key or a draft page.

```json
{
  "data": {
    "key": "about",
    "sections": [
      { "key": "section-1", "heading": "Placeholder about heading 1", "body": "[PLACEHOLDER: about page section 1 content]" }
    ],
    "updatedAt": "2026-11-30T16:28:29.399Z"
  }
}
```

## FAQs

### `GET /faqs`

Query: `lang`. Published FAQs sorted by `order` ascending.

```json
{
  "data": [
    { "id": "6b0da42d42040346d1e67523", "question": "Placeholder question 1?", "answer": "[PLACEHOLDER: answer 1]" }
  ]
}
```

## Settings

### `GET /settings/public`

Query: `lang`. Returns only the public fields. Bank details, asset IDs and other internal fields are never included. Returns 404 if settings haven't been configured yet. Unset fields are `null`.

```json
{
  "data": {
    "payeeName": "[FOUNDATION_PAYEE_NAME]",
    "upiId": "[FOUNDATION_UPI_ID]",
    "qrImage": null,
    "donationNotice": "[PLACEHOLDER: donation notice, to be confirmed by trustees/CA]",
    "fcraRegistered": false,
    "socialLinks": [{ "platform": "facebook", "url": "[FOUNDATION_FACEBOOK_URL]" }],
    "contactDetails": { "email": "[foundation_email]", "phone": "[FOUNDATION_PHONE]", "address": "[FOUNDATION_ADDRESS]" }
  }
}
```

## Auth (Super Administrator)

Sessions use the `hf.sid` cookie: HTTP-only, `SameSite=Lax`, `Secure` in production. The cookie lasts 8 hours from login, a fixed lifetime that activity doesn't extend. The client must send requests with `credentials: "include"`. **There is no registration endpoint.**

### `POST /auth/login`

Body:

```json
{ "email": "owner@example.org", "password": "…" }
```

- **200:** sets the session cookie, with a new session ID on every login.

  ```json
  { "data": { "id": "…", "email": "owner@example.org", "role": "super_admin", "lastLogin": "2026-11-30T10:00:00.000Z" } }
  ```
- **401 `INVALID_CREDENTIALS`:** unknown email, wrong password and disabled account all get the identical response.
- **400 `VALIDATION_ERROR`:** malformed body.
- **429 `RATE_LIMITED`:** more than 5 failed attempts per IP + email, or 20 failed attempts per IP, within 15 minutes. Successful logins don't count. Responses include `RateLimit` headers.

### `POST /auth/logout`

Destroys the session and clears the cookie. **204**, with or without a session.

### `GET /auth/me` (requires admin)

- **200:** the same `data` shape as login.
- **401 `UNAUTHENTICATED`:** no session, or the session expired (8h), the account was disabled, or the password was reset after the session started.

## Admin content management

All under `/api/v1/admin`:
- **Every endpoint requires an admin session.** Without one it returns 401 `UNAUTHENTICATED`.
- **Mutations (POST/PUT/PATCH/DELETE) must come from `CLIENT_ORIGIN`.** Otherwise they return 403 `CROSS_SITE_REQUEST`.
- **Every mutation is audit-logged.** Entries record field names and ids, never values.

**Admin responses differ from public ones.** Translatable fields come back as `{ en, hi, mr }` (blanks as `""`), and images include `publicId`.

**Uploads** use `multipart/form-data` with the file in the `image` field: JPEG, PNG or WebP, max 5 MB, type checked from the file's bytes. Images are stored as public Cloudinary assets under `happie/<events|gallery|settings>`, resized to at most 2000px.

**Deleting or replacing an image** removes the old Cloudinary asset *after* the database change is saved. A failed Cloudinary delete doesn't fail the request; it's recorded in the audit entry as `failedAssetDeletes`.

**Reorder** endpoints take the **complete** list of ids in the new order: `{ "ids": ["…", "…"] }`.

| Method & path | Body | Notes |
|---|---|---|
| `GET /admin/stats` | | `{ events: { total, published, draft, upcoming }, gallery: { total, published }, faqs: { total, published } }` |
| `GET /admin/events?status=&page=&limit=` | | all statuses, newest `startsAt` first, paginated |
| `GET /admin/events/:id` | | |
| `POST /admin/events` | `{ title, description, startsAt, endsAt?, location?, status? }` | 201. Dates are ISO 8601 with offset. New events default to `draft`. |
| `PATCH /admin/events/:id` | any subset of the above | the slug can't be changed |
| `PATCH /admin/events/:id/status` | `{ status: "draft" \| "published" }` | |
| `DELETE /admin/events/:id` | | 204. Deletes its cover and gallery assets; unlinks gallery photos. |
| `PUT /admin/events/:id/cover` | multipart `image` | replaces (and deletes) any previous cover |
| `DELETE /admin/events/:id/cover` | | |
| `POST /admin/events/:id/gallery` | multipart `image` | 201. Max 10 per event (409 `GALLERY_FULL`). |
| `DELETE /admin/events/:id/gallery/:publicId` | | `publicId` URL-encoded (it contains `/`) |
| `GET /admin/gallery` | | all items by `displayOrder` |
| `POST /admin/gallery` | multipart `image` + optional `data` (JSON string: `{ title?, category?, eventId?, status? }`) | 201. Title defaults to the file name. Added at the end. |
| `PATCH /admin/gallery/:id` | `{ title?, category?, eventId?, status? }` | |
| `DELETE /admin/gallery/:id` | | 204. Deletes the asset. |
| `PUT /admin/gallery/order` | `{ ids }` | |
| `GET /admin/pages` | | `[{ key, status, sections, updatedAt }]` for home, about, privacy |
| `GET /admin/pages/:key` | | an empty draft if not created yet |
| `PUT /admin/pages/:key` | `{ sections: [{ key, heading, body }], status }` | Body is plain text, paragraphs separated by blank lines. Up to 30 sections, unique kebab-case keys. |
| `GET /admin/faqs` | | |
| `POST /admin/faqs` | `{ question, answer, status? }` | 201. Defaults to `draft`. |
| `PATCH /admin/faqs/:id` | any subset | |
| `DELETE /admin/faqs/:id` | | 204 |
| `PUT /admin/faqs/order` | `{ ids }` | |
| `GET /admin/settings` | | full settings, including `bankDetails`. Empty defaults before the first save. |
| `PUT /admin/settings` | `{ upiId, payeeName, bankDetails, fcraRegistered, donationNotice, socialLinks, contactDetails }` (all keys required, values may be `null`) | `upiId` must look like `name@bank`; IFSC like `ABCD0123456`; account number 6–20 digits; social links `https://`, one per platform |
| `PUT /admin/settings/qr` | multipart `image` | |
| `DELETE /admin/settings/qr` | | |

---

*Not yet implemented: donation, volunteer and contact form submissions (M5), and form submissions for donations, volunteers and contact (M5).*
