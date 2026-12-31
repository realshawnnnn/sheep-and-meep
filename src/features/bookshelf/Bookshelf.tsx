import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import {
  Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View,
} from 'react-native';
import { Text, TextInput, typography } from '../../components/typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { supabase } from '../../lib/supabase';
import { validHexColor } from '../../components/color';
import { bookShadow } from '../Tabletop';
import { plainText } from '../stickers/plainText';
import { addBookCollaborator, coverFor, covers, createBook, deleteBook, loadBooks, type Book, updateBookTitleById } from './books';
import { defaultShelf, startBookForm, type PendingBook, takeEditedBook, takePendingBook, type BookEditDraft, type CoverFrame, type PhotoPosition } from './newBookFlow';
import { BookPhotoFrame } from './BookPhotoFrame';
import { CoverVideo } from '../media/Media';

const shelfColorOptions = [
  { name: 'Red', color: '#e53935' },
  { name: 'Orange', color: '#fb8c00' },
  { name: 'Yellow', color: '#fdd835' },
  { name: 'Green', color: '#43a047' },
  { name: 'Blue', color: '#1e88e5' },
  { name: 'Indigo', color: '#3949ab' },
  { name: 'Violet', color: '#8e24aa' },
];
const columnWidth = 0.475;
const coverRatio = 0.74;
const rowWidth = 340;
const rowGap = 20;

function Action({ label, accessibilityLabel, onPress, disabled, pill = false }: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  pill?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress}
      style={[styles.action, pill && styles.pill]}>
      <Text style={[styles.link, disabled && styles.disabled]}>{label}</Text>
    </Pressable>
  );
}

function PencilMark() {
  return <View style={styles.pencilMark}>
    <View style={styles.pencilEraser} />
    <View style={styles.pencilShaft} />
    <View style={styles.pencilTip} />
  </View>;
}

function BookTitle({ book }: { book: Book }) {
  return <Text numberOfLines={2} style={styles.title}>{book.title}</Text>;
}

function Cover({ photo, frame, position, zoom, livePhoto, coverVideo, active }: {
  photo: string | null; frame: CoverFrame; position: PhotoPosition; zoom: number; livePhoto: boolean;
  coverVideo: string | null; active: boolean;
}) {
  return (
    <View style={styles.photo}>
      {coverVideo ? <CoverVideo uri={coverVideo} active={active} /> :
        <BookPhotoFrame uri={photo} frame={frame} position={position} zoom={zoom} />}
      {livePhoto && <Text style={styles.liveBadge}>LIVE</Text>}
    </View>
  );
}

function BookCover({ book, photo, color, frame, position, zoom, livePhoto, coverVideo, active, editing, canCustomize, locked, open }: {
  book: Book; photo: string | null; color: string; frame: CoverFrame; position: PhotoPosition; zoom: number; livePhoto: boolean; editing: boolean; canCustomize: boolean; locked: boolean;
  coverVideo: string | null; active: boolean;
  open: () => void;
}) {
  return (
    <Pressable style={[styles.cover, { backgroundColor: color }]} accessibilityRole="button"
      accessibilityLabel={editing ? `Edit ${book.title}` : book.title}
      disabled={locked || (editing && !canCustomize)} onPress={open}>
      <View style={styles.coverHeader}><BookTitle book={book} /></View>
      {(photo || coverVideo) && <Cover photo={photo} frame={frame} position={position} zoom={zoom}
        livePhoto={livePhoto} coverVideo={coverVideo} active={active} />}
      {editing && canCustomize && <View pointerEvents="none" style={styles.editOverlay}><PencilMark /></View>}
    </Pressable>
  );
}

function shelfColorFor(value: string | undefined, index: number) {
  return shelfColorOptions.some(option => option.color === value)
    ? value!
    : shelfColorOptions[index % shelfColorOptions.length].color;
}

function shelfBarColor(color: string) {
  return `${color}88`;
}

type Library = {
  shelves: string[];
  placements: Record<string, string>;
  accents: Record<string, string>;
};

const emptyLibrary: Library = { shelves: [defaultShelf], placements: {}, accents: {} };

function normalizeLibrary(value: Partial<Library> | null | undefined): Library {
  const shelves = Array.isArray(value?.shelves)
    ? value.shelves.filter((shelf): shelf is string => typeof shelf === 'string' && shelf.trim().length > 0)
    : [];
  return {
    shelves: shelves.length ? shelves : [defaultShelf],
    placements: value?.placements && typeof value.placements === 'object' ? value.placements : {},
    accents: value?.accents && typeof value.accents === 'object' ? value.accents : {},
  };
}

