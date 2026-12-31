import { useEffect, useMemo, useRef, useState } from 'react';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image, StyleSheet, Text, View } from 'react-native';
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

function Clip({ uri, full, entry, itemId, onError }: {
  uri: string; full: boolean; entry?: Set<string>; itemId: string; onError?: () => void;
}) {
  const player = useVideoPlayer(uri, initial => { initial.muted = !full; });
  const [finished, setFinished] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    function ready() {
      if (player.status === 'error') {
        setFinished(true);
        onError?.();
      }
      if (player.status !== 'readyToPlay' || started.current) return;
      if (!full && !(player.duration > 0 && player.duration <= previewSeconds)) {
        if (entry) setFinished(true);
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
    ready();
    return () => {
      status.remove();
      end.remove();
    };
  }, [player, full, entry, itemId, onError]);
  if (finished) return entry ? null : <Missing />;
  return <VideoView player={player} style={entry ? StyleSheet.absoluteFill : styles.fill}
    nativeControls={full} contentFit={full ? 'contain' : 'cover'} />;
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
  const preview = useAsset(original === null && (active || item.media_type !== 'video') ? item.preview_url : null);
  const uri = original || preview;
  const asset = original ? item.original_url : item.preview_url;
  function onError() {
    if (asset) setFailed(previous => previous.includes(asset) ? previous : [...previous, asset]);
  }
  const available = uri && asset && !failed.includes(asset);
  if (item.created_by === 'local' && item.id === 'fixture-photo') {
    return <Image source={require('../../../assets/icon.png')} style={styles.fill} resizeMode="contain" />;
  }
  if (item.media_type === 'video') {
    if (!active) return <View style={styles.fill} />;
    return available ? <Clip key={uri} uri={uri} itemId={item.id}
      full={!!original} onError={onError} /> : <Missing />;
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
  fill: { width: '100%', height: '100%' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e9dfcc' },
  label: { color: '#514b40', textAlign: 'center' },
});
