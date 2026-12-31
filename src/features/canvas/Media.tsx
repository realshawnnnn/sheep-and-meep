import { useEffect, useState } from 'react';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { Item } from './pages';

function Missing() {
  return <View style={styles.missing}><Text style={styles.label}>Media unavailable</Text></View>;
}

function Clip({ uri, full }: { uri: string; full: boolean }) {
  const player = useVideoPlayer(uri, initial => { initial.muted = !full; });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    function ready() {
      if (player.status === 'error') setFailed(true);
      if (player.status !== 'readyToPlay') return;
      // The preview tier contains trimmed clips. Keep an untrimmed asset on its first frame.
      if (full || (player.duration > 0 && player.duration <= 5)) player.play();
    }
    const listener = player.addListener('statusChange', ready);
    ready();
    return () => listener.remove();
  }, [player, full]);
  return failed ? <Missing /> : <VideoView player={player} style={styles.fill}
    nativeControls={full} contentFit={full ? 'contain' : 'cover'} />;
}

export function Media({ item, full = false, active = true }: { item: Item; full?: boolean; active?: boolean }) {
  const uri = full ? item.original_url ?? item.preview_url : item.preview_url;
  const [failedUri, setFailedUri] = useState<string>();
  if (!uri || failedUri === uri) return <Missing />;
  if (item.media_type === 'video') {
    return active ? <Clip key={uri} uri={uri} full={full} /> : <View style={styles.fill} />;
  }
  return <Image source={{ uri }} onError={() => setFailedUri(uri)} style={styles.fill}
    resizeMode={full ? 'contain' : 'cover'} />;
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e9dfcc' },
  label: { color: '#514b40', textAlign: 'center' },
});
