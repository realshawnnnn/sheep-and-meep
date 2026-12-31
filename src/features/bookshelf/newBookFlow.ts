export const defaultShelf = 'Main Shelf';

export type PendingBook = {
  shelf: string;
  title: string;
  photo: string | null;
  coverVideo: string | null;
  shared: boolean;
  collaborator: string;
  color: string;
  frame: CoverFrame;
  position: PhotoPosition;
  zoom: number;
  liveVideo: string | null;
};

export type BookEditDraft = PendingBook & {
  id: string;
  createdBy: string;
  initialTitle: string;
  initialShared: boolean;
  remove?: boolean;
};

export type CoverFrame = 'heart' | 'circle' | 'square' | 'diamond' | 'spade' | 'club';
export type PhotoPosition = { x: number; y: number };

let pendingBook: PendingBook | null = null;
let form: { shelves: string[]; editingBook: BookEditDraft | null } | null = null;
let editedBook: BookEditDraft | null = null;

export function submitNewBook(book: PendingBook) {
  pendingBook = book;
}

export function takePendingBook() {
  const book = pendingBook;
  pendingBook = null;
  return book;
}

export function startBookForm(shelves: string[], editingBook: BookEditDraft | null = null) {
  form = { shelves, editingBook };
}

export function takeBookForm() {
  const current = form;
  form = null;
  return current ?? { shelves: [defaultShelf], editingBook: null };
}

export function submitBookEdit(book: BookEditDraft) {
  editedBook = book;
}

export function takeEditedBook() {
  const book = editedBook;
  editedBook = null;
  return book;
}
