import { fetch } from 'expo/fetch';
import { File, Paths } from 'expo-file-system';
import { isHttps, isLocal, readUrl } from './assets';

export type UploadTarget = {
  putUrl: string;
  headUrl: string;
  headers?: Record<string, string>;
};

export async function putVerified(uri: string, target: UploadTarget) {
  if (!uri.startsWith('file://') || !isHttps(target.putUrl) || !isHttps(target.headUrl)) {
    throw new Error('Missing local file or presigned upload target');
  }
  const file = new File(uri);
  const size = file.size;
  if (!size) throw new Error('Local file unavailable');
  const result = await file.upload(target.putUrl, { httpMethod: 'PUT', headers: target.headers });
  const etag = Object.entries(result.headers).find(([name]) => name.toLowerCase() === 'etag')?.[1].trim();
  if (result.status < 200 || result.status >= 300 || !etag || etag === '""') {
    throw new Error('R2 did not confirm the upload');
  }
  const head = await fetch(target.headUrl, { method: 'HEAD' });
  if (!head.ok || head.headers.get('etag')?.trim() !== etag ||
      Number(head.headers.get('content-length')) !== size) {
    throw new Error('R2 object verification failed');
  }
  return etag;
}

const downloads = new Map<string, Promise<string>>();

export async function download(asset: string | null) {
  const url = readUrl(asset);
  if (!url) throw new Error('Remote media unavailable');
  // Keep signed query parameters out of filenames. Object keys are immutable.
  const path = url.split(/[?#]/, 1)[0];
  const name = encodeURIComponent(path).replace(/~/g, '%7E').replace(/%/g, '~');
  if (name.length > 240) throw new Error('Media key too long for local cache');
  const file = new File(Paths.cache, 'media-' + name);
  if (file.size) return file.uri;
  const current = downloads.get(file.uri);
  if (current) return current;
  // On iOS downloadFileAsync moves a completed download into place atomically.
  const pending = File.downloadFileAsync(url, file, { idempotent: true }).then(downloaded => {
    if (!downloaded.size) throw new Error('Empty media download');
    return downloaded.uri;
  }).finally(() => downloads.delete(file.uri));
  downloads.set(file.uri, pending);
  return pending;
}

export async function viewAsset(asset: string | null) {
  if (asset && isLocal(asset)) return asset;
  try {
    return await download(asset);
  } catch {
    // A full cache or a long filename can still allow direct playback.
    return readUrl(asset);
  }
}
