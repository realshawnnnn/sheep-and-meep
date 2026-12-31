import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput, typography } from '../../components/typography';
import { launchImageLibraryAsync, type ImagePickerAsset } from 'expo-image-picker';
import { useFonts } from 'expo-font';
import { useIsFocused } from 'expo-router';
import { ColorPicker } from '../../components/ColorPicker';
import { captionLimit, remainingCharacters } from '../media/captions';
import { IconButton } from '../IconButton';
import { bookShadow } from '../Tabletop';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CanvasItem } from './CanvasItem';
import { useStickers } from '../stickers/session';
import { plainText } from '../stickers/plainText';
import { newText, usePageText, type TextContent, type TextLayer } from './pageText';
import { scrapbookFonts, systemFonts, textFonts } from './textFonts';
import { CoverVideo, Media, useLivePhotoEntry } from '../media/Media';
import { MediaActions } from '../media/MediaActions';
import { localItem, type Item, type Page } from './pages';
import { useBookPages } from './useBookPages';

function Button({ text, onPress, disabled = false }: { text: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.button}>
    <Text style={[styles.link, disabled && styles.dim]}>{text}</Text>
  </Pressable>;
}

export function BookReader({ bookId, title, local, pageColor, coverColor, coverPhoto, coverVideo, close }: {
  bookId: string; title: string; local: boolean; pageColor: string;
  coverColor?: string; coverPhoto?: string; coverVideo?: string; close: () => void;
}) {
  const { pages, loading, unavailable, saving, addPage, addLocalItem, changeItem, deleteItem, retry } = useBookPages(bookId, local);
  const [caption, setCaption] = useState('');
  const [asset, setAsset] = useState<ImagePickerAsset | null>(null);
  const [picking, setPicking] = useState(false);
  const list = useRef<FlatList<Page>>(null);
  const swipeStart = useRef<number | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [index, setIndex] = useState(0);
  const [edit, setEdit] = useState(false);
  const [opened, setOpened] = useState(false);
  const focused = useIsFocused();
  const [readerTranslateY] = useState(() => new Animated.Value(70));
  const [readerOpacity] = useState(() => new Animated.Value(0));
  function openReader() {
    if (opened) return;
    setOpened(true);
    Animated.parallel([
      Animated.timing(readerTranslateY, { toValue: 0, duration: 360, useNativeDriver: true }),
      Animated.timing(readerOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start();
  }
  const coverSwipe = usePanGesture({
    enabled: !opened,
    minDistance: 1,
    runOnJS: true,
    onDeactivate: event => {
      if (event.translationY < -80) openReader();
    },
  });
  const [armed, setArmed] = useState<string | null>(null);
  const [viewerId, setViewer] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const page = pages[index];
  const stickers = useStickers(bookId);
  const textLayers = usePageText(bookId);
  const [fontsLoaded] = useFonts(scrapbookFonts);
  const [textDraft, setTextDraft] = useState<{ pageId: string; content: TextContent; existing?: TextLayer } | null>(null);
  const selectedText = page && textLayers.items(page.id).find(item => item.id === armed);
  const selectedSticker = page && stickers.items(page.id).find(item => item.id === armed);
  const canAddMedia = local && !!page;
  const busy = saving || picking || !!asset;
  const viewer = page?.items.find(item => item.id === viewerId);
  const entry = useLivePhotoEntry(page?.id);

  if (!opened) {
    return <GestureHandlerRootView style={styles.screen}><SafeAreaView style={styles.screen}>
      <View style={styles.bar}>
        <IconButton icon="←" label="Back to Bookshelf" onPress={close} />
        <View style={styles.footer} />
      </View>
      <GestureDetector gesture={coverSwipe}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Swipe up to open ${title}`}
          style={[styles.coverPreview, { backgroundColor: coverColor ?? '#27473e' }]}
        >
          <View style={styles.coverHeader}>
            <Text numberOfLines={2} style={styles.coverPreviewTitle}>{title}</Text>
          </View>
          <View style={styles.coverArt}>
            {coverVideo ? <CoverVideo uri={coverVideo} active={focused} /> :
              coverPhoto && <Image source={{ uri: coverPhoto }} style={styles.coverPreviewImage} resizeMode="cover" />}
          </View>
        </Pressable>
      </GestureDetector>
    </SafeAreaView></GestureHandlerRootView>;
  }

  async function pickMedia() {
    if (!canAddMedia || busy) return;
    setPicking(true);
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images', 'videos'] });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.type !== 'image' && asset.type !== 'video') throw new Error('Unsupported media');
      setAsset(asset);
    } catch {
      Alert.alert('Could not add this photo or video');
    } finally {
      setPicking(false);
    }
  }

  function clearDraft() {
    setAsset(null);
    setCaption('');
  }

  function saveMedia() {
    if (!canAddMedia || !asset || saving || remainingCharacters(caption) < 0) return;
    addLocalItem(localItem(page.id, asset.type === 'image' ? 'photo' : 'video', asset.uri, caption));
    clearDraft();
  }

  async function finishSwipe(offset: number) {
    // The footer is a single extra snap point, including when the book is empty.
    const end = Math.max(1, pages.length);
    if (swipeStart.current === null || Math.round(offset / size.height) < end) return;
    const append = swipeStart.current === end - 1 && !saving;
    swipeStart.current = null;
    const added = append ? await addPage() : undefined;
    if (added === undefined) {
      list.current?.scrollToOffset({ offset: (end - 1) * size.height, animated: true });
      return;
    }
    setIndex(added);
    setArmed(null);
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
    const layer = stickers.items(current.id);
    const labels = textLayers.items(current.id);
    const top = current.items.reduce((highest, item) => Math.max(highest, item.z_index), 0);
    return <View style={[styles.paper, size]}>
      {!current.items.length && !layer.length && !labels.length && <Text style={styles.note}>Empty page</Text>}
      {current.items.map(item => <CanvasItem key={item.id} item={item} size={size} items={current.items}
        edit={edit} locked={busy} active={!edit && !viewer && current.id === page?.id}
        entry={entry} front={armed === item.id}
        onTap={() => tap(item, current)} onSelect={() => setArmed(item.id)}
        onMove={pose => changeItem(item, pose)} />)}
      {(layer.length > 0 || labels.length > 0) && <View pointerEvents="box-none"
        style={[StyleSheet.absoluteFill, { zIndex: top + 1 }]}>
        {layer.map(sticker => <CanvasItem key={sticker.id} sticker={sticker} size={size}
          edit={edit} locked={busy} front={armed === sticker.id}
          onSelect={() => setArmed(sticker.id)}
          onMove={pose => stickers.move(sticker.id, pose, current.id)} />)}
        {labels.map(label => <CanvasItem key={label.id} textLayer={label} size={size}
          edit={edit} locked={busy} front={armed === label.id}
          onSelect={() => setArmed(label.id)}
          onMove={pose => textLayers.move(current.id, label, pose)} />)}
      </View>}
    </View>;
  }

  return <GestureHandlerRootView style={styles.screen}><Animated.View style={[styles.screen, {
    transform: [{ translateY: readerTranslateY }], opacity: readerOpacity,
  }]}><SafeAreaView style={styles.screen}>
    <View style={styles.bar}>
      <IconButton icon="←" label="Back to Bookshelf" disabled={busy} onPress={close} />
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <IconButton icon="pencil" label={edit ? 'Done' : 'Edit'} selected={edit} disabled={!page || busy || dragging}
        onPress={() => { setArmed(null); setDragging(false); setEdit(!edit); }} />
    </View>
    <Modal visible={!!asset} presentationStyle="fullScreen" animationType="fade" onRequestClose={clearDraft}>
      {asset && <SafeAreaView style={styles.captionModal}>
        <KeyboardAvoidingView style={styles.captionKeyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.captionMedia}>
          {asset.type === 'image' ? <Image source={{ uri: asset.uri }} style={styles.captionImage} resizeMode="contain" /> :
            <Text style={styles.light}>Video selected</Text>}
        </View>
        <View style={styles.captionBar}>
          <TextInput accessibilityLabel="Caption" placeholder="Caption" style={styles.caption} autoFocus
            placeholderTextColor="#c6c0b5"
            value={caption} maxLength={captionLimit} onChangeText={value => setCaption(plainText(value, caption))}
            onSubmitEditing={saveMedia} returnKeyType="done" />
          <Text style={styles.captionCount}>{captionLimit - remainingCharacters(caption)}/{captionLimit}</Text>
          <IconButton icon="✓" label="Save caption" disabled={saving} onPress={saveMedia} />
        </View>
        </KeyboardAvoidingView>
      </SafeAreaView>}
    </Modal>
    {textDraft && <KeyboardAvoidingView style={styles.textOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.textBox}>
          <TextInput autoFocus multiline accessibilityLabel="Page text" placeholder="Page text"
            style={[styles.textEditor, { fontFamily: textDraft.content.fontFamily, color: textDraft.content.color,
              backgroundColor: pageColor }]}
            value={textDraft.content.text}
            onChangeText={value => setTextDraft({ ...textDraft,
              content: { ...textDraft.content, text: plainText(value, textDraft.content.text) } })} />
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.editorScroll}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always"
              contentContainerStyle={styles.textOptions}>
              {(fontsLoaded ? textFonts : systemFonts).map(font => {
                const fontFamily = font === 'System' ? undefined : font;
                const selected = textDraft.content.fontFamily === fontFamily;
                return <Pressable key={font} accessibilityRole="button" accessibilityLabel={`${font} font`}
                  accessibilityState={{ selected }} style={[styles.fontOption, selected && styles.selectedFont]}
                  onPress={() => setTextDraft({ ...textDraft, content: { ...textDraft.content, fontFamily } })}>
                  <Text style={[styles.fontLabel, { fontFamily }]}>{font}</Text>
                </Pressable>;
              })}
            </ScrollView>
            <ColorPicker label="Text color" value={textDraft.content.color}
              onChange={color => setTextDraft({ ...textDraft, content: { ...textDraft.content, color } })} />
          </ScrollView>
          <View style={styles.bar}>
            <Button text="Cancel" onPress={() => setTextDraft(null)} />
            <Button text="Save" disabled={!textDraft.content.text.trim()} onPress={() => {
              setArmed(textLayers.save(textDraft.pageId, textDraft.content, textDraft.existing));
              setTextDraft(null);
            }} />
          </View>
        </View>
    </KeyboardAvoidingView>}
    <View style={[styles.viewport, { backgroundColor: pageColor }]} onLayout={({ nativeEvent: { layout } }) =>
      setSize(old => old.width === layout.width && old.height === layout.height ? old :
        { width: layout.width, height: layout.height })}>
      {loading ? <ActivityIndicator /> : unavailable ? <Text style={styles.note}>Book unavailable</Text> :
        size.width > 0 && size.height > 0 && (edit && page ? canvas(page) :
          <FlatList ref={list} key={`${size.width}-${size.height}-${pages.length}`}
            data={pages} renderItem={({ item }) => canvas(item)}
            keyExtractor={row => row.id} initialScrollIndex={index} initialNumToRender={2} windowSize={3}
            ListEmptyComponent={<View style={[styles.paper, size]}><Text style={styles.note}>No pages yet</Text></View>}
            ListFooterComponent={<View style={size} />}
            getItemLayout={(_, i) => ({ length: size.height, offset: i * size.height, index: i })}
            pagingEnabled scrollEnabled={!saving} showsVerticalScrollIndicator={false} bounces={false}
            onScrollBeginDrag={() => {
              swipeStart.current = index;
              setDragging(true);
              setArmed(null);
            }}
            onScrollEndDrag={({ nativeEvent }) => {
              setDragging(false);
              if (nativeEvent.targetContentOffset) void finishSwipe(nativeEvent.targetContentOffset.y);
              else if (!nativeEvent.velocity?.y) void finishSwipe(nativeEvent.contentOffset.y);
            }}
            onMomentumScrollBegin={() => { setDragging(true); }}
            onMomentumScrollEnd={({ nativeEvent }) => {
              setDragging(false);
              void finishSwipe(nativeEvent.contentOffset.y);
            }}
            scrollEventThrottle={16} onScroll={e => {
              const next = Math.max(0, Math.min(pages.length - 1, Math.round(e.nativeEvent.contentOffset.y / size.height)));
              setIndex(next);
            }} />)}
      {edit && page && !asset && <View style={styles.add}>
        <Button text="Add text" disabled={busy} onPress={() => setTextDraft({ pageId: page.id, content: newText })} />
        {canAddMedia && <IconButton icon="+" label="Add media" disabled={busy} onPress={pickMedia} />}
      </View>}
    </View>
    <View style={styles.bar}>
      <View style={styles.footer}>
        {page && <Text style={styles.link} accessibilityLabel={`Page ${index + 1} of ${pages.length}`}>
          {index + 1}/{pages.length}
        </Text>}
      </View>
      {edit && page && selectedText && <>
        <Button text="Edit text" disabled={busy}
          onPress={() => setTextDraft({ pageId: page.id, content: selectedText, existing: selectedText })} />
        <IconButton icon="trash" label="Delete text" disabled={busy}
          onPress={() => {
            textLayers.remove(page.id, selectedText.id);
            setArmed(null);
          }} />
      </>}
      {edit && page && selectedSticker && <IconButton icon="trash" label="Remove sticker"
        disabled={busy} onPress={() => {
          stickers.remove(selectedSticker.id, page.id);
          setArmed(null);
        }} />}
      {edit && armed && page?.items.some(item => item.id === armed) && <IconButton icon="trash" label="Delete photo"
        disabled={busy} onPress={() => Alert.alert('Delete photo?', 'This photo will be removed from the page.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => {
            const item = page.items.find(row => row.id === armed);
            if (item) void deleteItem(item).then(deleted => { if (deleted) setArmed(null); });
          } },
        ])} />}
    </View>
    <Modal visible={!!viewer} presentationStyle="fullScreen" animationType="fade" onRequestClose={() => setViewer(null)}>
      {viewer && <SafeAreaView style={styles.viewer}>
        <View style={styles.viewerHeader}>
          <IconButton icon="×" label="Close viewer" onPress={() => setViewer(null)} />
        </View>
        <View style={styles.media}><Media item={viewer} full /></View>
        {!!viewer.caption && <Text style={styles.viewerCaption}>{viewer.caption}</Text>}
        <MediaActions item={viewer} retry={() => retry(viewer)} saving={saving} />
      </SafeAreaView>}
    </Modal>
  </SafeAreaView></Animated.View></GestureHandlerRootView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8f7' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, paddingHorizontal: 12, gap: 8 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  title: { flex: 1, textAlign: 'center', fontSize: 20, color: '#243c35' },
  link: { ...typography.bold, fontSize: 15, color: '#375b50' }, dim: { opacity: 0.45 },
  viewport: {
    flex: 1, marginHorizontal: 14, justifyContent: 'center',
    ...bookShadow,
  },
  paper: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  add: { position: 'absolute', bottom: 12, right: 12, flexDirection: 'row', alignItems: 'center',
    paddingLeft: 10, paddingRight: 4, backgroundColor: '#f6f8f7', borderRadius: 22 },
  footer: { flex: 1 }, note: { color: '#625b51', textAlign: 'center' },
  caption: { flex: 1, minHeight: 44, fontSize: 16, color: '#fffaf0', borderBottomWidth: 1, borderColor: '#b7ad9f' },
  viewer: { flex: 1, backgroundColor: '#171b19', paddingHorizontal: 10 }, media: { flex: 1 },
  viewerHeader: { alignItems: 'flex-start', paddingBottom: 6 },
  viewerCaption: { color: '#fffaf0', fontSize: 17, paddingHorizontal: 10, paddingVertical: 10 },
  coverPreview: {
    flex: 1, margin: 14, borderRadius: 12, alignItems: 'center', padding: 18,
    overflow: 'hidden',
    ...bookShadow,
  },
  coverHeader: { width: '100%', minHeight: '22%', justifyContent: 'center', paddingVertical: 12 },
  coverArt: { flex: 1, width: '100%', justifyContent: 'center', overflow: 'hidden', borderRadius: 8 },
  coverPreviewImage: { width: '100%', height: '100%' },
  coverPreviewTitle: {
    color: '#f3dbab', fontFamily: Platform.OS === 'ios' ? 'Snell Roundhand' : 'cursive',
    fontSize: 42, textAlign: 'center', paddingHorizontal: 28,
  },
  light: { fontSize: 17, color: '#fffaf0', padding: 8 },
  captionModal: { flex: 1, backgroundColor: '#171b19', paddingHorizontal: 12 },
  captionKeyboard: { flex: 1 },
  textOverlay: { ...StyleSheet.absoluteFill, zIndex: 2, justifyContent: 'center', paddingHorizontal: 24 },
  textBox: { flexShrink: 1, backgroundColor: '#fffdf7', borderRadius: 14, ...bookShadow },
  editorScroll: { flexGrow: 0, flexShrink: 1 },
  textEditor: { minHeight: 64, maxHeight: 120, padding: 16, fontSize: 24, textAlignVertical: 'top',
    borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  textOptions: { alignItems: 'center', paddingHorizontal: 10, gap: 4 },
  fontOption: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10 },
  selectedFont: { backgroundColor: '#e3ebe7' },
  fontLabel: { color: '#243c35', fontSize: 17 },
  captionMedia: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  captionImage: { width: '100%', height: '100%' },
  captionBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8 },
  captionCount: { color: '#d0cabe', fontSize: 13 },
});
