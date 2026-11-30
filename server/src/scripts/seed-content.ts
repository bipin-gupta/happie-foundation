/**
 * Seeds clearly labelled PLACEHOLDER content for local development.
 *
 *   npm run seed:content            # only into empty content collections
 *   npm run seed:content -- --reset # delete existing content first
 *
 * Refuses to run when NODE_ENV=production. Contains no real foundation data.
 */
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import { EventModel } from '../modules/events/events.model.js';
import { GalleryItemModel } from '../modules/gallery/gallery.model.js';
import { PageModel } from '../modules/pages/pages.model.js';
import { FaqModel } from '../modules/faqs/faqs.model.js';
import { SettingsModel } from '../modules/settings/settings.model.js';

const CONTENT_MODELS = [EventModel, GalleryItemModel, PageModel, FaqModel, SettingsModel] as const;

const DAY = 24 * 60 * 60 * 1000;

function placeholderImage(label: string) {
  return {
    url: `https://placehold.co/800x600?text=${encodeURIComponent(label)}`,
    publicId: `PLACEHOLDER/${label.toLowerCase().replace(/\s+/g, '-')}`,
  };
}

export class SeedRefusedError extends Error {
  override readonly name = 'SeedRefusedError';
}

export interface SeedSummary {
  events: number;
  gallery: number;
  pages: number;
  faqs: number;
  settings: number;
}

/** Inserts placeholder content into the currently connected database. */
export async function seedContent(
  { reset = false, isProduction = config.isProduction, now = new Date() } = {},
): Promise<SeedSummary> {
  if (isProduction) {
    throw new SeedRefusedError('Refusing to seed placeholder content when NODE_ENV=production.');
  }

  const counts = await Promise.all(CONTENT_MODELS.map((m) => m.countDocuments()));
  const nonEmpty = CONTENT_MODELS.filter((_, i) => counts[i]! > 0).map((m) => m.collection.name);
  if (nonEmpty.length > 0 && !reset) {
    throw new SeedRefusedError(
      `Content already exists in: ${nonEmpty.join(', ')}.\n` +
        'Re-run with --reset to DELETE all documents in these collections first: ' +
        'npm run seed:content -- --reset',
    );
  }
  if (reset) await Promise.all(CONTENT_MODELS.map((m) => m.collection.deleteMany({})));

  const at = (days: number) => new Date(now.getTime() + days * DAY);

  // Sequential create() so the slug hook runs and sees earlier slugs.
  const eventSpecs = [
    { n: 1, startsAt: at(7), endsAt: at(7.25) },
    { n: 2, startsAt: at(21), endsAt: null },
    { n: 3, startsAt: at(-1), endsAt: at(1) }, // in progress: listed as upcoming
    { n: 4, startsAt: at(-10), endsAt: at(-9.75) },
    { n: 5, startsAt: at(-40), endsAt: null },
    { n: 6, startsAt: at(-90), endsAt: at(-89) },
  ];
  const events = [];
  for (const spec of eventSpecs) {
    events.push(
      await EventModel.create({
        title: { en: `Placeholder Event ${spec.n}` },
        description: { en: `[PLACEHOLDER: description for event ${spec.n}]` },
        startsAt: spec.startsAt,
        endsAt: spec.endsAt,
        location: { en: '[FOUNDATION_EVENT_LOCATION]' },
        coverImage: placeholderImage(`Event ${spec.n}`),
        gallery: [placeholderImage(`Event ${spec.n} Photo 1`), placeholderImage(`Event ${spec.n} Photo 2`)],
        status: 'published',
      }),
    );
  }
  await EventModel.create({
    title: { en: 'Placeholder Draft Event' },
    description: { en: '[PLACEHOLDER: this draft must never appear publicly]' },
    startsAt: at(14),
    status: 'draft',
  });

  const pastEvent = events[3]!;
  await GalleryItemModel.insertMany([
    ...[1, 2, 3, 4].map((n) => ({
      title: { en: `Placeholder Photo ${n}` },
      image: placeholderImage(`Photo ${n}`),
      category: n <= 2 ? 'events' : 'general',
      eventId: n <= 2 ? pastEvent._id : null,
      displayOrder: n,
      status: 'published',
    })),
    {
      title: { en: 'Placeholder Draft Photo' },
      image: placeholderImage('Draft Photo'),
      category: 'general',
      displayOrder: 99,
      status: 'draft',
    },
  ]);

  await PageModel.insertMany(
    (['home', 'about', 'privacy'] as const).map((key) => ({
      key,
      status: 'published',
      sections: [1, 2].map((n) => ({
        key: `section-${n}`,
        heading: { en: `Placeholder ${key} heading ${n}` },
        body: { en: `[PLACEHOLDER: ${key} page section ${n} content]` },
      })),
    })),
  );

  await FaqModel.insertMany([
    ...[1, 2, 3].map((n) => ({
      question: { en: `Placeholder question ${n}?` },
      answer: { en: `[PLACEHOLDER: answer ${n}]` },
      order: n,
      status: 'published',
    })),
    {
      question: { en: 'Placeholder draft question?' },
      answer: { en: '[PLACEHOLDER: draft answer]' },
      order: 99,
      status: 'draft',
    },
  ]);

  await SettingsModel.create({
    upiId: '[FOUNDATION_UPI_ID]',
    payeeName: '[FOUNDATION_PAYEE_NAME]',
    qrImage: null,
    bankDetails: {
      accountName: '[FOUNDATION_BANK_ACCOUNT_NAME]',
      accountNumber: '[FOUNDATION_BANK_ACCOUNT_NUMBER]',
      ifsc: '[FOUNDATION_BANK_IFSC]',
      bankName: '[FOUNDATION_BANK_NAME]',
    },
    fcraRegistered: false,
    donationNotice: { en: '[PLACEHOLDER: donation notice, to be confirmed by trustees/CA]' },
    socialLinks: [
      { platform: 'facebook', url: '[FOUNDATION_FACEBOOK_URL]' },
      { platform: 'instagram', url: '[FOUNDATION_INSTAGRAM_URL]' },
    ],
    contactDetails: {
      email: '[FOUNDATION_EMAIL]',
      phone: '[FOUNDATION_PHONE]',
      address: { en: '[FOUNDATION_ADDRESS]' },
    },
  });

  const [ev, gallery, pages, faqs, settings] = await Promise.all(
    CONTENT_MODELS.map((m) => m.countDocuments()),
  );
  return { events: ev!, gallery: gallery!, pages: pages!, faqs: faqs!, settings: settings! };
}

async function main(): Promise<void> {
  if (config.isProduction) {
    console.error('Refusing to seed placeholder content when NODE_ENV=production.');
    process.exit(1);
  }
  const reset = process.argv.includes('--reset');

  try {
    await connectDb(config.mongodbUri);
    console.info(`[seed] connected to database "${mongoose.connection.name}"`);
    await Promise.all(CONTENT_MODELS.map((m) => m.init())); // ensure indexes exist
    const summary = await seedContent({ reset });
    console.info('[seed] placeholder content inserted:', summary);
  } catch (error) {
    console.error(`[seed] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
}

// Run only when executed directly, not when imported by tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
