import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput, typography } from './typography';
import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { hexToHsl, hslToHex, validHexColor, type Hsl } from './color';
import { plainText } from '../features/stickers/plainText';

type ColorBarProps = {
  label: string;
  value: number;
  max: number;
  colors: string[];
  onChange: (value: number) => void;
};

function ColorBar({ label, value, max, colors, onChange }: ColorBarProps) {
  const [width, setWidth] = useState(0);
  const limit = (next: number) => Math.min(max, Math.max(0, next));
  function choose(x: number) {
    if (width) onChange(limit(x / width * max));
  }
  const pan = usePanGesture({
    activeOffsetX: [-3, 3], failOffsetY: [-8, 8], maxPointers: 1, runOnJS: true,
    onActivate: event => choose(event.x),
    onUpdate: event => choose(event.x),
  });
  const tap = useTapGesture({ runOnJS: true, onActivate: event => choose(event.x) });
  const gestures = useCompetingGestures(pan, tap);
  const display = `${Math.round(value)}${max === 360 ? '°' : '%'}`;
  return <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <GestureDetector gesture={gestures}>
      <View style={styles.track} onLayout={event => setWidth(event.nativeEvent.layout.width)}
        accessible accessibilityRole="adjustable" accessibilityLabel={label}
        accessibilityValue={{ min: 0, max, now: Math.round(value), text: display }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={event => {
          const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
          onChange(limit(value + step * max / 100));
        }}>
        {width > 0 && <View pointerEvents="none" style={styles.strip}>
          <Canvas style={StyleSheet.absoluteFill}>
            <Rect x={0} y={0} width={width} height={16}>
              <LinearGradient start={vec(0, 0)} end={vec(width, 0)} colors={colors} />
            </Rect>
          </Canvas>
        </View>}
        <View pointerEvents="none" style={[styles.thumb, { left: width * value / max - 10 }]} />
      </View>
    </GestureDetector>
    <Text style={styles.number}>{display}</Text>
  </View>;
}

const hueColors = ['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ff0000'];

type Props = {
  label: string;
  value: string;
  onChange: (color: string) => void;
};

export function ColorPicker({ label, value, onChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [hsl, setHsl] = useState(() => hexToHsl(value));
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const { h, s, l } = hsl;

  function select(next: Hsl) {
    setHsl(next);
    setHexDraft(null);
    onChange(hslToHex(next));
  }

  function enterHex(value: string) {
    const input = plainText(value, hexDraft ?? '');
    const hex = input.startsWith('#') ? input : '#' + input;
    setHexDraft(input);
    if (validHexColor(hex)) {
      setHsl(hexToHsl(hex));
      onChange(hex.toLowerCase());
    }
  }

  return <View style={styles.picker}>
    <Pressable style={styles.row} accessibilityRole="button" accessibilityLabel={`${label} ${value}`}
      accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>
      <View style={[styles.swatch, { backgroundColor: value }]} />
      <Text style={styles.title}>{label}</Text>
      <Text style={styles.hex}>{value.toUpperCase()} {expanded ? '▴' : '▾'}</Text>
    </Pressable>
    {expanded && <>
      <ColorBar label="Hue" value={h} max={360} colors={hueColors} onChange={h => select({ ...hsl, h })} />
      <ColorBar label="Saturation" value={s} max={100}
        colors={[hslToHex({ h, s: 0, l }), hslToHex({ h, s: 100, l })]}
        onChange={s => select({ ...hsl, s })} />
      <ColorBar label="Lightness" value={l} max={100}
        colors={['#000000', hslToHex({ h, s, l: 50 }), '#ffffff']}
        onChange={l => select({ ...hsl, l })} />
      <TextInput accessibilityLabel={`${label} hex`} autoCapitalize="characters" autoCorrect={false}
        value={hexDraft ?? value.toUpperCase()} onChangeText={enterHex} onEndEditing={() => setHexDraft(null)}
        returnKeyType="done" style={styles.input} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  picker: { paddingHorizontal: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10 },
  title: { ...typography.bold, flex: 1, color: '#243c35', fontSize: 16 },
  hex: { color: '#375b50', fontSize: 14 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#00000030' },
  label: { width: 84, fontSize: 13, color: '#243c35' },
  number: { width: 48, textAlign: 'right', fontSize: 13, color: '#243c35' },
  track: { flex: 1, height: 44, justifyContent: 'center' },
  strip: { height: 16, borderRadius: 8, overflow: 'hidden', backgroundColor: '#e3ebe7' },
  thumb: { position: 'absolute', width: 20, height: 20, borderRadius: 10, borderWidth: 3,
    borderColor: '#ffffff', shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 } },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: 8,
    borderColor: '#b7c6c0', color: '#243c35', fontSize: 16 },
});
