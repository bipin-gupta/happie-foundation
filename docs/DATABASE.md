# Database

MongoDB Atlas (Mumbai region), accessed through Mongoose. This document covers the collections that exist so far. It grows as each milestone adds models.

Models live in `server/src/modules/<module>/<module>.model.ts`.

## Conventions

- **Translatable text** always uses one shape, marked `T` in the tables below:

  ```ts
  { en: string; hi?: string; mr?: string }   // en is required
  ```

  The public API returns a single string for the requested `?lang=`. It falls back to `en` when the requested translation is missing or blank (`server/src/utils/translatable.ts`).
- **Images** are stored as `{ url, publicId }`. `publicId` is the Cloudinary ID, used to delete the asset later, and is never returned by public endpoints. The image files themselves live in Cloudinary, never in MongoDB.
- **`status`** on content is `draft | published`. Public endpoints return `published` documents only.
- Every collection has `createdAt` and `updatedAt` (Mongoose `timestamps`).

## Collections

### `events` (model `Event`)

| Field | Type | Notes |
|---|---|---|
| `title` | T | required |
| `slug` | string | unique, URL-safe (`a-z0-9-`). Generated from `title.en` when not set, with `-2`, `-3`… added if taken. Never regenerated when the title changes. |
| `description` | T | required |
| `startsAt` | Date | required |
| `endsAt` | Date \| null | optional; must be ≥ `startsAt` |
| `location` | T \| null | optional |
| `coverImage` | image \| null | |
| `gallery` | image[] | default `[]` |
| `status` | `draft` \| `published` | default `draft` |

**Indexes:** `{ slug: 1 }` unique · `{ startsAt: 1 }` · `{ status: 1 }` · `{ status: 1, startsAt: 1 }` (serves the public list query).

**Upcoming vs past:** an event is *upcoming* while `endsAt` is in the future, or `startsAt` when there's no `endsAt`. So an event in progress counts as upcoming. Otherwise it's *past*.

### `gallery` (model `GalleryItem`)

| Field | Type | Notes |
|---|---|---|
| `title` | T | required |
| `image` | image | required |
| `category` | string \| null | free text, trimmed and lowercased |
| `eventId` | ObjectId \| null | ref `Event` |
| `displayOrder` | number | default `0`; ascending |
| `status` | `draft` \| `published` | default `published`. *Not in Blueprint §4; added so uploads can be staged before publishing.* |

**Indexes:** `{ status: 1, category: 1, displayOrder: 1 }` · `{ eventId: 1 }`.

### `pages` (model `Page`)

| Field | Type | Notes |
|---|---|---|
| `key` | `home` \| `about` \| `privacy` | unique |
| `sections` | `{ key: string, heading: T, body: T }[]` | rendered in array order |
| `status` | `draft` \| `published` | default `draft` |

**Indexes:** `{ key: 1 }` unique.

### `faqs` (model `Faq`)

| Field | Type | Notes |
|---|---|---|
| `question` | T | required |
| `answer` | T | required |
| `order` | number | default `0`; ascending |
| `status` | `draft` \| `published` | default `draft`. Published FAQs are also the approved source for the v2 AI assistant. |

**Indexes:** `{ status: 1, order: 1 }`.

### `settings` (model `Settings`, singleton)

There's exactly one document. A `singleton: true` field with a unique index rejects a second one.

| Field | Type | Public? | Notes |
|---|---|---|---|
| `singleton` | `true` | no | immutable |
| `upiId` | string \| null | yes | format validated by the admin API (M4) |
| `payeeName` | string \| null | yes | |
| `qrImage` | image \| null | url only | |
| `bankDetails` | `{ accountName, accountNumber, ifsc, bankName }` \| null | **no** | internal |
| `fcraRegistered` | boolean | yes | default `false`; decides the donation notice |
| `donationNotice` | T \| null | yes | |
| `socialLinks` | `{ platform, url }[]` | yes | `platform`: facebook, instagram, youtube, x, linkedin |
| `contactDetails` | `{ email, phone, address: T }` \| null | yes | email stored lowercase |

`GET /settings/public` builds its response from an explicit allow-list of fields. A field added to the model later stays private unless someone adds it to that list.

**Indexes:** `{ singleton: 1 }` unique.

## Not yet implemented

`admins` (M3), `auditLogs` (M3), `donations`, `volunteers`, `contacts`, `notifications` (M5), and `subscribers` and `payments` (v2). See Blueprint §4.

## Local placeholder data

```bash
cd server
npm run seed:content            # only when the content collections are empty
npm run seed:content -- --reset # DELETES existing events, gallery, pages, faqs and settings first
```

The script refuses to run when `NODE_ENV=production`. Every value it inserts is labelled `Placeholder…`, `[PLACEHOLDER: …]` or `[FOUNDATION_…]`. Images point to `placehold.co`.
