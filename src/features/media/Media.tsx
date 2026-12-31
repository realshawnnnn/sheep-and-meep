import { useEffect, useMemo, useRef, useState } from 'react';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '../../components/typography';
import type { Item } from '../canvas/pages';
import { motionKey, previewSeconds } from './assets';
import { viewAsset } from './r2';

// The reader owns this set so remounting a card within the page cannot replay it.
export function useLivePhotoEntry(pageId?: string) {
  const entry = useMemo(() => ({ pageId, played: new Set<string>() }), [pageId]);
  return entry.played;
}

function useAsset(asset: string | null) {
  const [resolved, setResolved] = useState<{ asset: string; uri: string | null }>();
  useEffect(() => {
    if (!asset) return;
    let active = true;
    void viewAsset(asset).then(uri => {
      if (active) setResolved({ asset, uri });
    });
    return () => { active = false; };
  }, [asset]);
  if (!asset) return null;
  return resolved?.asset === asset ? resolved.uri : undefined;
}

function Missing() {
  return <View style={styles.missing}><Text style={styles.label}>Media unavailable</Text></View>;
}

function Clip({ uri, full, entry, itemId, onError, loopSeconds = previewSeconds }: {
  uri: string; full: boolean; entry?: Set<string>; itemId: string; onError?: () => void; loopSeconds?: number;
}) {
  const preview = !full && !entry;
  const player = useVideoPlayer(uri, initial => {
    initial.muted = !full;
    initial.loop = preview;
    initial.timeUpdateEventInterval = preview ? 0.1 : 0;
  });
  const [finished, setFinished] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    function ready() {
      if (player.status === 'error') {
        setFinished(true);
        onError?.();
      }
      if (player.status !== 'readyToPlay' || started.current) return;
      if (entry && !full && !(player.duration > 0 && player.duration <= previewSeconds)) {
        setFinished(true);
        return;
      }
      if (entry?.has(itemId)) {
        setFinished(true);
        return;
      }
      started.current = true;
      entry?.add(itemId);
      player.play();
    }
    const status = player.addListener('statusChange', ready);
    const end = player.addListener('playToEnd', () => { if (entry) setFinished(true); });
    const progress = preview ? player.addListener('timeUpdate', ({ currentTime }) => {
      if (currentTime >= loopSeconds) player.currentTime = 0;
    }) : undefined;
    ready();
    return () => {
      status.remove();
      end.remove();
      progress?.remove();
    };
  }, [player, full, entry, itemId, onError, preview, loopSeconds]);
  if (finished) return entry ? null : <Missing />;
  return <VideoView player={player} style={entry ? StyleSheet.absoluteFill : styles.fill}
    nativeControls={full} contentFit={full ? 'contain' : 'cover'} />;
}

export function CoverVideo({ uri, active }: { uri: string; active: boolean }) {
  return <View pointerEvents="none" style={styles.coverVideo}>
    {active && <Clip key={uri} uri={uri} itemId={uri} full={false} loopSeconds={10} />}
  </View>;
}

function Motion({ item, entry, full }: { item: Item; entry: Set<string>; full: boolean }) {
  const uri = useAsset(motionKey(item));
  return uri ? <Clip key={uri} uri={uri} entry={entry} itemId={item.id} full={full} /> : null;
}

export function Media({ item, full = false, active = true, entry }: {
  item: Item; full?: boolean; active?: boolean; entry?: Set<string>;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const viewerEntry = useLivePhotoEntry(item.id);
  const original = useAsset(full && item.original_url && !failed.includes(item.original_url) ? item.original_url : null);
  const video = item.media_type === 'video';
  const previewAsset = item.preview_url ?? (video && !full ? item.original_url : null);
  const preview = useAsset(original === null && (active || !video) ? previewAsset : null);
  const uri = original || preview;
  const asset = original ? item.original_url : previewAsset;
  function onError() {
    if (asset) setFailed(previous => previous.includes(asset) ? previous : [...previous, asset]);
  }
  const available = uri && asset && !failed.includes(asset);
  if (video) {
    if (!active) return <View style={styles.fill} />;
    return available ? <Clip key={uri} uri={uri} itemId={item.id}
      full={full} onError={onError} /> : <Missing />;
  }
  const playback = full ? viewerEntry : entry;
  return <View style={styles.fill}>
    {available ? <Image source={{ uri }} onError={onError}
      style={styles.fill} resizeMode={full ? 'contain' : 'cover'} /> : <Missing />}
    {item.media_type === 'live_photo' && active && playback &&
      <Motion item={item} entry={playback} full={full} />}
  </View>;
}

const styles = StyleSheet.create({
  coverVideo: { width: '100%', aspectRatio: 1, overflow: 'hidden', borderRadius: 6, backgroundColor: '#00000020' },
  fill: { width: '100%', height: '100%' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e9dfcc' },
  label: { color: '#514b40', textAlign: 'center' },
});
