// iOS can represent an embedded attachment as an object replacement character.
export function plainText(value: unknown, previous: string) {
  if (typeof value !== 'string') return previous;
  const text = value.replace(/\uFFFC/g, '');
  return !text && value ? previous : text;
}
