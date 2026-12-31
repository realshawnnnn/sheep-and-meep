import { supabase } from '../../lib/supabase';
import type { Item } from '../canvas/pages';
import { motionKey, readUrl } from './assets';
import { validateCaption } from './captions';
import { putVerified, type UploadTarget } from './r2';

type Upload = {
  // Prepared compressed still or a clip trimmed to the first five seconds.
  preview: { key: string; uri: string };
  original: { key: string; uri: string };
  motionUri?: string;
  authorize: (key: string) => Promise<UploadTarget>;
};

// Keep the source files and authorization callback available for a fresh signed retry.
const retries = new Map<string, Upload>();
const running = new Set<string>();

type Metadata = Pick<Item, 'upload_status' | 'upload_etag'> &
  Partial<Pick<Item, 'preview_url' | 'original_url'>>;

async function save(item: Item, changes: Metadata): Promise<Item> {
  if (!supabase) throw new Error('Supabase unavailable');
  let query = supabase.from('items').update(changes).eq('id', item.id)
    .eq('page_id', item.page_id).eq('media_type', item.media_type).eq('upload_status', item.upload_status);
  for (const field of ['preview_url', 'original_url', 'upload_etag'] as const) {
    const value = item[field];
    query = value === null ? query.is(field, null) : query.eq(field, value);
  }
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return data;
}

export async function uploadItem(item: Item, upload: Upload) {
  validateCaption(item.caption);
  if (!supabase) throw new Error('Supabase unavailable');
  if (running.has(item.id) || item.upload_status === 'verified') throw new Error('Upload unavailable');
  running.add(item.id);
  retries.set(item.id, upload);
  try {
    const pending = await save(item, { upload_status: 'pending', upload_etag: null });
    const { original, preview, motionUri, authorize } = upload;
    const motion = motionKey({ media_type: item.media_type, original_url: original.key });
    let etag: string;
    try {
      const keys = [preview.key, original.key, ...(motion ? [motion] : [])];
      if (new Set(keys).size !== keys.length || keys.some(key => !readUrl(key) || /[:?#]/.test(key)) ||
          (item.media_type === 'live_photo' && (!motion || !motionUri))) {
        throw new Error('Missing bucket or media asset');
      }
      await putVerified(preview.uri, await authorize(preview.key));
      if (motion && motionUri) await putVerified(motionUri, await authorize(motion));
      etag = await putVerified(original.uri, await authorize(original.key));
    } catch {
      return await save(pending, { upload_status: 'failed', upload_etag: null });
    }
    const verified = await save(pending, {
      preview_url: preview.key, original_url: original.key, upload_status: 'verified', upload_etag: etag,
    });
    retries.delete(item.id);
    return verified;
  } finally {
    running.delete(item.id);
  }
}

export async function retryUpload(item: Item) {
  const upload = retries.get(item.id);
  if (!upload) throw new Error('Original files or upload authorization unavailable');
  return uploadItem(item, upload);
}
