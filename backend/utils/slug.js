/**
 * Convert arbitrary text into a URL-safe lowercase ASCII slug.
 */
export const slugify = (text, fallback = 'item') => {
  const normalized = String(text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return normalized || fallback;
};

/**
 * Generate a collision-free slug for a Mongoose model by checking existing records
 * and appending an incrementing numeric suffix (-2, -3, ...) when needed.
 */
export const generateUniqueSlug = async (
  model,
  sourceText,
  excludeId = null,
  fallback = 'item'
) => {
  const baseSlug = slugify(sourceText, fallback);

  // Skip database lookup if the model connection is not active (e.g. offline schema validation).
  if (model?.db?.readyState !== 1) {
    return baseSlug;
  }

  const escapedBase = baseSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const slugPattern = new RegExp(`^${escapedBase}(?:-(\\d+))?$`);
  const filter = { slug: slugPattern };

  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existingDocs = await model.find(filter).select('slug').lean();
  if (existingDocs.length === 0) {
    return baseSlug;
  }

  const takenSlugs = new Set(existingDocs.map((doc) => doc.slug));
  if (!takenSlugs.has(baseSlug)) {
    return baseSlug;
  }

  let suffix = 2;
  while (takenSlugs.has(`${baseSlug}-${suffix}`)) {
    suffix += 1;
  }

  return `${baseSlug}-${suffix}`;
};
