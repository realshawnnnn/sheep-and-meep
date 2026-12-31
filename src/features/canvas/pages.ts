import { supabase, type Database } from '../../lib/supabase';
import { starter } from '../bookshelf/books';
import { validateCaption } from '../media/captions';

type Tables = Database['public']['Tables'];
export type Item = Tables['items']['Row'];
export type Pose = Pick<Item, 'x_pct' | 'y_pct' | 'rotation' | 'scale'>;
export type LayoutPatch = Partial<Pose & Pick<Item, 'z_index'>>;
export type Page = Pick<Tables['pages']['Row'], 'id' | 'page_index'> & { items: Item[] };

const localBooks = new Map<string, Page[]>();

export function localItem(pageId: string, mediaType: 'photo' | 'video', uri: string | null, caption: string | null): Item {
  return {
    id: `${pageId}-${Date.now()}`, page_id: pageId, media_type: mediaType,
    preview_url: mediaType === 'photo' ? uri : null, original_url: uri,
    caption: validateCaption(caption), x_pct: 50, y_pct: 50, rotation: 0, scale: 1, z_index: 0,
    upload_status: 'pending', upload_etag: null, created_by: 'local', created_at: new Date().toISOString(),
  };
}

function starterPages(): Page[] {
  return (['photo', 'video'] as const).map((type, page_index) => {
    const id = `starter-${type}`;
    return { id, page_index, items: [{ ...localItem(id, type, null, null), id: `fixture-${type}` }] };
  });
}

export function sessionPages(bookId: string) {
  return localBooks.get(bookId) ?? (bookId === starter.id ? starterPages() : []);
}

export function keepSessionPages(bookId: string, pages: Page[]) {
  localBooks.set(bookId, pages);
}

export async function readPages(bookId: string): Promise<Page[]> {
  if (!supabase) throw new Error('Supabase unavailable');
  const pages = await supabase.from('pages').select('id,page_index')
    .eq('book_id', bookId).order('page_index');
  if (pages.error) throw pages.error;
  if (!pages.data.length) return [];
  const items = await supabase.from('items').select('*').in('page_id', pages.data.map(p => p.id))
    .order('id');
  if (items.error) throw items.error;
  const byPage = new Map<string, Item[]>();
  for (const item of items.data) {
    const group = byPage.get(item.page_id) ?? [];
    group.push(item);
    byPage.set(item.page_id, group);
  }
  return pages.data.map(page => ({ ...page, items: byPage.get(page.id) ?? [] }));
}

export async function insertPage(bookId: string, index: number): Promise<Page> {
  if (!supabase) throw new Error('Supabase unavailable');
  const { data, error } = await supabase.from('pages').insert({ book_id: bookId, page_index: index })
    .select('id,page_index').single();
  if (error) throw error;
  return { ...data, items: [] };
}

export async function updateItem(item: Item, patch: LayoutPatch) {
  if (!supabase) throw new Error('Supabase unavailable');
  const { error } = await supabase.from('items').update(patch).eq('page_id', item.page_id)
    .eq('id', item.id).select('id').single();
  if (error) throw error;
}

export async function removeItem(item: Item) {
  if (!supabase) throw new Error('Supabase unavailable');
  const { error } = await supabase.from('items').delete()
    .eq('page_id', item.page_id).eq('id', item.id).select('id').single();
  if (error) throw error;
}

// PostgREST also reports transport failures as an error object with a message.
export function disconnected(error: unknown) {
  return typeof error === 'object' && error !== null && 'message' in error &&
    /network request failed|failed to fetch|fetch failed|networkerror|timed out|Supabase unavailable/i.test(String(error.message));
}
