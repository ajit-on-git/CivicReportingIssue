import crypto from 'crypto';

/**
 * Generates a unique, human-readable CivicConnect complaint identifier.
 * Format: CC-YYYY-XXXXXX
 */
export function generateComplaintId() {
  const year = new Date().getFullYear();
  const num = crypto.randomInt(100000, 999999);
  return `CC-${year}-${num}`;
}

export default generateComplaintId;
