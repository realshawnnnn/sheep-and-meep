import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { launchImageLibraryAsync } from 'expo-image-picker';
import {
  Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { createBook, deleteBook, loadBooks, starter, type Book } from './books';

function Action({ label, onPress, disabled }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.action}>
      <Text style={[styles.link, disabled && styles.disabled]}>{label}</Text>
    </Pressable>
  );
}

function Cover({ photo }: { photo: string | null }) {
  return (
    <View style={styles.photo}>
      {photo ? <Image source={{ uri: photo }} style={styles.image} /> : <Text>Cover photo</Text>}
    </View>
  );
}

function NewBook({ userId, save, close, busy }: {
  userId: string | null;
  save: (title: string, photo: string | null, shared: boolean, collaborator: string) => void;
  close: () => void;
  busy: boolean;
}) {
  const [title, setTitle] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const [partner, setPartner] = useState('');
  const id = partner.trim().toLowerCase();
  const validPartner = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) && id !== userId;

  async function pickPhoto() {
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled) setPhoto(result.assets[0].uri);
    } catch {
      Alert.alert('Could not open the photo library');
    }
  }

  return (
    <View style={styles.form}>
      <TextInput style={styles.input} placeholder="Book title" value={title} onChangeText={setTitle} />
      <Pressable accessibilityRole="button" accessibilityLabel="Choose cover photo" onPress={pickPhoto}>
        <Cover photo={photo} />
      </Pressable>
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
          onPress={() => save(title.trim(), photo, shared, id)} />
      </View>
    </View>
  );
}

// Canvas drafts use these IDs for the lifetime of the local session.
let nextLocalBookId = 0;

export function Bookshelf() {
  const [local, setLocal] = useState([starter]);
  const [remote, setRemote] = useState<Book[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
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
      }
      setUserId(id);
      const books = id ? await loadBooks(id) : [];
      setRemote(books);
      if (books.length) setLocal(current => current.filter(book => book.id !== starter.id));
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

  async function save(title: string, photo: string | null, shared: boolean, partner: string) {
    if (!userId) {
      const book = {
        ...starter, id: String(++nextLocalBookId), title, cover_url: photo, is_shared: shared,
      };
      setLocal(books => [...books, book]);
      setCreating(false);
      return;
    }
    setBusy(true);
    try {
      const id = await createBook(userId, title, shared ? partner : null);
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

  const books = userId && remote.length ? remote : local;
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
        refreshControl={supabase ? <RefreshControl refreshing={busy} onRefresh={refresh} /> : undefined}>
        <View style={styles.row}>
          <Text style={styles.heading}>Bookshelf</Text>
          <Action label="New book" disabled={busy || creating || !!(offline && userId)}
            onPress={() => setCreating(true)} />
        </View>
        {offline && <Action label="Offline · Retry" onPress={refresh} disabled={busy} />}
        {!userId && <Text style={styles.note}>Local session · Sharing requires both accounts</Text>}
        {creating && <NewBook userId={userId} save={save} close={() => setCreating(false)} busy={busy} />}
        {!books.length && <Text style={styles.note}>No books yet</Text>}
        {books.map(book => {
          const actor = book.created_by === 'local' ? 'local' : userId;
          const locked = busy || (offline && actor !== 'local');
          return (
            <View key={book.id} style={styles.item}>
              <Pressable style={styles.cover} accessibilityRole="button" accessibilityLabel={book.title}
                onPress={() => router.push({ pathname: '/book', params: {
                  id: book.id, title: book.title, local: book.created_by === 'local' ? '1' : '0',
                } })}>
                <Text style={styles.title}>{book.title}</Text>
                <Cover photo={photos[book.id] ?? book.cover_url} />
              </Pressable>
              {book.requester ? (
                <>
                  <Text style={styles.badge}>Deletion requested</Text>
                  {book.requester === actor ? (
                    <Action label="Cancel request" disabled={locked} onPress={() => decide(book, null)} />
                  ) : (
                    <View style={styles.row}>
                      <Action label="Decline" disabled={locked} onPress={() => decide(book, false)} />
                      <Action label="Approve deletion" disabled={locked} onPress={() => decide(book, true)} />
                    </View>
                  )}
                </>
              ) : book.is_shared ? (
                <Action label="Request deletion" disabled={locked} onPress={() => decide(book, true)} />
              ) : book.created_by === actor && (
                <Action label="Delete" disabled={locked} onPress={() => Alert.alert(
                  'Delete book?', book.title, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => decide(book, true) },
                  ],
                )} />
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f1e7' },
  content: { padding: 24, gap: 24, alignSelf: 'center', width: '100%', maxWidth: 480 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { fontFamily: 'Georgia', fontSize: 32, color: '#243c35' },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  link: { fontSize: 16, fontWeight: '600', color: '#375b50' },
  disabled: { opacity: 0.45 },
  note: { color: '#625b51', textAlign: 'center' },
  form: { gap: 16, padding: 16, backgroundColor: '#fffaf0', borderRadius: 12 },
  input: { padding: 12, fontSize: 17, borderWidth: 1, borderColor: '#b7ad9f', borderRadius: 8 },
  item: { alignItems: 'center', gap: 10 },
  cover: {
    width: '88%', maxWidth: 310, padding: 24, backgroundColor: '#27473e',
    borderLeftWidth: 14, borderLeftColor: '#18332c', borderRadius: 8,
    shadowColor: '#382d20', shadowOpacity: 0.24, shadowOffset: { width: 4, height: 7 },
    shadowRadius: 7, gap: 24, paddingBottom: 44,
  },
  title: { color: '#f3dbab', fontFamily: 'Georgia', fontSize: 30, textAlign: 'center' },
  photo: { backgroundColor: '#e9dfcc', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  badge: { backgroundColor: '#f3dfb4', color: '#684321', padding: 8, borderRadius: 8 },
});
