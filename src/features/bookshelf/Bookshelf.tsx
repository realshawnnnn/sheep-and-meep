import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { launchImageLibraryAsync } from 'expo-image-picker';
import {
  Alert, Image, PanResponder, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { supabase } from '../../lib/supabase';
import { IconButton } from '../IconButton';
import { CanvasItem } from '../canvas/CanvasItem';
import { useStickers } from '../stickers/session';
import { StickerTrayModal } from '../stickers/StickerTrayModal';
import { bookShadow, Tabletop } from '../Tabletop';
import { coverFor, covers, createBook, deleteBook, loadBooks, type Book, updateBookTitle } from './books';

function Action({ label, onPress, disabled, pill = false }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  pill?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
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

function BookTitle({ book, editing, enabled, save }: {
  book: Book; editing: boolean; enabled: boolean; save: (title: string) => void;
}) {
  const [value, setValue] = useState(book.title);
  useEffect(() => setValue(book.title), [book.title]);
  if (!editing || !enabled) return <Text style={styles.title}>{book.title}</Text>;
  return <TextInput accessibilityLabel="Book title" value={value} onChangeText={setValue}
    onBlur={() => save(value.trim())} selectTextOnFocus style={styles.editTitle} />;
}

function Cover({ photo, editing = false, children }: {
  photo: string | null; editing?: boolean; children?: ReactNode;
}) {
  return (
    <View style={styles.photo}>
      {photo ? <Image source={{ uri: photo }} style={styles.image} /> : <Text>Cover photo</Text>}
      {editing && <View style={styles.photoOverlay}><PencilMark /></View>}
      {children}
    </View>
  );
}

function BookCover({ book, photo, color, editing, canCustomize, locked, startDrag, open, rename, changeColor }: {
  book: Book; photo: string | null; color: string; editing: boolean; canCustomize: boolean; locked: boolean;
  startDrag: () => void; open: () => void; rename: (title: string) => void; changeColor: (color: string) => void;
}) {
  const stickers = useStickers(book.id);
  const editable = editing && canCustomize && !locked;
  const [tray, setTray] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  if (!editable && selected) setSelected(null);
  return <>
    <Pressable style={[styles.cover, { backgroundColor: color }]} accessibilityRole="button"
      accessibilityLabel={editing ? `Change cover photo for ${book.title}` : book.title}
      disabled={locked} onLongPress={startDrag} onPress={open}>
      <BookTitle book={book} editing={editing} enabled={canCustomize} save={rename} />
      <Cover photo={photo} editing={editable}>
        {/* The measured photo rectangle sits below the entire title, including wrapped lines. */}
        <View style={styles.stickerBounds} pointerEvents={editable ? 'box-none' : 'none'}
          onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
          {size.width > 0 && size.height > 0 && stickers.items().map(sticker =>
            <CanvasItem key={sticker.id} sticker={sticker} size={size} edit={editable} locked={false}
              front={editable && selected === sticker.id} onSelect={() => setSelected(sticker.id)}
              onMove={pose => stickers.move(sticker.id, pose)} />)}
        </View>
      </Cover>
    </Pressable>
    {editable && <>
      <TextInput accessibilityLabel="Cover color hex" placeholder="#27473E" defaultValue={color}
        maxLength={7} autoCapitalize="characters" onChangeText={changeColor} style={styles.colorInput} />
      <View style={styles.row}>
        <Action label="Stickers" pill onPress={() => setTray(true)} />
        {selected && <IconButton icon="trash" label="Remove cover sticker" selected onPress={() => {
          stickers.remove(selected);
          setSelected(null);
        }} />}
      </View>
    </>}
    {tray && editable && <StickerTrayModal close={() => setTray(false)} add={uri => {
      setSelected(stickers.add(uri));
      setTray(false);
    }} />}
  </>;
}

async function pickPhoto(setPhoto: (uri: string) => void) {
  try {
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  } catch {
    Alert.alert('Could not open the photo library');
  }
}

function validHexColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function DraggableBook({ index, enabled, onMove, children }: {
  index: number;
  enabled: boolean;
  onMove: (index: number, direction: number) => void;
  children: (startDrag: () => void, dragging: boolean) => ReactNode;
}) {
  const [dragging, setDragging] = useState(false);
  const [offset, setOffset] = useState(0);
  const draggingRef = useRef(false);
  const indexRef = useRef(index);
  const baselineRef = useRef(0);
  const moveRef = useRef(onMove);
  useEffect(() => { indexRef.current = index; moveRef.current = onMove; }, [index, onMove]);

  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: () => enabled && draggingRef.current,
    onPanResponderMove: (_, gesture) => {
      const distance = gesture.dy - baselineRef.current;
      setOffset(Math.max(-70, Math.min(70, distance)));
      if (distance > 90) {
        moveRef.current(indexRef.current, 1);
        baselineRef.current = gesture.dy;
        setOffset(0);
      } else if (distance < -90) {
        moveRef.current(indexRef.current, -1);
        baselineRef.current = gesture.dy;
        setOffset(0);
      }
    },
    onPanResponderRelease: () => {
      draggingRef.current = false;
      baselineRef.current = 0;
      setDragging(false);
      setOffset(0);
    },
    onPanResponderTerminate: () => {
      draggingRef.current = false;
      baselineRef.current = 0;
      setDragging(false);
      setOffset(0);
    },
  })).current;

  function startDrag() {
    if (!enabled) return;
    draggingRef.current = true;
    baselineRef.current = 0;
    setDragging(true);
  }

  return <View {...responder.panHandlers} style={dragging ? {
    transform: [{ translateY: offset }], zIndex: 2,
  } : undefined}>
    {children(startDrag, dragging)}
  </View>;
}

