import type { Item } from '../canvas/pages';

export const previewSeconds = 5;

export function canRemoveFromIPhone(item: Pick<Item, 'upload_status' | 'upload_etag'>) {
  return item.upload_status === 'verified' && !!item.upload_etag?.trim();
}

export function uploadLabel(item: Item) {
  if (item.upload_status === 'failed') return 'Failed';
  return item.upload_status === 'uploaded' || canRemoveFromIPhone(item) ? 'Uploaded' : 'Pending';
}

// A Live Photo's original still and its motion object share one immutable key prefix.
export function motionKey(item: Pick<Item, 'media_type' | 'original_url'>) {
  const still = item.original_url;
  if (item.media_type !== 'live_photo' || !still || /[?#]/.test(still) || isLocal(still)) return null;
  return still + '.mov';
}

export function isLocal(uri: string) {
  return /^(file|ph|assets-library):\/\//i.test(uri);
}

export function isHttps(value: string) {
  return /^https:\/\/[^/\s?#@]+(\/[^\s]*)?$/i.test(value);
}

export function readUrl(asset: string | null) {
  const key = asset?.trim();
  if (!key || isLocal(key)) return null;
  if (isHttps(key)) return key;
  const bucket = process.env.EXPO_PUBLIC_R2_BUCKET_URL?.trim().replace(/\/+$/, '');
  if (!bucket || !/^https:\/\/[^/\s?#]+(\/[^?#\s]*)?$/i.test(bucket)) return null;
  if (/^[a-z][\w+.-]*:|^\/\/|[\\?#]/i.test(key)) return null;
  const path = key.replace(/^\//, '');
  if (path.split('/').some(segment => !segment || segment === '..' || segment === '.')) return null;
  return bucket + '/' + path.split('/').map(encodeURIComponent).join('/');
}
