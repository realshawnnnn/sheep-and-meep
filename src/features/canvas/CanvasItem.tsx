import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { Sticker } from '../stickers/session';
import { GestureDetector, useCompetingGestures, usePanGesture, usePinchGesture, useRotationGesture, useTapGesture } from 'react-native-gesture-handler';
import { cardSize, frame, maxScale, minScale, overlaps, type Size } from './geometry';
import { Media } from '../media/Media';
import type { Item, Pose } from './pages';

type Props = {
  size: Size; edit: boolean; locked: boolean; front: boolean;
  onSelect: () => void; onMove: (pose: Pose) => void;
} & ({
  item: Item; items: Item[]; active: boolean; entry: Set<string>; onTap: () => void;
} | { sticker: Sticker });

export function CanvasItem(props: Props) {
  const { size, edit, locked, front, onSelect, onMove } = props;
  const sticker = 'sticker' in props;
  const item = sticker ? props.sticker : props.item;
  const [draft, setDraft] = useState<Pose | null>(null);
  const start = frame(item, size, sticker);
  const position = draft ?? start;
  const card = cardSize(size, position.scale, sticker);

  function drag(dx: number, dy: number) {
    return frame({ ...start, x_pct: start.x_pct + dx * 100 / size.width,
      y_pct: start.y_pct + dy * 100 / size.height }, size, sticker);
  }
  function turn(radians: number) {
    return frame({ ...start, rotation: start.rotation + radians * 180 / Math.PI }, size, sticker);
  }
  function resize(value: number) {
    return frame({ ...start, scale: Math.max(minScale, Math.min(maxScale, start.scale * value)) }, size, sticker);
  }
  function finish(candidate: Pose, canceled: boolean) {
    setDraft(null);
    if (canceled) return;
    // Also allow an already over-limit pair to move apart incrementally.
    const blocked = !sticker && props.items.some(other => {
      if (other.id === item.id) return false;
      const next = overlaps(candidate, other, size);
      return next > 0.45 && next >= overlaps(start, other, size);
    });
    if (!blocked) onMove(candidate);
  }
  const pan = usePanGesture({
    enabled: edit && !locked, maxPointers: 1, minDistance: 5, runOnJS: true,
    onActivate: sticker ? onSelect : undefined,
    onUpdate: e => setDraft(drag(e.translationX, e.translationY)),
    onDeactivate: e => finish(drag(e.translationX, e.translationY), e.canceled),
  });
  const rotate = useRotationGesture({
    enabled: edit && !locked, runOnJS: true,
    onActivate: sticker ? onSelect : undefined,
    onUpdate: e => setDraft(turn(e.rotation)),
    onDeactivate: e => finish(turn(e.rotation), e.canceled),
  });
  const pinch = usePinchGesture({
    enabled: edit && !locked, runOnJS: true,
    onActivate: onSelect,
    onUpdate: e => setDraft(resize(e.scale)),
    onDeactivate: e => finish(resize(e.scale), e.canceled),
  });
  const tap = useTapGesture({ enabled: edit && !locked, runOnJS: true, onActivate: onSelect });
  const gestures = useCompetingGestures(tap, pan, rotate, pinch);
  const content = sticker ? <Image source={{ uri: props.sticker.uri }} resizeMode="contain"
    style={[styles.fill, front && styles.selected]} /> :
    <View pointerEvents="none" style={[styles.photo, front && styles.selected]}>
      <Media item={props.item} active={props.active} entry={props.entry} />
    </View>;
  return <View style={[styles.item, card, {
    left: position.x_pct * size.width / 100 - card.width / 2,
    top: position.y_pct * size.height / 100 - card.height / 2,
    transform: [{ rotate: `${position.rotation}deg` }], zIndex: sticker ? 0 : props.item.z_index,
  }]}>
    {edit ? <GestureDetector gesture={gestures}>
      <View collapsable={false} style={styles.fill}>{content}</View>
    </GestureDetector> : sticker ? <View style={styles.fill} onStartShouldSetResponder={() => true}>
      {content}
    </View> : <Pressable accessibilityRole="button"
      accessibilityLabel={props.item.media_type.replace('_', ' ')}
      disabled={locked && !front} onPress={props.onTap} style={styles.fill}>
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