function NewBook({ userId, save, close, busy }: {
  userId: string | null;
  save: (title: string, photo: string | null, shared: boolean, collaborator: string, color: string) => void;
  close: () => void;
  busy: boolean;
}) {
  const [title, setTitle] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [color, setColor] = useState(covers[0].color);
  const [shared, setShared] = useState(false);
  const [partner, setPartner] = useState('');
  const id = partner.trim().toLowerCase();
  const validPartner = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) && id !== userId;

  return (
    <View style={styles.form}>
      <TextInput style={styles.input} placeholder="Book title" value={title} onChangeText={setTitle} />
      <Pressable accessibilityRole="button" accessibilityLabel="Choose cover photo" onPress={() => pickPhoto(setPhoto)}>
        <Cover photo={photo} />
      </Pressable>
      <TextInput accessibilityLabel="Cover color hex" placeholder="#27473E" value={color}
        maxLength={7} autoCapitalize="characters" onChangeText={setColor} style={styles.colorInput} />
      <View style={styles.row}>
        <Text>Collaborator</Text>
        <Switch accessibilityLabel="Collaborator" value={shared} onValueChange={setShared} />
      </View>
      {shared && userId && (
        <TextInput style={styles.input} placeholder="Collaborator’s Auth UUID" value={partner}
          autoCapitalize="none" autoCorrect={false} onChangeText={setPartner} />
      )}
      <View style={styles.row}>
        <Action label="Cancel" onPress={close} disabled={busy} />
        <Action label="Create" disabled={busy || !title.trim() || !!(shared && userId && !validPartner)}
          onPress={() => save(title.trim(), photo, shared, id, color)} />
      </View>
    </View>
  );
}

let nextLocalBookId = 0;

