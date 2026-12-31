export const captionLimit = 100;

// PostgreSQL char_length counts Unicode code points, including spaces.
export function remainingCharacters(caption: string | null) {
  return captionLimit - Array.from(caption ?? '').length;
}

export function validateCaption(caption: string | null) {
  if (remainingCharacters(caption) < 0) {
    throw new Error(`Captions must be ${captionLimit} characters or fewer.`);
  }
  return caption?.trim() ? caption : null;
}
