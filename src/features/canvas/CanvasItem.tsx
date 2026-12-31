import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { TextLayer } from './pageText';
import type { Sticker } from '../stickers/session';
import { GestureDetector, useCompetingGestures, usePanGesture, usePinchGesture, useRotationGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import { cardSize, frame, overlaps, type Size } from './geometry';
import { Media } from '../media/Media';
import type { Item, Pose } from './pages';

type Props = {
  size: Size; edit: boolean; locked: boolean; front: boolean;
  onSelect: () => void; onMove: (pose: Pose) => void;
} & ({
  item: Item; items: Item[]; active: boolean; entry: Set<string>; onTap: () => void;
} | { sticker: Sticker } | { textLayer: TextLayer });

export function CanvasItem(props: Props) {
  const { size, edit, locked, front, onSelect, onMove } = props;
  const sticker = 'sticker' in props;
  const textLayer = 'textLayer' in props;
  const item = textLayer ? props.textLayer : sticker ? props.sticker : props.item;
  const [draft, setDraft] = useState<Pose | null>(null);
  const transform = useRef({ rotation: 0, scale: 1, active: 0, canceled: false });
  const [measured, setMeasured] = useState<Size>({ width: 0, height: 0 });
  const side = Math.min(size.width, size.height);
  const textSize = textLayer && measured.width && measured.height ? measured : undefined;
  const start = frame(item, size, sticker, textSize);
  const position = draft ?? start;
  const card = textLayer ? measured : cardSize(size, position.scale, sticker);
  // Give both fingers room to start a pinch without enlarging the text outline.
  const touchSize = textLayer && edit ? Math.min(140, side) / position.scale : 0;
  const width = Math.max(card.width, touchSize);
  const height = Math.max(card.height, touchSize);

  function drag(dx: number, dy: number) {
    return frame({ ...start, x_pct: start.x_pct + dx * 100 / size.width,
      y_pct: start.y_pct + dy * 100 / size.height }, size, sticker, textSize);
  }
  function beginTransform() {
    if (transform.current.active === 0) {
      transform.current = { rotation: 0, scale: 1, active: 0, canceled: false };
    }
    transform.current.active += 1;
    if (sticker || textLayer) onSelect();
  }
  function updateTransform(key: 'rotation' | 'scale', value: number, canceled?: boolean) {
    const gesture = transform.current;
    gesture[key] = value;
    const candidate = frame({
      ...start, rotation: start.rotation + gesture.rotation * 180 / Math.PI,
      scale: start.scale * gesture.scale,
    }, size, sticker, textSize);
    if (canceled === undefined) {
      setDraft(candidate);
      return;
    }
    gesture.canceled ||= canceled;
    gesture.active -= 1;
    if (gesture.active === 0) finish(candidate, gesture.canceled);
  }
  function finish(candidate: Pose, canceled: boolean) {
    setDraft(null);
    if (canceled) return;
    // Also allow an already over-limit pair to move apart incrementally.
    const blocked = !sticker && !textLayer && props.items.some(other => {
      if (other.id === item.id) return false;
      const next = overlaps(candidate, other, size);
      return next > 0.45 && next >= overlaps(start, other, size);
    });
    if (!blocked) onMove(candidate);
  }
  const pan = usePanGesture({
    enabled: edit && !locked, maxPointers: 1, minDistance: 5, runOnJS: true,
    onActivate: sticker || textLayer ? onSelect : undefined,
    onUpdate: e => setDraft(drag(e.translationX, e.translationY)),
    onDeactivate: e => finish(drag(e.translationX, e.translationY), e.canceled),
  });
  const rotate = useRotationGesture({
    enabled: edit && !locked, runOnJS: true,
    onActivate: beginTransform,
    onUpdate: e => updateTransform('rotation', e.rotation),
    onDeactivate: e => updateTransform('rotation', e.rotation, e.canceled),
  });
  const pinch = usePinchGesture({
    enabled: edit && !locked, runOnJS: true,
    onActivate: () => {
      beginTransform();
      if (!sticker && !textLayer) onSelect();
    },
    onUpdate: e => updateTransform('scale', e.scale),
    onDeactivate: e => updateTransform('scale', e.scale, e.canceled),
  });
  const tap = useTapGesture({ enabled: edit && !locked, runOnJS: true, onActivate: onSelect });
  const simultaneous = useSimultaneousGestures(rotate, pinch);
  const gestures = useCompetingGestures(tap, pan, ...(textLayer ? [simultaneous] : [rotate, pinch]));
  const content = textLayer ? <View pointerEvents="none" style={[styles.textBox, { width: side * 0.72 }]}>
    <Text style={[styles.text, { fontSize: side * 0.065, color: props.textLayer.color,
      fontFamily: props.textLayer.fontFamily }]}
      onLayout={({ nativeEvent: { layout } }) => setMeasured(previous =>
        previous.width === layout.width && previous.height === layout.height ? previous :
          { width: layout.width, height: layout.height })}>{props.textLayer.text}</Text>
    {front && <View pointerEvents="none" style={[styles.selected, styles.textOutline, measured]} />}
  </View> : sticker ? <Image source={{ uri: props.sticker.uri }} resizeMode="contain"
    style={[styles.fill, front && styles.selected]} /> :
    <View pointerEvents="none" style={[styles.photo, front && styles.selected]}>
      <Media item={props.item} active={props.active} entry={props.entry} />
    </View>;
  return <View style={[styles.item, {
    width: width || side * 0.72, height: height || undefined,
    left: position.x_pct * size.width / 100 - width / 2,
    top: position.y_pct * size.height / 100 - height / 2,
    transform: [{ rotate: `${position.rotation}deg` }, { scale: textLayer ? position.scale : 1 }],
    zIndex: sticker || textLayer ? 0 : props.item.z_index,
  }]}>
    {edit ? <GestureDetector gesture={gestures}>
      <View collapsable={false} style={textLayer ? styles.textTarget : styles.fill}>
        {content}
      </View>
    </GestureDetector> : sticker || textLayer ? <View style={textLayer ? styles.textTarget : styles.fill} onStartShouldSetResponder={() => true}>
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
  textTarget: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  textBox: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  textOutline: { position: 'absolute' },
  text: { color: '#243c35', textAlign: 'center', padding: 8 },
  photo: { flex: 1, padding: 4, paddingBottom: 10, backgroundColor: '#fffdf7',
    borderColor: '#c7bcab', borderWidth: 1 },
  selected: { borderColor: '#375b50', borderWidth: 2 },
});
