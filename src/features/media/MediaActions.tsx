import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Item } from '../canvas/pages';
import { canRemoveFromIPhone, uploadLabel } from './assets';
import { canRedownload, redownload, removeFromIPhone } from './device';

function Action({ text, disabled, onPress }: { text: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.button}>
    <Text style={[styles.text, disabled && styles.disabled]}>{text}</Text>
  </Pressable>;
}

export function MediaActions({ item, retry, saving }: { item: Item; retry: () => void; saving: boolean }) {
  const [downloading, setDownloading] = useState(false);
  const busy = saving || downloading;
  const verified = canRemoveFromIPhone(item);
  const available = canRedownload(item);

  async function restore() {
    if (busy || !available) return;
    setDownloading(true);
    try {
      await redownload(item);
      Alert.alert('Downloaded to app cache', 'Saving to Photos requires the iPhone library integration.');
    } catch {
      Alert.alert('Download unavailable', 'Check your connection and whether the original is available.');
    } finally {
      setDownloading(false);
    }
  }

  return <View style={styles.actions}>
    <View style={styles.row}>
      <Text style={styles.text}>{saving ? 'Pending' : uploadLabel(item)}</Text>
      {item.upload_status === 'failed' && <Action text="Retry" disabled={busy} onPress={retry} />}
    </View>
    <View style={styles.row}>
      <Action text="Redownload to iPhone" disabled={!available || busy} onPress={restore} />
      <Action text="Remove from iPhone" disabled={!verified || busy} onPress={() => {
        if (!canRemoveFromIPhone(item)) return;
        removeFromIPhone(item);
        Alert.alert('Removal unavailable', 'Removing photos and videos requires iPhone library support.');
      }} />
    </View>
    <Text style={styles.hint}>{verified ? 'Removal requires iPhone library support.' : 'Removal requires a verified upload.'}
      {!available && ' Original unavailable for download.'}</Text>
  </View>;
}

const styles = StyleSheet.create({
  actions: { paddingHorizontal: 8, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  button: { minHeight: 44, justifyContent: 'center' },
  text: { color: '#fffaf0', fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.5 },
  hint: { color: '#d0cabe', fontSize: 13 },
});