function isBook(value: Book | null | undefined): value is Book {
  return !!value && typeof value.id === 'string' && value.id.length > 0;
}

let nextLocalBookId = 0;

export function Bookshelf() {
  const [local, setLocal] = useState<Book[]>([]);
  const [remote, setRemote] = useState<Book[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [colors, setColors] = useState<Record<string, string>>({});
  const [frames, setFrames] = useState<Record<string, CoverFrame>>({});
  const [photoPositions, setPhotoPositions] = useState<Record<string, PhotoPosition>>({});
  const [photoZooms, setPhotoZooms] = useState<Record<string, number>>({});
  const [media, setMedia] = useState<Record<string, Pick<PendingBook, 'photo' | 'liveVideo' | 'coverVideo'>>>({});
  const [busy, setBusy] = useState(!!supabase);
  const [offline, setOffline] = useState(false);
  const lastUser = useRef<string | null>(null);
  const refreshInFlight = useRef(false);
  const [allBooks, setAllBooks] = useState(false);
  const focused = useIsFocused();
  const [viewport, setViewport] = useState({ top: 0, height: 0 });
  const [shelfTops, setShelfTops] = useState<Record<string, number>>({});
  const [strips, setStrips] = useState<Record<string, { y: number; width: number }>>({});
  const [offsets, setOffsets] = useState<Record<string, number>>({});
  const [libraries, setLibraries] = useState<Record<string, Library>>({});
  const [shelfDrafts, setShelfDrafts] = useState<Record<string, string>>({});
  const [openShelfColor, setOpenShelfColor] = useState<string | null>(null);
  const [editSnapshot, setEditSnapshot] = useState<Library | null>(null);

  const account = userId ?? 'local';
  const library = normalizeLibrary(libraries[account]);

  function createShelf() {
    let name = 'New Shelf';
    let suffix = 2;
    while (library.shelves.some(shelf => shelf.toLowerCase() === name.toLowerCase())) {
      name = `New Shelf ${suffix}`;
      suffix += 1;
    }
    setLibraries(current => {
      const previous = normalizeLibrary(current[account]);
      return {
        ...current,
        [account]: {
          ...previous,
          shelves: [...previous.shelves, name],
          accents: {
            ...(previous.accents ?? {}),
            [name]: shelfColorOptions[previous.shelves.length % shelfColorOptions.length].color,
          },
        },
      };
    });
    beginEditing();
  }

  function changeFilter(showAll: boolean) {
    setAllBooks(showAll);
    setOffsets({});
  }

  function beginEditing() {
    if (allBooks) changeFilter(false);
    setEditSnapshot(libraries[account] ?? emptyLibrary);
    setEditing(true);
  }

  function finishEditing(save: boolean) {
    if (!save && editSnapshot) {
      setLibraries(current => ({ ...current, [account]: editSnapshot }));
    }
    setEditSnapshot(null);
    setShelfDrafts({});
    setOpenShelfColor(null);
    setEditing(false);
  }

  function renameShelf(oldName: string, value: string) {
    setShelfDrafts(current => ({ ...current, [oldName]: value }));
  }

  function commitShelfName(oldName: string) {
    const nextName = (shelfDrafts[oldName] ?? oldName).trim();
    setShelfDrafts(current => {
      const next = { ...current };
      delete next[oldName];
      return next;
    });
    if (!nextName || nextName === oldName || nextName.toLowerCase() === 'all books') return;
    if (library.shelves.some(shelf => shelf !== oldName && shelf.toLowerCase() === nextName.toLowerCase())) {
      return;
    }
    setLibraries(current => {
      const previous = normalizeLibrary(current[account]);
      const placements = Object.fromEntries(Object.entries(previous.placements)
        .map(([bookId, shelf]) => [bookId, shelf === oldName ? nextName : shelf]));
      const accents = { ...(previous.accents ?? {}), [nextName]: previous.accents?.[oldName] };
      delete accents[oldName];
      return {
        ...current,
        [account]: {
          ...previous,
          shelves: previous.shelves.map(shelf => shelf === oldName ? nextName : shelf),
          placements,
          accents,
        },
      };
    });
  }

  function setShelfAccent(shelf: string, accent: string) {
    setLibraries(current => {
      const previous = normalizeLibrary(current[account]);
      return {
        ...current,
        [account]: { ...previous, accents: { ...(previous.accents ?? {}), [shelf]: accent } },
      };
    });
  }

  function removeShelf(shelf: string) {
    if (shelf === defaultShelf) return;
    Alert.alert('Remove shelf?', `Books on “${shelf}” will move to ${defaultShelf}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setLibraries(current => {
            const previous = normalizeLibrary(current[account]);
            const placements = Object.fromEntries(Object.entries(previous.placements)
              .map(([bookId, placedShelf]) => [bookId, placedShelf === shelf ? defaultShelf : placedShelf]));
            const accents = { ...(previous.accents ?? {}) };
            delete accents[shelf];
            return {
              ...current,
              [account]: {
                ...previous,
                shelves: previous.shelves.filter(name => name !== shelf),
                placements,
                accents,
              },
            };
          });
        },
      },
    ]);
  }

  function addBook() {
    startBookForm(library.shelves);
    router.push('/new-book');
  }

  const placeBook = useCallback((id: string, shelf: string) => {
    setLibraries(current => {
      const previous = normalizeLibrary(current[account]);
      return {
        ...current,
        [account]: { ...previous, placements: { ...previous.placements, [id]: shelf } },
      };
    });
  }, [account]);

  const refresh = useCallback(async () => {
    if (!supabase || refreshInFlight.current) return;
    refreshInFlight.current = true;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const id = data.session?.user.id ?? null;
      if (lastUser.current !== id) {
        lastUser.current = id;
        setRemote([]);
        setEditing(false);
      }
      setUserId(current => current === id ? current : id);
      const loadedBooks = id ? await loadBooks(id) : [];
      const books = (Array.isArray(loadedBooks) ? loadedBooks : []).filter(isBook);
      setRemote(previous => {
        const current = (Array.isArray(previous) ? previous : []).filter(isBook);
        const byId = new Map(books.map(book => [book.id, book]));
        const ordered = current.flatMap(book => {
          const updated = byId.get(book.id);
          byId.delete(book.id);
          return updated ? [updated] : [];
        });
        const next = [...ordered, ...byId.values()];
        const unchanged = current.length === next.length
          && current.every((book, index) => {
            const updated = next[index];
            return updated
              && book.id === updated.id
              && book.title === updated.title
              && book.cover_url === updated.cover_url
              && book.is_shared === updated.is_shared
              && book.requester === updated.requester;
          });
        return unchanged ? previous : next;
      });
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      setBusy(false);
      refreshInFlight.current = false;
    }
  }, []);

  const save = useCallback(async (pending: PendingBook) => {
    const { title, photo, shared, collaborator, color, frame, position, zoom, liveVideo, coverVideo, shelf } = pending;
    if (!userId) {
      const book: Book = {
        id: String(++nextLocalBookId), title, cover_url: photo, is_shared: shared,
        created_by: 'local', requester: null,
      };
      placeBook(book.id, shelf);
      setLocal(books => [...books, book]);
      setColors(current => ({ ...current, [book.id]: validHexColor(color) ? color : covers[0].color }));
      setFrames(current => ({ ...current, [book.id]: frame }));
      setPhotoPositions(current => ({ ...current, [book.id]: position }));
      setPhotoZooms(current => ({ ...current, [book.id]: zoom }));
      setMedia(current => ({ ...current, [book.id]: { photo, liveVideo, coverVideo } }));
      return;
    }
    setBusy(true);
    try {
      const id = await createBook(userId, title, shared ? collaborator : null);
      placeBook(id, shelf);
      setColors(current => ({ ...current, [id]: validHexColor(color) ? color : covers[0].color }));
      setFrames(current => ({ ...current, [id]: frame }));
      setPhotoPositions(current => ({ ...current, [id]: position }));
      setPhotoZooms(current => ({ ...current, [id]: zoom }));
      setMedia(current => ({ ...current, [id]: { photo, liveVideo, coverVideo } }));
    } catch (error) {
      Alert.alert(error instanceof Error ? error.message : 'Could not confirm creation');
    } finally {
      await refresh();
    }
  }, [placeBook, refresh, userId]);

  const decide = useCallback(async (book: Book, vote: boolean | null) => {
    if (book.created_by === 'local') {
      setLocal(books => books.flatMap(item => {
        if (item.id !== book.id) return [item];
        if (!item.is_shared) return [];
        return [{ ...item, requester: vote ? 'local' : null }];
      }));
      return;
    }
    if (!userId || offline) return;
    setBusy(true);
    try {
      await deleteBook(book, userId, vote);
    } catch {
      Alert.alert('Could not confirm the deletion decision');
    } finally {
      await refresh();
    }
  }, [offline, refresh, userId]);

  const saveEdit = useCallback(async (draft: BookEditDraft) => {
    if (draft.remove) {
      await decide({
        id: draft.id, title: draft.initialTitle, cover_url: draft.photo,
        is_shared: draft.initialShared, created_by: draft.createdBy, requester: null,
      }, true);
      return;
    }
    if (userId && !draft.initialShared && draft.shared && draft.collaborator) {
      try {
        await addBookCollaborator(draft.id, draft.collaborator);
        setRemote(items => items.map(item => item.id === draft.id ? { ...item, is_shared: true } : item));
      } catch {
        Alert.alert('Could not share the book');
        return;
      }
    }
    if (userId && draft.createdBy !== 'local' && draft.title !== draft.initialTitle) {
      try {
        await updateBookTitleById(draft.id, userId, draft.title);
      } catch {
        Alert.alert('Could not save the book title');
        return;
      }
      setRemote(items => items.map(item => item.id === draft.id ? { ...item, title: draft.title } : item));
    } else if (draft.createdBy === 'local') {
      setLocal(items => items.map(item => item.id === draft.id
        ? { ...item, title: draft.title, is_shared: draft.shared } : item));
    }
    placeBook(draft.id, draft.shelf);
    setMedia(items => ({ ...items, [draft.id]: {
      photo: draft.photo, liveVideo: draft.liveVideo, coverVideo: draft.coverVideo,
    } }));
    setColors(items => ({ ...items, [draft.id]: validHexColor(draft.color) ? draft.color : covers[0].color }));
    setFrames(items => ({ ...items, [draft.id]: draft.frame }));
    setPhotoPositions(items => ({ ...items, [draft.id]: draft.position }));
    setPhotoZooms(items => ({ ...items, [draft.id]: draft.zoom }));
  }, [decide, placeBook, userId]);

  const saveRef = useRef(save);
  const saveEditRef = useRef(saveEdit);
  useEffect(() => {
    saveRef.current = save;
    saveEditRef.current = saveEdit;
  }, [save, saveEdit]);

  useFocusEffect(useCallback(() => {
    const pending = takePendingBook();
    const edited = takeEditedBook();
    if (pending) void saveRef.current(pending);
    else if (edited) void saveEditRef.current(edited).then(() => {
      if (!edited.remove) return refresh();
    });
    else void refresh();
  }, [refresh]));

  const books = (userId ? remote : local).filter(isBook);
  const showAll = allBooks && !editing;

  function confirmDelete(book: Book, label: string) {
    Alert.alert('Are you sure?', `You will not be able to recover the photos within “${book.title}” after deletion.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: label, style: 'destructive', onPress: () => decide(book, true) },
    ]);
  }

  return (
    <GestureHandlerRootView style={styles.screen}>
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
        onLayout={event => {
          const height = event.nativeEvent.layout.height;
          setViewport(current => ({ ...current, height }));
        }}
        onScroll={event => {
          const { contentOffset, layoutMeasurement } = event.nativeEvent;
          setViewport({ top: contentOffset.y, height: layoutMeasurement.height });
        }} scrollEventThrottle={80}
        refreshControl={supabase ? <RefreshControl refreshing={busy} onRefresh={refresh} /> : undefined}>
        <View style={styles.libraryHeader} accessible accessibilityRole="header" accessibilityLabel="Our Favorite Books">
          <Text style={styles.headerIntro}>Our Favorite</Text>
          <Text style={styles.headerTitle}>Books</Text>
        </View>
        {offline && <Action label="Offline · Retry" onPress={refresh} disabled={busy} />}
        {!editing && <View style={styles.filters}>
          <Action label="By Shelf" pill={!showAll} onPress={() => { if (showAll) changeFilter(false); }} />
          <Action label="All Books" pill={showAll} onPress={() => { if (!showAll) changeFilter(true); }} />
        </View>}
        {(showAll ? ['All Books'] : library.shelves).map((shelf, shelfIndex) => {
          const items = showAll ? books : books.filter(book => (library.placements?.[book.id] ?? defaultShelf) === shelf);
          const shelfColor = shelfColorFor(library.accents?.[shelf], shelfIndex);
          const strip = strips[shelf];
          const top = shelfTops[shelf] + (strip?.y ?? 0);
          const visible = focused && !!strip && top < viewport.top + viewport.height &&
            top + rowWidth * columnWidth / coverRatio > viewport.top;
          return <View key={`${account}-shelf-${shelfIndex}-${shelf}`} style={styles.section}
            onLayout={event => {
              const y = event.nativeEvent.layout.y;
              setShelfTops(current => ({ ...current, [shelf]: y }));
            }}>
            {!showAll && <View style={styles.shelfHeader}>
              {editing && shelf !== defaultShelf ? (
                <TextInput
                  accessibilityLabel={`Edit ${shelf} name`}
                  value={shelfDrafts[shelf] ?? shelf}
                  onChangeText={value => renameShelf(shelf, plainText(value, shelfDrafts[shelf] ?? shelf))}
                  onEndEditing={() => commitShelfName(shelf)}
                  style={[styles.shelfInput, { color: shelfColor }]}
                  returnKeyType="done"
                />
              ) : (
                <Text accessibilityRole="header" style={[styles.shelfTitle, { color: shelfColor }]}>{shelf}</Text>
              )}
              {editing && (
                <View style={styles.shelfTools}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Choose color for ${shelf}`}
                    onPress={() => setOpenShelfColor(current => current === shelf ? null : shelf)}
                    style={styles.colorPicker}
                  >
                    <View style={[styles.colorPickerDot, { backgroundColor: shelfColor }]} />
                    <Text style={styles.colorPickerLabel}>▾</Text>
                  </Pressable>
                  {shelf !== defaultShelf && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${shelf} shelf`}
                      onPress={() => removeShelf(shelf)}
                      style={styles.removeShelfButton}
                    >
                      <Text style={styles.removeShelfLabel}>×</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>}
            {editing && openShelfColor === shelf && (
              <View style={styles.colorMenu}>
                {shelfColorOptions.map(option => (
                  <Pressable
                    key={option.color}
                    accessibilityRole="button"
                    accessibilityLabel={option.name}
                    accessibilityState={{ selected: shelfColor === option.color }}
                    onPress={() => {
                      setShelfAccent(shelf, option.color);
                      setOpenShelfColor(null);
                    }}
                    style={[styles.colorOption, { backgroundColor: option.color }]}
                  />
                ))}
              </View>
            )}
            {!items.length && <Text style={styles.note}>No books yet</Text>}
            <View style={styles.shelfBooksViewport} onLayout={event => {
              const { y, width } = event.nativeEvent.layout;
              setStrips(current => ({ ...current, [shelf]: { y, width } }));
            }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shelfScroll}
                scrollEventThrottle={80} onScroll={event => {
                  const x = event.nativeEvent.contentOffset.x;
                  setOffsets(current => ({ ...current, [shelf]: x }));
                }}>
                <View style={styles.grid}>
                  {Array.from({ length: Math.ceil(items.length / 2) }, (_, row) => {
                    const start = row * 2;
                    return <View key={`${shelf}-row-${row}`} style={styles.coverRow}>
                  {items.slice(start, start + 2).map((book, column) => {
                    const actor = book.created_by === 'local' ? 'local' : userId;
                    const locked = busy || (offline && actor !== 'local');
                    const cover = coverFor(colors?.[book.id]);
                    const canCustomize = book.created_by === actor;
                    const photo = media[book.id] ? media[book.id].photo : book.cover_url;
                    const coverVideo = media[book.id]?.coverVideo ?? null;
                    const frame = frames?.[book.id] ?? 'square';
                    const position = photoPositions?.[book.id] ?? { x: 0, y: 0 };
                    const zoom = photoZooms?.[book.id] ?? 1;
                    const liveVideo = media[book.id]?.liveVideo ?? null;
                    const left = row * (rowWidth + rowGap) + column * rowWidth * (1 - columnWidth);
                    const offset = offsets[shelf] ?? 0;
                    const active = visible && left < offset + strip.width && left + rowWidth * columnWidth > offset;
                    return <View key={`${shelf}-book-${book.id}-${start + column}`} style={styles.item}>
                      <BookCover book={book} photo={photo} color={cover.color} frame={frame}
                        position={position} zoom={zoom} livePhoto={!!liveVideo} coverVideo={coverVideo}
                        active={active} editing={editing}
                        canCustomize={canCustomize} locked={locked}
                        open={() => {
                          if (editing) {
                            startBookForm(library.shelves, {
                              id: book.id, title: book.title, initialTitle: book.title, shelf,
                              createdBy: book.created_by, initialShared: book.is_shared, photo, shared: book.is_shared,
                              collaborator: '', color: cover.color, frame, position, zoom, liveVideo, coverVideo,
                            });
                            router.push('/new-book');
                            return;
                          }
                          router.push({ pathname: '/book', params: {
                            id: book.id, title: book.title, cover: cover.name, local: book.created_by === 'local' ? '1' : '0',
                            ...(photo ? { photo } : {}),
                            ...(coverVideo ? { coverVideo } : {}),
                          } });
                        }} />
                      {editing && !canCustomize && library.shelves.map(name => name !== shelf && (
                        <Action key={name} label={`Move to ${name}`} disabled={locked}
                          onPress={() => placeBook(book.id, name)} />
                      ))}
                      {book.requester && <>
                        <Text style={styles.badge}>Deletion requested</Text>
                        {book.requester === actor ? (
                          <Action label="Cancel request" disabled={locked} onPress={() => decide(book, null)} />
                        ) : (
                          <>
                            <Action label="Decline" disabled={locked} onPress={() => decide(book, false)} />
                            <Action label="Approve deletion" disabled={locked} onPress={() => confirmDelete(book, 'Approve deletion')} />
                          </>
                        )}
                      </>}
                    </View>;
                  })}
                    </View>;
                  })}
                </View>
              </ScrollView>
              <View pointerEvents="none" style={styles.acrylicLayer}>
                <View style={[styles.acrylicBar, { backgroundColor: shelfBarColor(shelfColor) }]} />
              </View>
            </View>
          </View>;
        })}
        {editing && <Action label="+ New Shelf" onPress={createShelf} disabled={busy} />}
      </ScrollView>
      <View style={styles.addBookFooter}>
        {editing ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Discard shelf changes"
              onPress={() => finishEditing(false)}
              style={({ pressed }) => [styles.discardButton, pressed && styles.addBookPressed]}
            >
              <Text style={styles.addBookLabel}>Discard</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save shelf changes"
              onPress={() => finishEditing(true)}
              style={({ pressed }) => [styles.saveButton, pressed && styles.addBookPressed]}
            >
              <Text style={styles.addBookLabel}>Save Changes</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add book"
              disabled={busy || !!(offline && userId)}
              onPress={addBook}
              style={({ pressed }) => [
                styles.addBookButton,
                (busy || !!(offline && userId)) && styles.disabled,
                pressed && styles.addBookPressed,
              ]}
            >
              <Text style={styles.addBookLabel}>Add Book</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit shelves"
              disabled={busy || !!(offline && userId)}
              onPress={beginEditing}
              style={({ pressed }) => [
                styles.addShelfButton,
                (busy || !!(offline && userId)) && styles.disabled,
                pressed && styles.addBookPressed,
              ]}
            >
              <Text style={styles.addBookLabel}>Edit Shelves</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { padding: 20, gap: 16, alignSelf: 'center', width: '100%', maxWidth: 480 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  filters: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, minWidth: 44 },
  pill: { minHeight: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: '#e3ebe7' },
  libraryHeader: { alignItems: 'center', paddingTop: 8, paddingBottom: 6 },
  headerIntro: { ...typography.italic, fontSize: 19, color: '#375b50' },
  headerTitle: { ...typography.bold, fontSize: 46, color: '#243c35' },
  link: { ...typography.bold, textAlign: 'center', fontSize: 14, color: '#375b50' },
  disabled: { opacity: 0.45 },
  addBookFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
  },
  addBookButton: {
    alignSelf: 'center', flexShrink: 1, minHeight: 52, paddingHorizontal: 16, paddingVertical: 14,
    borderRadius: 28, backgroundColor: '#4169e1', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000000', shadowOpacity: 0.22, shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6, elevation: 5,
  },
  addShelfButton: {
    alignSelf: 'center', flexShrink: 1, minHeight: 52, paddingHorizontal: 16, paddingVertical: 14,
    borderRadius: 28, backgroundColor: '#d4af37', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000000', shadowOpacity: 0.22, shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6, elevation: 5,
  },
  discardButton: {
    alignSelf: 'center', flexShrink: 1, minHeight: 52, paddingHorizontal: 16, paddingVertical: 14,
    borderRadius: 28, backgroundColor: '#c62828', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000000', shadowOpacity: 0.22, shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6, elevation: 5,
  },
  saveButton: {
    alignSelf: 'center', flexShrink: 1, minHeight: 52, paddingHorizontal: 16, paddingVertical: 14,
    borderRadius: 28, backgroundColor: '#2e7d32', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000000', shadowOpacity: 0.22, shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6, elevation: 5,
  },
  addBookPressed: { transform: [{ scale: 0.96 }], opacity: 0.86 },
  addBookLabel: { ...typography.bold, color: '#ffffff', fontSize: 15, textAlign: 'center' },
  section: { gap: 14, marginBottom: 12 },
  shelfHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shelfTitle: { ...typography.bold, fontSize: 21, color: '#243c35' },
  shelfInput: {
    flex: 1, minHeight: 42, paddingHorizontal: 12, borderRadius: 10,
    borderWidth: 1, borderColor: '#b7c6c0', backgroundColor: '#ffffff',
    ...typography.bold, color: '#243c35', fontSize: 21,
  },
  shelfTools: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  colorPicker: {
    minHeight: 32, paddingHorizontal: 8, borderRadius: 8, flexDirection: 'row',
    alignItems: 'center', gap: 5, backgroundColor: '#ffffff',
    borderWidth: 1, borderColor: '#d7dfdb',
  },
  colorPickerDot: { width: 16, height: 16, borderRadius: 8 },
  colorPickerLabel: { ...typography.bold, color: '#243c35', fontSize: 12 },
  colorMenu: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 10,
    borderRadius: 10, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#d7dfdb',
  },
  colorOption: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#ffffff',
    shadowColor: '#243c35', shadowOpacity: 0.14, shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3, elevation: 2,
  },
  removeShelfButton: {
    width: 30, height: 30, justifyContent: 'center', alignItems: 'center',
  },
  removeShelfLabel: { ...typography.bold, color: '#c62828', fontSize: 24, lineHeight: 28 },
  note: { color: '#625b51' },
  shelfBooksViewport: { position: 'relative' },
  shelfScroll: { width: '100%' },
  grid: { flexDirection: 'row', gap: rowGap },
  coverRow: { width: rowWidth, flexDirection: 'row', justifyContent: 'space-between' },
  item: { width: `${columnWidth * 100}%`, gap: 6 },
  // Match the cover height even when the controls below extend the row.
  acrylicLayer: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  acrylicBar: {
    position: 'absolute', top: '74%', height: '28%', width: '100%',
    borderRadius: 5, borderTopWidth: 1, borderTopColor: '#ffffffb3',
    shadowColor: '#243c35', shadowOpacity: 0.16, shadowOffset: { width: 0, height: 4 }, shadowRadius: 5,
  },
  cover: {
    width: '100%', aspectRatio: coverRatio, padding: 12,
    borderLeftWidth: 5, borderLeftColor: '#00000040', borderRadius: 8,
    ...bookShadow, gap: 8,
  },
  coverHeader: { height: '28%', justifyContent: 'center' },
  title: {
    color: '#f3dbab', fontFamily: Platform.OS === 'ios' ? 'Snell Roundhand' : 'cursive',
    fontSize: 22, textAlign: 'center', flexShrink: 1,
  },
  photo: { width: '80%', alignSelf: 'center', flexShrink: 0 },
  editOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center',
    borderRadius: 8, backgroundColor: '#00000055' },
  liveBadge: { position: 'absolute', top: 6, right: 6, color: '#fffaf0', backgroundColor: '#00000080',
    ...typography.bold, borderRadius: 10, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 3, fontSize: 11 },
  pencilMark: { alignItems: 'center', gap: 1, transform: [{ rotate: '45deg' }] },
  pencilEraser: { width: 9, height: 5, backgroundColor: '#fffaf0', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  pencilShaft: { width: 9, height: 20, backgroundColor: '#fffaf0' },
  pencilTip: {
    borderTopWidth: 6, borderTopColor: '#fffaf0',
    borderLeftWidth: 4.5, borderRightWidth: 4.5, borderLeftColor: 'transparent', borderRightColor: 'transparent',
  },
  badge: { backgroundColor: '#f3dfb4', color: '#684321', padding: 8, borderRadius: 8 },
});
