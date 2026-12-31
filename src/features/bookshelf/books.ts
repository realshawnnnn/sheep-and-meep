import { supabase, type Database } from '../../lib/supabase';
import { validHexColor } from '../../components/color';

type Tables = Database['public']['Tables'];

export const covers = [
  { name: 'Forest', color: '#27473e', page: '#f2f7f3' },
  { name: 'Navy', color: '#293e60', page: '#f1f5fc' },
  { name: 'Burgundy', color: '#743747', page: '#fdf3f5' },
  { name: 'Plum', color: '#563d67', page: '#f7f3fb' },
  { name: 'Chestnut', color: '#77492f', page: '#fcf6ef' },
];

function lightTint(color: string) {
  const channels = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
  return '#' + channels.map(channel => Math.round(channel * 0.12 + 255 * 0.88).toString(16).padStart(2, '0')).join('');
}

export function coverFor(value?: string) {
  const preset = covers.find(cover => cover.name === value || cover.color === value);
  if (preset) return preset;
  if (value && validHexColor(value)) return { name: value, color: value, page: lightTint(value) };
  return covers[0];
}

export type Book = Pick<Tables['books']['Row'], 'id' | 'title' | 'cover_url' | 'is_shared' | 'created_by'> & {
  requester: string | null;
};

export async function loadBooks(userId: string): Promise<Book[]> {
  if (!supabase) throw new Error('Supabase unavailable');
  const [books, votes] = await Promise.all([
    supabase.from('books').select('id,title,cover_url,is_shared,created_by').order('created_at'),
    supabase.from('mutual_delete_votes').select('book_id,user_id').eq('vote', true),
  ]);
  if (books.error) throw books.error;
  if (votes.error) throw votes.error;
  return books.data.filter(book => book.is_shared || book.created_by === userId).map(book => ({
    ...book,
    requester: votes.data.find(vote => vote.book_id === book.id)?.user_id ?? null,
  }));
}

export async function createBook(userId: string, title: string, collaborator: string | null) {
  if (!supabase) throw new Error('Supabase unavailable');
  const { data, error } = await supabase.from('books')
    .insert({ title, created_by: userId }).select('id').single();
  if (error) throw error;
  if (collaborator) {
    const result = await supabase.from('book_collaborators')
      .insert({ book_id: data.id, user_id: collaborator });
    if (result.error) throw new Error('Book created. Sharing could not be confirmed.');
  }
  return data.id;
}

export async function updateBookTitle(book: Book, userId: string, title: string) {
  return updateBookTitleById(book.id, userId, title);
}

export async function updateBookTitleById(bookId: string, userId: string, title: string) {
  if (!supabase) throw new Error('Supabase unavailable');
  const { error } = await supabase.from('books').update({ title })
    .eq('id', bookId).eq('created_by', userId).select('id').single();
  if (error) throw error;
}

export async function addBookCollaborator(bookId: string, collaborator: string) {
  if (!supabase) throw new Error('Supabase unavailable');
  const { error } = await supabase.from('book_collaborators').insert({ book_id: bookId, user_id: collaborator });
  if (error) throw error;
}

export async function deleteBook(book: Book, userId: string, vote: boolean | null) {
  if (!supabase) throw new Error('Supabase unavailable');
  if (book.is_shared) {
    const { error } = await supabase.rpc('set_delete_vote', { p_book_id: book.id, p_vote: vote });
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('books').delete()
    .eq('id', book.id).eq('created_by', userId).eq('is_shared', false).select('id').single();
  if (error) throw error;
}
