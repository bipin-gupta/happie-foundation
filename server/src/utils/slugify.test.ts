import { describe, expect, it } from 'vitest';
import { slugify } from './slugify.js';

describe('slugify', () => {
  it.each([
    ['Annual Day 2026', 'annual-day-2026'],
    ['  Café — Fundraiser!!  ', 'cafe-fundraiser'],
    ['Tree   Plantation / Drive', 'tree-plantation-drive'],
    ['---Hello---', 'hello'],
    ['नमस्ते', ''],
  ])('%j → %j', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('caps the length without a trailing hyphen', () => {
    const slug = slugify('word '.repeat(40), 20);
    expect(slug.length).toBeLessThanOrEqual(20);
    expect(slug).not.toMatch(/-$/);
  });
});
