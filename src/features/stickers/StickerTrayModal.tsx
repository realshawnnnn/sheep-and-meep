import { useState } from 'react';
import { FlatList, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StickerCreatorModal } from './StickerCreatorModal';

const tray: string[] = [];

export function StickerTrayModal({ add, close }: { add: (uri: string) => void; close: () => void }) {
  const [creating, setCreating] = useState(false);
  return <Modal animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
    <SafeAreaView style={styles.screen}>
      {creating ? <StickerCreatorModal cancel={() => setCreating(false)} save={uri => {
        tray.unshift(uri);
        setCreating(false);
      }} /> : <>
        <View style={styles.row}>
          <Pressable onPress={close} style={styles.button}><Text style={styles.label}>Close</Text></Pressable>
          <Pressable onPress={() => setCreating(true)} style={styles.button}>
            <Text style={styles.label}>Create sticker</Text>
          </Pressable>
        </View>
        <FlatList data={tray} numColumns={3} keyExtractor={(_, index) => String(index)}
          ListEmptyComponent={<Text style={styles.label}>Create a sticker to use on pages and covers.</Text>}
          renderItem={({ item, index }) => <Pressable accessibilityRole="button"
            accessibilityLabel={`Add sticker ${index + 1}`} style={styles.tile} onPress={() => add(item)}>
            <Image source={{ uri: item }} style={styles.image} resizeMode="contain" />
          </Pressable>} />
      </>}
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, gap: 16, backgroundColor: '#e9ceac' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  button: { paddingHorizontal: 16, minHeight: 44, backgroundColor: '#fffaf0', borderRadius: 22, justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '600', color: '#243c35' },
  tile: { width: '33.33%', aspectRatio: 1, padding: 10 },
  image: { flex: 1, backgroundColor: '#fffaf0', borderRadius: 8 },
});
