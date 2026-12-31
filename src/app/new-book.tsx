import { useEffect, useRef, useState } from 'react';
import { router, useIsFocused } from 'expo-router';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text, TextInput, typography } from '../components/typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { launchImageLibraryAsync, UIImagePickerPreferredAssetRepresentationMode } from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { ColorPicker } from '../components/ColorPicker';
import { IconButton } from '../features/IconButton';
import { plainText } from '../features/stickers/plainText';
import { bookShadow } from '../features/Tabletop';
import { covers } from '../features/bookshelf/books';
import { defaultShelf, submitBookEdit, submitNewBook, takeBookForm } from '../features/bookshelf/newBookFlow';
import { BookPhotoFrame } from '../features/bookshelf/BookPhotoFrame';
import { CoverVideo } from '../features/media/Media';
import type { CoverFrame, PhotoPosition } from '../features/bookshelf/newBookFlow';

const frames: { name: CoverFrame; symbol: string }[] = [
  { name: 'heart', symbol: '♥' }, { name: 'circle', symbol: '●' },
  { name: 'square', symbol: '■' }, { name: 'diamond', symbol: '◆' },
  { name: 'spade', symbol: '♠' }, { name: 'club', symbol: '♣' },
];

export default function NewBookScreen() {
  const [{ shelves, editingBook }] = useState(takeBookForm);
  const [shelf, setShelf] = useState(editingBook?.shelf ?? defaultShelf);
  const [title, setTitle] = useState(editingBook?.title ?? '');
  const [photo, setPhoto] = useState<string | null>(editingBook?.photo ?? null);
  const [coverVideo, setCoverVideo] = useState<string | null>(editingBook?.coverVideo ?? null);
  const focused = useIsFocused();
  const [color, setColor] = useState(editingBook?.color ?? covers[0].color);
  const [shared, setShared] = useState(editingBook?.shared ?? false);
  const [partner, setPartner] = useState('');
  const [frame, setFrame] = useState<CoverFrame>(editingBook?.frame ?? 'square');
  const [position, setPosition] = useState<PhotoPosition>(editingBook?.position ?? { x: 0, y: 0 });
  const [zoom, setZoom] = useState(editingBook?.zoom ?? 1);
  const [liveVideo, setLiveVideo] = useState<string | null>(editingBook?.liveVideo ?? null);
  const lastMediaTap = useRef(0);
  const [userId, setUserId] = useState<string | null>(null);
  const collaborator = partner.trim().toLowerCase();
  const validPartner = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(collaborator) && collaborator !== userId;

  useEffect(() => {
    if (supabase) void supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
  }, []);

  async function chooseMedia() {
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images', 'livePhotos', 'videos'], quality: 1,
        preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible });
      if (!result.canceled) {
        const asset = result.assets[0];
        const video = asset.type === 'video' || asset.mimeType?.startsWith('video/');
        lastMediaTap.current = 0;
        setCoverVideo(video ? asset.uri : null);
        setPhoto(video ? null : asset.uri);
        setLiveVideo(video ? null : asset.pairedVideoAsset?.uri ?? null);
        setPosition({ x: 0, y: 0 });
      }
    } catch {
      Alert.alert('Could not open the photo library');
    }
  }

  function create() {
    const draft = { shelf, title: title.trim(), photo, coverVideo, shared, collaborator, color, frame, position, zoom, liveVideo };
    if (editingBook) submitBookEdit({ ...editingBook, ...draft });
    else submitNewBook(draft);
    router.back();
  }

  function removeBook() {
    if (!editingBook) return;
    Alert.alert('Are you sure?', `You will not be able to recover the photos within “${editingBook.title}” after deletion.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: editingBook.initialShared ? 'Request deletion' : 'Delete', style: 'destructive', onPress: () => {
        submitBookEdit({ ...editingBook, remove: true });
        router.back();
      } },
    ]);
  }

  return <GestureHandlerRootView style={styles.screen}><SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView style={styles.keyboard} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
      <View style={styles.header}>
        <IconButton icon="←" label="Back to bookshelf" onPress={() => router.back()} />
      </View>
      <View style={[styles.cover, { backgroundColor: color }]}>
        <View style={styles.coverHeader}>
          <TextInput accessibilityLabel="Book title" placeholder="Your book" value={title}
            onChangeText={value => setTitle(plainText(value, title))} style={styles.coverTitle} returnKeyType="done" />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose cover photo or video"
          onPress={() => {
            const now = Date.now();
            if (!photo || now - lastMediaTap.current < 350) void chooseMedia();
            lastMediaTap.current = now;
          }}>
          {coverVideo ? <CoverVideo uri={coverVideo} active={focused} /> :
            <BookPhotoFrame uri={photo} frame={frame} position={position} zoom={zoom}
              onPositionChange={setPosition} onZoomChange={setZoom} />}
        </Pressable>
      </View>
      {(photo || coverVideo) && <Pressable accessibilityRole="button" onPress={chooseMedia} style={styles.changeMedia}>
        <Text style={styles.label}>Change photo or video</Text>
      </Pressable>}
      {photo && <>
        {liveVideo && <Text accessibilityLabel="Live Photo selected" style={styles.liveBadge}>LIVE</Text>}
      </>}
      {!coverVideo && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.frameOptions}>
        {frames.map(option => <Pressable key={option.name} accessibilityRole="button"
          accessibilityLabel={`${option.name} frame`} accessibilityState={{ selected: frame === option.name }}
          onPress={() => setFrame(option.name)} style={styles.frameOption}>
          <Text style={[styles.frameSymbol, frame === option.name && styles.frameSymbolSelected]}>{option.symbol}</Text>
        </Pressable>)}
      </ScrollView>}
      <ColorPicker label="Cover color" value={color} onChange={setColor} />
      <Text style={styles.label}>Assign to shelf</Text>
      <Text style={styles.help}>All Books shows every book, regardless of shelf.</Text>
      <View style={styles.shelves}>
        {shelves.map(name => <Pressable key={name} accessibilityRole="button"
          accessibilityLabel={`Assign to ${name}`} accessibilityState={{ selected: shelf === name }} onPress={() => setShelf(name)}
          style={[styles.shelf, shelf === name && styles.selectedShelf]}>
          <Text style={[styles.label, shelf === name && styles.createText]}>{name}</Text>
        </Pressable>)}
      </View>
      <View style={styles.shareRow}>
        <View style={styles.shareCopy}><Text style={styles.label}>Share this book</Text><Text style={styles.help}>Invite a collaborator with their account ID.</Text></View>
        <Switch accessibilityLabel="Share this book" value={shared} disabled={!!editingBook?.shared} onValueChange={setShared} />
      </View>
      {shared && !editingBook?.shared && <TextInput style={styles.input} placeholder="Collaborator’s Auth UUID" value={partner}
        autoCapitalize="none" autoCorrect={false} onChangeText={value => setPartner(plainText(value, partner))} />}
      {editingBook && <Pressable accessibilityRole="button" onPress={removeBook} style={styles.deleteBook}>
        <Text style={styles.deleteText}>{editingBook.initialShared ? 'Request deletion' : 'Delete book'}</Text>
      </Pressable>}
    </ScrollView>
    <View style={styles.submitFooter}>
      <Pressable accessibilityRole="button" style={[styles.create,
        (!title.trim() || (shared && !!userId && !validPartner && !editingBook?.shared)) && styles.disabled]}
        disabled={!title.trim() || (shared && !!userId && !validPartner && !editingBook?.shared)} onPress={create}>
        <Text style={styles.createText}>{editingBook ? 'Save changes' : 'Create book'}</Text>
      </Pressable>
    </View>
    </KeyboardAvoidingView>
  </SafeAreaView></GestureHandlerRootView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8f7' },
  shelves: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shelf: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#e3ebe7' },
  selectedShelf: { backgroundColor: '#375b50' },
  keyboard: { flex: 1 },
  content: { padding: 24, paddingBottom: 32, gap: 14, alignSelf: 'center', width: '100%', maxWidth: 480 },
  header: { gap: 12, marginBottom: 8 },
  label: { ...typography.bold, color: '#243c35', fontSize: 16 },
  help: { color: '#625b51', fontSize: 13, marginTop: 3 },
  input: { padding: 12, fontSize: 17, borderWidth: 1, borderColor: '#b7ad9f', borderRadius: 8,
    color: '#243c35', backgroundColor: '#fffaf0' },
  cover: { padding: 20, gap: 12, borderLeftWidth: 12, borderLeftColor: '#00000040', borderRadius: 8,
    ...bookShadow },
  coverHeader: { minHeight: 64, justifyContent: 'center', paddingVertical: 6 },
  changeMedia: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  coverTitle: { color: '#f3dbab', fontFamily: Platform.OS === 'ios' ? 'Snell Roundhand' : 'cursive',
    fontSize: 30, textAlign: 'center', width: '100%', paddingVertical: 6 },
  frameOptions: { flexDirection: 'row', gap: 6 },
  frameOption: { width: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  frameSymbol: { color: '#375b50', fontSize: 25 },
  frameSymbolSelected: { color: '#192f28', fontSize: 30 },
  liveBadge: { alignSelf: 'center', color: '#fffaf0', backgroundColor: '#375b50', borderRadius: 12,
    ...typography.bold, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12 },
  shareCopy: { flex: 1 },
  shareRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 6 },
  submitFooter: { paddingHorizontal: 24, paddingVertical: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  create: { minHeight: 50, borderRadius: 10, backgroundColor: '#375b50', alignItems: 'center', justifyContent: 'center' },
  createText: { ...typography.bold, color: '#fffaf0', fontSize: 17 },
  disabled: { opacity: 0.45 },
  deleteBook: { minHeight: 46, borderRadius: 10, backgroundColor: '#a33c35', alignItems: 'center', justifyContent: 'center' },
  deleteText: { ...typography.bold, color: '#fffaf0', fontSize: 16 },
});
