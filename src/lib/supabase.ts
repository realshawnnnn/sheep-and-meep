import { createClient } from '@supabase/supabase-js';

export type VoteState = boolean;
export type MediaType = 'photo' | 'video' | 'live_photo';
export type UploadStatus = 'pending' | 'uploaded' | 'verified' | 'failed';

export type Database = {
  public: {
    Tables: {
      books: {
        Relationships: [];
        Row: {
          id: string;
          title: string;
          cover_url: string | null;
          created_by: string;
          is_shared: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          cover_url?: string | null;
          created_by: string;
          is_shared?: boolean;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['books']['Insert']>;
      };
      book_collaborators: {
        Relationships: [];
        Row: {
          book_id: string;
          user_id: string;
          role: 'collaborator';
          created_at: string;
        };
        Insert: {
          book_id: string;
          user_id: string;
          role?: 'collaborator';
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['book_collaborators']['Insert']>;
      };
      mutual_delete_votes: {
        Relationships: [];
        Row: {
          book_id: string;
          user_id: string;
          vote: VoteState;
          updated_at: string;
        };
        Insert: never;
        Update: never;
      };
      pages: {
        Relationships: [];
        Row: {
          id: string;
          book_id: string;
          page_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          book_id: string;
          page_index: number;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['pages']['Insert']>;
      };
      items: {
        Relationships: [];
        Row: {
          id: string;
          page_id: string;
          media_type: MediaType;
          preview_url: string | null;
          original_url: string | null;
          caption: string | null;
          x_pct: number;
          y_pct: number;
          rotation: number;
          scale: number;
          z_index: number;
          upload_status: UploadStatus;
          upload_etag: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          page_id: string;
          media_type: MediaType;
          preview_url?: string | null;
          original_url?: string | null;
          caption?: string | null;
          x_pct?: number;
          y_pct?: number;
          rotation?: number;
          scale?: number;
          z_index?: number;
          upload_status?: UploadStatus;
          upload_etag?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['items']['Insert']>;
      };
    };
    Views: Record<never, never>;
    Functions: {
      set_delete_vote: {
        Args: { p_book_id: string; p_vote: boolean | null };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

export const supabase = supabaseUrl && /^https?:\/\/[^\s/]+/i.test(supabaseUrl) && supabaseAnonKey
  ? createClient<Database>(supabaseUrl, supabaseAnonKey)
  : null;
