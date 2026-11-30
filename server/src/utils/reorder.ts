import type { Model } from 'mongoose';
import { AppError } from './AppError.js';

/**
 * Sets `field` = position for every document, given the complete list of ids.
 * Requiring the full list avoids two items ending up with the same position.
 */
export async function applyOrder(
  // Models differ in document type; only _id and the order field are touched.
  model: Model<any>,
  ids: readonly string[],
  field: 'displayOrder' | 'order',
): Promise<void> {
  const existing = (await model.find({}, { _id: 1 }).lean<{ _id: { toString(): string } }[]>()).map((doc) =>
    doc._id.toString(),
  );
  const sameSet = existing.length === ids.length && existing.every((id) => ids.includes(id));
  if (!sameSet) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ids must list every item exactly once');
  }
  await model.bulkWrite(
    ids.map((id, index) => ({ updateOne: { filter: { _id: id }, update: { $set: { [field]: index } } } })),
  );
}
