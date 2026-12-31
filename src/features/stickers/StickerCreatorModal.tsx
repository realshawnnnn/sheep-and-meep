import { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text, typography } from '../../components/typography';
import { requireOptionalNativeModule } from 'expo';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync, UIImagePickerPreferredAssetRepresentationMode } from 'expo-image-picker';
import { BlendMode, Canvas, Image, ImageFormat, Path, Skia, StrokeCap, type SkImage } from '@shopify/react-native-skia';

type StickerVision = { extractSubject(uri: string): Promise<string | null> };

export async function extractSubject(uri: string): Promise<string> {
  const vision = requireOptionalNativeModule<StickerVision>('StickerVision');
  if (typeof vision?.extractSubject !== 'function') throw new Error('Vision unavailable');
  const cutout = await vision.extractSubject(uri);
  if (!cutout?.startsWith('file:///') || cutout === uri) throw new Error('Missing cutout');
  return cutout;
}

async function decode(uri: string) {
  const source = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri));
  if (!source) throw new Error('Unsupported image');
  return source;
}

async function openImage(uri: string) {
  const source = await decode(uri);
  const ratio = Math.min(1, 1024 / Math.max(source.width(), source.height()));
  const width = Math.max(1, Math.round(source.width() * ratio));
  const height = Math.max(1, Math.round(source.height() * ratio));
  function surface() {
    const value = Skia.Surface.Make(width, height);
    if (!value) throw new Error('Image allocation failed');
    return value;
  }
  const original = surface();
  let mask = surface();
  const result = surface();
  original.getCanvas().drawImageRect(source, Skia.XYWHRect(0, 0, source.width(), source.height()),
    Skia.XYWHRect(0, 0, width, height), Skia.Paint());
  const image = original.makeImageSnapshot();
  mask.getCanvas().clear(Skia.Color('white'));
  const alpha = Skia.Paint();
  alpha.setBlendMode(BlendMode.DstIn);
  function preview(currentMask = mask) {
    const canvas = result.getCanvas();
    canvas.clear(Skia.Color('transparent'));
    canvas.drawImage(image, 0, 0);
    canvas.drawImage(currentMask.makeImageSnapshot(), 0, 0, alpha);
    return result.makeImageSnapshot();
  }

  async function removeBackground() {
    const cutoutUri = await extractSubject(uri);
    const cutout = await decode(cutoutUri).finally(() => {
      // Skia has loaded the encoded bytes. The editor only needs the resulting alpha.
      try {
        const file = new File(cutoutUri);
        if (file.parentDirectory.uri === Paths.cache.uri && file.name.startsWith('StickerVision-')) {
          file.delete();
        }
      } catch {
        // iOS can reclaim the temporary PNG from the cache.
      }
    });
    if (cutout.width() !== source.width() || cutout.height() !== source.height()) {
      throw new Error('Misaligned cutout');
    }
    // Apply only the cutout alpha. Keep the original pixels and existing brush edits.
    const next = surface();
    const canvas = next.getCanvas();
    canvas.drawImage(mask.makeImageSnapshot(), 0, 0);
    canvas.drawImageRect(cutout, Skia.XYWHRect(0, 0, cutout.width(), cutout.height()),
      Skia.XYWHRect(0, 0, width, height), alpha);
    const updated = preview(next);
    mask = next;
    return updated;
  }
  return { width, height, get mask() { return mask; }, preview, removeBackground };
}

type Editor = Awaited<ReturnType<typeof openImage>>;

