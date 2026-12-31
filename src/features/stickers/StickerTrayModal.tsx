import { useState } from 'react';
import { FlatList, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text, typography } from '../../components/typography';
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
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={close} style={styles.closeButton}>
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Create sticker"
            onPress={() => setCreating(true)} style={styles.addButton}>
            <Text style={styles.plus}>+</Text>
          </Pressable>
        </View>
        <FlatList data={tray} numColumns={3} keyExtractor={(_, index) => String(index)}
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
  closeButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  backArrow: { color: '#243c35', fontSize: 38, lineHeight: 42 },
  addButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  plus: { color: '#243c35', fontSize: 30, lineHeight: 34 },
  label: { ...typography.bold, fontSize: 16, color: '#243c35' },
  tile: { width: '33.33%', aspectRatio: 1, padding: 10 },
  image: { flex: 1, backgroundColor: '#fffaf0', borderRadius: 8 },
});