export function Bookshelf() {
  const [local, setLocal] = useState<Book[]>([]);
  const [remote, setRemote] = useState<Book[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [colors, setColors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(!!supabase);
  const [offline, setOffline] = useState(false);
  const lastUser = useRef<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    if (!supabase) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const id = data.session?.user.id ?? null;
      if (lastUser.current !== id) {
        lastUser.current = id;
        setRemote([]);
        setCreating(false);
        setEditing(false);
      }
      setUserId(id);
      const books = id ? await loadBooks(id) : [];
      setRemote(previous => {
        const byId = new Map(books.map(book => [book.id, book]));
        const ordered = previous.flatMap(book => {
          const updated = byId.get(book.id);
          byId.delete(book.id);
          return updated ? [updated] : [];
        });
        return [...ordered, ...byId.values()];
      });
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  async function save(title: string, photo: string | null, shared: boolean, partner: string, color: string) {
    if (!userId) {
      const book: Book = {
        id: String(++nextLocalBookId), title, cover_url: photo, is_shared: shared,
        created_by: 'local', requester: null,
      };
      setLocal(books => [...books, book]);
      setColors(current => ({ ...current, [book.id]: validHexColor(color) ? color : covers[0].color }));
      setCreating(false);
      return;
    }
    setBusy(true);
    try {
      const id = await createBook(userId, title, shared ? partner : null);
      setColors(current => ({ ...current, [id]: validHexColor(color) ? color : covers[0].color }));
      if (photo) setPhotos(current => ({ ...current, [id]: photo }));
    } catch (error) {
      Alert.alert(error instanceof Error ? error.message : 'Could not confirm creation');
    } finally {
      setCreating(false);
      await refresh();
    }
  }

  async function decide(book: Book, vote: boolean | null) {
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
  }

  const showRemote = !!userId && remote.length > 0;
  const books = showRemote ? remote : local;

  function move(index: number, direction: number) {
    const next = [...books];
    const [book] = next.splice(index, 1);
    next.splice(index + direction, 0, book);
    if (showRemote) setRemote(next);
    else setLocal(next);
  }

  function confirmDelete(book: Book, label: string) {
    Alert.alert('Are you sure?', `You will not be able to recover the photos within “${book.title}” after deletion.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: label, style: 'destructive', onPress: () => decide(book, true) },
    ]);
  }

  async function rename(book: Book, title: string) {
    if (!title || title === book.title) return;
    const update = (items: Book[]) => items.map(item => item.id === book.id ? { ...item, title } : item);
    if (showRemote) setRemote(update);
    else setLocal(update);
    if (!userId || book.created_by === 'local') return;
    try {
      await updateBookTitle(book, userId, title);
    } catch {
      Alert.alert('Could not save the book title');
    }
  }

  return (
    <GestureHandlerRootView style={styles.screen}>
    <SafeAreaView style={styles.screen}>
      <Tabletop />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
        refreshControl={supabase ? <RefreshControl refreshing={busy} onRefresh={refresh} /> : undefined}>
        <View style={styles.row}>
          <Action pill label={editing ? 'Done' : 'Edit'} disabled={busy || creating || (!editing && !books.length)}
            onPress={() => setEditing(!editing)} />
          {!editing && <IconButton icon="+" label="New book" disabled={busy || creating || !!(offline && userId)}
            onPress={() => setCreating(true)} />}
        </View>
        {offline && <Action label="Offline · Retry" onPress={refresh} disabled={busy} />}
        {creating && <NewBook userId={userId} save={save} close={() => setCreating(false)} busy={busy} />}
        {!books.length && <Text style={styles.note}>No books yet</Text>}
        {books.map((book, index) => {
          const actor = book.created_by === 'local' ? 'local' : userId;
          const locked = busy || (offline && actor !== 'local');
          const cover = coverFor(colors[book.id]);
          const canCustomize = book.created_by === actor;
          const photo = photos[book.id] ?? book.cover_url;
          return (
            <DraggableBook key={book.id} index={index} enabled={editing} onMove={move}>
              {(startDrag, draggingBook) => <View style={styles.item}>
              {editing && !book.requester && (book.is_shared || canCustomize) && <View style={styles.deleteOverlay}>
                <IconButton icon="×" danger label={book.is_shared ? 'Request deletion' : 'Delete book'} disabled={locked}
                  onPress={() => confirmDelete(book, book.is_shared ? 'Request deletion' : 'Delete')} />
              </View>}
              <BookCover book={book} photo={photo} color={cover.color} editing={editing}
                canCustomize={canCustomize} locked={locked} startDrag={startDrag}
                rename={title => { void rename(book, title); }}
                changeColor={value => {
                  if (validHexColor(value)) setColors(current => ({ ...current, [book.id]: value }));
                }}
                open={() => {
                  if (draggingBook) return;
                  if (editing) {
                    if (!canCustomize) return;
                    void pickPhoto(uri => setPhotos(current => ({ ...current, [book.id]: uri })));
                    return;
                  }
                  router.push({ pathname: '/book', params: {
                    id: book.id, title: book.title, cover: cover.name, local: book.created_by === 'local' ? '1' : '0',
                  } });
                }} />
              {book.requester ? (
                <>
                  <Text style={styles.badge}>Deletion requested</Text>
                  {book.requester === actor ? (
                    <Action label="Cancel request" disabled={locked} onPress={() => decide(book, null)} />
                  ) : (
                    <View style={styles.row}>
                      <Action label="Decline" disabled={locked} onPress={() => decide(book, false)} />
                      <Action label="Approve deletion" disabled={locked} onPress={() => confirmDelete(book, 'Approve deletion')} />
                    </View>
                  )}
                </>
              ) : null}
              </View>}
            </DraggableBook>
          );
        })}
      </ScrollView>
    </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#e9ceac' },
  content: { padding: 24, gap: 24, alignSelf: 'center', width: '100%', maxWidth: 480 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  pill: { minHeight: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: '#fffaf0' },
  link: { fontSize: 16, fontWeight: '600', color: '#375b50' },
  disabled: { opacity: 0.45 },
  note: { color: '#625b51', textAlign: 'center' },
  form: { gap: 16, padding: 16, backgroundColor: '#fffaf0', borderRadius: 12 },
  input: { padding: 12, fontSize: 17, borderWidth: 1, borderColor: '#b7ad9f', borderRadius: 8 },
  colorInput: { padding: 12, width: '100%', fontSize: 16, borderWidth: 1, borderColor: '#b7ad9f',
    borderRadius: 8, color: '#243c35', backgroundColor: '#fffaf0' },
  item: { alignItems: 'center', gap: 10, position: 'relative' },
  deleteOverlay: { position: 'absolute', top: -6, right: 12, zIndex: 3 },
  cover: {
    width: '88%', maxWidth: 310, padding: 24,
    borderLeftWidth: 14, borderLeftColor: '#00000040', borderRadius: 8,
    ...bookShadow, gap: 24, paddingBottom: 44, justifyContent: 'center',
  },
  title: {
    color: '#f3dbab', fontFamily: Platform.OS === 'ios' ? 'Snell Roundhand' : 'cursive',
    fontSize: 34, textAlign: 'center',
  },
  editTitle: {
    color: '#f3dbab', fontFamily: Platform.OS === 'ios' ? 'Snell Roundhand' : 'cursive',
    fontSize: 30, textAlign: 'center', borderBottomWidth: 1, borderBottomColor: '#f3dbab',
    minWidth: '100%', paddingVertical: 0,
  },
  photo: { backgroundColor: '#e9dfcc', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  stickerBounds: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  photoOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#00000080' },
  pencilMark: { alignItems: 'center', gap: 1, transform: [{ rotate: '45deg' }] },
  pencilEraser: { width: 9, height: 5, backgroundColor: '#fffaf0', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  pencilShaft: { width: 9, height: 20, backgroundColor: '#fffaf0' },
  pencilTip: {
    borderTopWidth: 6, borderTopColor: '#fffaf0',
    borderLeftWidth: 4.5, borderRightWidth: 4.5, borderLeftColor: 'transparent', borderRightColor: 'transparent',
  },
  badge: { backgroundColor: '#f3dfb4', color: '#684321', padding: 8, borderRadius: 8 },
});
