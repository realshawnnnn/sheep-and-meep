import { createClient } from '@supabase/supabase-js';

type Book = {
  id: string;
  title: string;
  cover_url: string | null;
  created_by: string;
  is_shared: boolean;
  created_at: string;
};
type Collaborator = {
  book_id: string;
  user_id: string;
  role: 'collaborator';
  created_at: string;
};
type DeleteVote = {
  book_id: string;
  user_id: string;
  vote: boolean;
  updated_at: string;
};
type Page = {
  id: string;
  book_id: string;
  page_index: number;
  created_at: string;
};
type Item = {
  id: string;
  page_id: string;
  media_type: 'photo' | 'video' | 'live_photo';
  preview_url: string | null;
  original_url: string | null;
  caption: string | null;
  x_pct: number;
  y_pct: number;
  rotation: number;
  z_index: number;
  upload_status: 'pending' | 'uploaded' | 'failed';
  upload_etag: string | null;
  created_by: string;
  created_at: string;
};
type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};
type ItemFields = Omit<Item, 'id' | 'created_at'>;
export type Database = {
  public: {
    Tables: {
      books: Table<Book, Pick<Book, 'title'> & Partial<Pick<Book, 'cover_url' | 'created_by' | 'is_shared'>>, Partial<Pick<Book, 'title' | 'cover_url'>>>;
      book_collaborators: Table<Collaborator, Pick<Collaborator, 'book_id' | 'user_id'> & Partial<Pick<Collaborator, 'role'>>, never>;
      mutual_delete_votes: Table<DeleteVote, never, never>;
      pages: Table<Page, Pick<Page, 'book_id' | 'page_index'>, Pick<Page, 'page_index'>>;
      items: Table<Item, Pick<Item, 'page_id' | 'media_type' | 'x_pct' | 'y_pct'> & Partial<ItemFields>, Partial<Omit<ItemFields, 'page_id' | 'created_by'>>>;
    };
    Views: Record<never, never>;
    Functions: {
      set_delete_vote: { Args: { p_book_id: string; p_vote: boolean | null }; Returns: undefined };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.');
}

export const supabase = createClient<Database>(url, anonKey);