function BrushEditor({ editor, save, busy, setBusy }: {
  editor: Editor; save: (uri: string) => void; busy: boolean; setBusy: (busy: boolean) => void;
}) {
  const [image, setImage] = useState<SkImage>(() => editor.preview());
  const [restore, setRestore] = useState(false);
  const [diameter, setDiameter] = useState(24);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const last = useRef<{ x: number; y: number } | null>(null);
  const scale = Math.min(area.width / editor.width, area.height / editor.height);
  const width = editor.width * scale;
  const height = editor.height * scale;
  const checker = useMemo(() => {
    const path = Skia.PathBuilder.Make();
    for (let y = 0; y < height; y += 12) {
      for (let x = (y / 12 % 2) * 12; x < width; x += 24) {
        path.addRect(Skia.XYWHRect(x, y, 12, 12));
      }
    }
    return path.build();
  }, [width, height]);

  async function removeBackground() {
    if (busy) return;
    setBusy(true);
    try {
      setImage(await editor.removeBackground());
    } catch {
      Alert.alert('Could not remove background', 'Your image and edits are intact. Use Erase and Restore to refine the sticker manually.');
    } finally {
      setBusy(false);
    }
  }

  function paint(locationX: number, locationY: number) {
    if (busy) return;
    const point = { x: locationX / scale, y: locationY / scale };
    const brush = Skia.Paint();
    brush.setAntiAlias(true);
    brush.setColor(Skia.Color('white'));
    brush.setBlendMode(restore ? BlendMode.SrcOver : BlendMode.Clear);
    brush.setStrokeWidth(diameter / scale);
    brush.setStrokeCap(StrokeCap.Round);
    const canvas = editor.mask.getCanvas();
    if (last.current) canvas.drawLine(last.current.x, last.current.y, point.x, point.y, brush);
    else canvas.drawCircle(point.x, point.y, diameter / scale / 2, brush);
    last.current = point;
    setImage(editor.preview());
  }

  return <>
    <View style={styles.area} onLayout={({ nativeEvent }) => setArea(nativeEvent.layout)}>
      {scale > 0 && <View style={{ width, height, backgroundColor: 'white' }}
        onStartShouldSetResponder={() => !busy}
        onResponderGrant={({ nativeEvent: e }) => paint(e.locationX, e.locationY)}
        onResponderMove={({ nativeEvent: e }) => paint(e.locationX, e.locationY)}
        onResponderRelease={() => { last.current = null; }}
        onResponderTerminate={() => { last.current = null; }}>
        <Canvas pointerEvents="none" style={{ width, height }}>
          <Path path={checker} color="#d6d6d6" />
          <Image image={image} x={0} y={0} width={width} height={height} fit="fill" />
        </Canvas>
      </View>}
    </View>
    <Control label={busy ? 'Removing background…' : 'Remove Background'} disabled={busy} onPress={removeBackground} />
    <View style={styles.row}>
      <Control label="Erase" disabled={busy} selected={!restore} onPress={() => setRestore(false)} />
      <Control label="Restore" disabled={busy} selected={restore} onPress={() => setRestore(true)} />
    </View>
    <View style={styles.row}>
      <Text>Brush size</Text>
      {[10, 24, 48].map(value => <Control key={value} label={String(value)}
        disabled={busy} selected={diameter === value} onPress={() => setDiameter(value)} />)}
    </View>
    <Control label="Save sticker" disabled={busy} selected onPress={() => {
      const png = editor.preview().encodeToBase64(ImageFormat.PNG);
      if (png) save('data:image/png;base64,' + png);
      else Alert.alert('Could not save this sticker');
    }} />
  </>;
}

function Control({ label, onPress, selected, disabled }: {
  label: string; onPress: () => void; selected?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }}
    disabled={disabled} onPress={onPress} style={[styles.control, selected && styles.selected, disabled && styles.disabled]}>
    <Text style={styles.label}>{label}</Text>
  </Pressable>;
}

export function StickerCreatorModal({ save, cancel }: { save: (uri: string) => void; cancel: () => void }) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: boolean) {
    setBusy(true);
    try {
      const result = file
        ? await getDocumentAsync({ type: ['image/png', 'image/webp'], copyToCacheDirectory: true })
        : await launchImageLibraryAsync({
          mediaTypes: ['images'], quality: 1,
          preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
        });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (file && (!('name' in asset) || !/\.(png|webp)$/i.test(asset.name))) throw new Error('Unsupported file');
      setEditor(await openImage(asset.uri));
    } catch {
      Alert.alert('Could not open this image', 'Choose a PNG, WebP or photo.');
    } finally {
      setBusy(false);
    }
  }

  return <View style={styles.container}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to stickers"
        accessibilityState={{ disabled: busy }} disabled={busy} onPress={cancel} style={styles.backButton}>
        <Text style={styles.backArrow}>‹</Text>
      </Pressable>
    </View>
    {editor ? <BrushEditor editor={editor} save={save} busy={busy} setBusy={setBusy} /> : <View style={styles.area}>
      <Control label="Import PNG or WebP" disabled={busy} onPress={() => pick(true)} />
      <Control label="Choose photo" disabled={busy} onPress={() => pick(false)} />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { height: 52, marginLeft: -16, justifyContent: 'center' },
  backButton: { width: 44, height: 44,
    alignItems: 'center', justifyContent: 'center' },
  backArrow: { color: '#243c35', fontSize: 38, lineHeight: 42 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  control: { backgroundColor: '#fffaf0', paddingHorizontal: 14, borderRadius: 22, minHeight: 44,
    alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: '#b7d4c5' },
  disabled: { opacity: 0.55 },
  label: { ...typography.bold, color: '#243c35', fontSize: 16 },
});
