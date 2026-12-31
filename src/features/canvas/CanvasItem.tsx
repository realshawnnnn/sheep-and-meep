import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useRotationGesture } from 'react-native-gesture-handler';
import { cardSize, frame, overlaps, type Size } from './geometry';
import { Media } from '../media/Media';
import type { Item, Pose } from './pages';

type Props = {
  item: Item; items: Item[]; size: Size; edit: boolean; locked: boolean; active: boolean; front: boolean;
  entry: Set<string>;
  onTap: () => void; onMove: (pose: Pose) => void;
};

export function CanvasItem({ item, items, size, edit, locked, active, front, entry, onTap, onMove }: Props) {
  const [draft, setDraft] = useState<Pose | null>(null);
  const start = frame(item, size);
  const position = draft ?? start;
  const card = cardSize(size);

  function drag(dx: number, dy: number) {
    return frame({ ...start, x_pct: start.x_pct + dx * 100 / size.width,
      y_pct: start.y_pct + dy * 100 / size.height }, size);
  }
  function turn(radians: number) {
    return frame({ ...start, rotation: start.rotation + radians * 180 / Math.PI }, size);
  }
  function finish(candidate: Pose, canceled: boolean) {
    setDraft(null);
    if (canceled) return;
    // Also allow an already over-limit pair to move apart incrementally.
    const blocked = items.some(other => {
      if (other.id === item.id) return false;
      const next = overlaps(candidate, other, size);
      return next > 0.45 && next >= overlaps(start, other, size);
    });
    if (!blocked) onMove(candidate);
  }
  const pan = usePanGesture({
    enabled: edit && !locked, maxPointers: 1, minDistance: 5, runOnJS: true,
    onUpdate: e => setDraft(drag(e.translationX, e.translationY)),
    onDeactivate: e => finish(drag(e.translationX, e.translationY), e.canceled),
  });
  const rotate = useRotationGesture({
    enabled: edit && !locked, runOnJS: true,
    onUpdate: e => setDraft(turn(e.rotation)),
    onDeactivate: e => finish(turn(e.rotation), e.canceled),
  });
  const gestures = useCompetingGestures(pan, rotate);
  const content = <View pointerEvents="none" style={[styles.photo, front && styles.selected]}>
    <Media item={item} active={active} entry={entry} />
  </View>;
  return <View style={[styles.item, card, {
    left: position.x_pct * size.width / 100 - card.width / 2,
    top: position.y_pct * size.height / 100 - card.height / 2,
    transform: [{ rotate: `${position.rotation}deg` }], zIndex: item.z_index,
  }]}>
    {edit ? <GestureDetector gesture={gestures}>
      <View collapsable={false} style={styles.fill}>{content}</View>
    </GestureDetector> : <Pressable accessibilityRole="button"
      accessibilityLabel={item.caption || item.media_type.replace('_', ' ')}
      disabled={locked && !front} accessibilityHint={front ? 'Open full screen' : 'Bring to front'} onPress={onTap} style={styles.fill}>
      {content}
    </Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  item: { position: 'absolute' }, fill: { flex: 1 },
  photo: { flex: 1, padding: 4, paddingBottom: 10, backgroundColor: '#fffdf7',
    borderColor: '#c7bcab', borderWidth: 1 },
  selected: { borderColor: '#375b50', borderWidth: 2 },
});
