import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Item } from '../canvas/pages';
import { uploadLabel } from './assets';
import { canRedownload, redownload } from './device';

function Action({ text, disabled, onPress }: { text: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.button}>
    <Text style={[styles.text, disabled && styles.disabled]}>{text}</Text>
  </Pressable>;
}

export function MediaActions({ item, retry, saving }: { item: Item; retry: () => void; saving: boolean }) {
  const [downloading, setDownloading] = useState(false);
  const busy = saving || downloading;
  const available = canRedownload(item);

  async function restore() {
    if (busy || !available) return;
    setDownloading(true);
    try {
      await redownload(item);
      Alert.alert('Downloaded to app cache');
    } catch {
      Alert.alert('Download unavailable');
    } finally {
      setDownloading(false);
    }
  }

  return <View style={styles.actions}>
    <View style={styles.row}>
      <Text style={styles.text}>{saving ? 'Pending' : uploadLabel(item)}</Text>
      {item.upload_status === 'failed' && <Action text="Retry" disabled={busy} onPress={retry} />}
      <Action text="Download" disabled={!available || busy} onPress={restore} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  actions: { paddingHorizontal: 8, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  button: { minHeight: 44, justifyContent: 'center' },
  text: { color: '#fffaf0', fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.5 },
});
