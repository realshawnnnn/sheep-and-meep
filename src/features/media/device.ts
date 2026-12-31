import type { Item } from '../canvas/pages';
import { motionKey, readUrl } from './assets';
import { download } from './r2';

export function canRedownload(item: Item) {
  return !!readUrl(item.original_url) && (item.media_type !== 'live_photo' || !!readUrl(motionKey(item)));
}

export async function redownload(item: Item) {
  if (!canRedownload(item)) throw new Error('Original unavailable');
  const stillOrVideo = await download(item.original_url);
  const motion = motionKey(item);
  const files = motion ? [stillOrVideo, await download(motion)] : [stillOrVideo];
  // TODO(v2): Import the original or paired resources via PHPhotoLibrary after TestFlight verification.
  return files;
}
