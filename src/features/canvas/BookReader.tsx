import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { remainingCharacters } from '../media/captions';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CanvasItem } from './CanvasItem';
import { Media, useLivePhotoEntry } from '../media/Media';
import { MediaActions } from '../media/MediaActions';
import { localItem, type Item, type Page } from './pages';
import { useBookPages } from './useBookPages';

function Button({ text, onPress, disabled = false }: { text: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.button}>
    <Text style={[styles.link, disabled && styles.dim]}>{text}</Text>
  </Pressable>;
}

export function BookReader({ bookId, title, local, close }: {
  bookId: string; title: string; local: boolean; close: () => void;
}) {
  const { pages, loading, sessionOnly, unavailable, saving, addPage, addLocalItem, changeItem, retry } = useBookPages(bookId, local);
  const [caption, setCaption] = useState('');
  const [picking, setPicking] = useState(false);
  const remaining = remainingCharacters(caption);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [index, setIndex] = useState(0);
  const [edit, setEdit] = useState(false);
  const [armed, setArmed] = useState<string | null>(null);
  const [viewerId, setViewer] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const page = pages[index];
  const viewer = page?.items.find(item => item.id === viewerId);
  const entry = useLivePhotoEntry(page?.id);

  async function pickMedia() {
    if (!local || !page || picking || remaining < 0) return;
    setPicking(true);
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images', 'videos'] });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.type !== 'image' && asset.type !== 'video') throw new Error('Unsupported media');
      addLocalItem(localItem(page.id, asset.type === 'image' ? 'photo' : 'video', asset.uri, caption));
      setCaption('');
    } catch {
      Alert.alert('Could not add this photo or video');
    } finally {
      setPicking(false);
    }
  }

  async function append() {
    const added = await addPage();
    if (added === undefined) return;
    setIndex(added);
    setArmed(null);
    setEdit(true);
  }

  function tap(item: Item, current: Page) {
    if (dragging || edit || current.id !== page?.id) return;
    if (armed === item.id) {
      setArmed(null);
      setViewer(item.id);
      return;
    }
    const highest = current.items.reduce((max, row) => Math.max(max, row.z_index), item.z_index);
    if (changeItem(item, { z_index: highest + 1 })) setArmed(item.id);
  }

  function canvas(current: Page) {
    return <View style={[styles.paper, size]}>
      {!current.items.length && <Text style={styles.note}>Empty page</Text>}
      {current.items.map(item => <CanvasItem key={item.id} item={item} size={size} items={current.items}
        edit={edit} locked={saving} active={!edit && !viewer && current.id === page?.id}
        entry={entry} front={armed === item.id}
        onTap={() => tap(item, current)} onMove={pose => changeItem(item, pose)} />)}
    </View>;
  }

  return <GestureHandlerRootView style={styles.screen}><SafeAreaView style={styles.screen}>
    <View style={styles.bar}>
      <Button text="Close" disabled={saving || picking} onPress={close} />
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <Button text={edit ? 'Done' : 'Edit / Arrange'} disabled={!page || saving || picking}
        onPress={() => { setArmed(null); setDragging(false); setEdit(!edit); }} />
    </View>
    {local && edit && page && <View style={styles.bar}>
      <View style={styles.footer}>
        <TextInput accessibilityLabel="Caption" placeholder="Caption (optional)" style={styles.caption}
          value={caption} editable={!picking} onChangeText={setCaption} />
        <Text style={styles.hint}>{remaining >= 0 ? `${remaining} characters remaining` :
          `Remove ${-remaining} characters`}</Text>
      </View>
      <Button text="Add media" disabled={saving || picking || remaining < 0} onPress={pickMedia} />
    </View>}
    <View style={styles.viewport} onLayout={({ nativeEvent: { layout } }) =>
      setSize(old => old.width === layout.width && old.height === layout.height ? old :
        { width: layout.width, height: layout.height })}>
      {loading ? <ActivityIndicator /> : unavailable ? <Text style={styles.note}>Book unavailable</Text> :
        !page ? <Text style={styles.note}>No pages yet</Text> :
        size.width > 0 && size.height > 0 && (edit ? canvas(page) :
          <FlatList key={`${size.width}-${size.height}`} data={pages} renderItem={({ item }) => canvas(item)}
            keyExtractor={row => row.id} initialScrollIndex={index} initialNumToRender={2} windowSize={3}
            getItemLayout={(_, i) => ({ length: size.height, offset: i * size.height, index: i })}
            pagingEnabled showsVerticalScrollIndicator={false} bounces={false}
            onScrollBeginDrag={() => { setDragging(true); setArmed(null); }}
            onScrollEndDrag={() => { setDragging(false); }}
            onMomentumScrollBegin={() => { setDragging(true); }}
            onMomentumScrollEnd={() => { setDragging(false); }}
            scrollEventThrottle={16} onScroll={e => {
              const next = Math.max(0, Math.min(pages.length - 1, Math.round(e.nativeEvent.contentOffset.y / size.height)));
              setIndex(next);
            }} />)}
    </View>
    <View style={styles.bar}>
      <View style={styles.footer}>
        {page && <Text style={styles.link}>Page {index + 1} of {pages.length}</Text>}
        {page && page.items.length > 0 && <Text style={styles.hint}>
          {edit ? 'Drag to move. Twist with two fingers to rotate' : 'Tap to bring forward. Tap again to open'}
        </Text>}
        {sessionOnly && <Text style={styles.hint}>{local ? 'Local session' : 'Offline · Changes last until close'}</Text>}
      </View>
      {(!page || edit) && !loading && !unavailable && <Button text="Add page" disabled={saving || picking} onPress={append} />}
    </View>
    <Modal visible={!!viewer} presentationStyle="fullScreen" animationType="fade" onRequestClose={() => setViewer(null)}>
      {viewer && <SafeAreaView style={styles.viewer}>
        <Pressable accessibilityRole="button" onPress={() => setViewer(null)} style={styles.button}>
          <Text style={styles.light}>Close</Text>
        </Pressable>
        <View style={styles.media}><Media item={viewer} full /></View>
        {!!viewer.caption && <Text style={styles.light}>{viewer.caption}</Text>}
        <MediaActions item={viewer} retry={() => retry(viewer)} saving={saving} />
      </SafeAreaView>}
    </Modal>
  </SafeAreaView></GestureHandlerRootView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f1e7' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, paddingHorizontal: 12, gap: 8 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  title: { flex: 1, textAlign: 'center', fontSize: 20, fontFamily: 'Georgia', color: '#243c35' },
  link: { fontWeight: '600', fontSize: 16, color: '#375b50' }, dim: { opacity: 0.45 },
  viewport: { flex: 1, justifyContent: 'center', backgroundColor: '#fffaf0' },
  paper: { backgroundColor: '#fffaf0', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  footer: { flex: 1 }, hint: { color: '#625b51' }, note: { color: '#625b51', textAlign: 'center' },
  caption: { minHeight: 44, fontSize: 16, color: '#243c35', borderBottomWidth: 1, borderColor: '#b7ad9f' },
  viewer: { flex: 1, backgroundColor: '#171b19', paddingHorizontal: 10 }, media: { flex: 1 },
  light: { fontSize: 17, color: '#fffaf0', padding: 8 },
});
