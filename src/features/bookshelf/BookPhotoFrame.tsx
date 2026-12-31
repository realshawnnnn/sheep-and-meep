import { useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '../../components/typography';
import { Canvas, Group, Image as SkiaImage, Skia, useImage } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import type { CoverFrame, PhotoPosition } from './newBookFlow';

function framePath(frame: CoverFrame, width: number, height: number) {
  const path = Skia.PathBuilder.Make();
  const x = width / 2;
  const y = height / 2;
  if (frame === 'circle') path.addOval(Skia.XYWHRect(0, 0, width, height));
  else if (frame === 'square') path.addRect(Skia.XYWHRect(0, 0, width, height));
  else if (frame === 'diamond') {
    path.moveTo(x, 0).lineTo(width, y).lineTo(x, height).lineTo(0, y).close();
  } else if (frame === 'heart') {
    path.moveTo(x, height * 0.94)
      .cubicTo(width * 0.40, height * 0.78, 0, height * 0.53, 0, height * 0.30)
      .cubicTo(0, height * 0.02, width * 0.38, height * 0.02, x, height * 0.25)
      .cubicTo(width * 0.62, height * 0.02, width, height * 0.02, width, height * 0.30)
      .cubicTo(width, height * 0.53, width * 0.60, height * 0.78, x, height * 0.94).close();
  } else if (frame === 'spade') {
    path.moveTo(x, height * 0.04)
      .cubicTo(width * 0.38, height * 0.25, width * 0.08, height * 0.43, width * 0.08, height * 0.62)
      .cubicTo(width * 0.08, height * 0.83, width * 0.39, height * 0.88, x, height * 0.67)
      .cubicTo(width * 0.61, height * 0.88, width * 0.92, height * 0.83, width * 0.92, height * 0.62)
      .cubicTo(width * 0.92, height * 0.43, width * 0.62, height * 0.25, x, height * 0.04).close();
    path.moveTo(width * 0.43, height * 0.94).lineTo(x, height * 0.62).lineTo(width * 0.57, height * 0.94).close();
  } else {
    path.addCircle(width * 0.30, height * 0.36, Math.min(width, height) * 0.22);
    path.addCircle(width * 0.70, height * 0.36, Math.min(width, height) * 0.22);
    path.addCircle(width * 0.50, height * 0.20, Math.min(width, height) * 0.22);
    path.moveTo(width * 0.42, height * 0.90).lineTo(x, height * 0.48).lineTo(width * 0.58, height * 0.90).close();
  }
  return path.build();
}

export function BookPhotoFrame({ uri, frame, position = { x: 0, y: 0 }, zoom = 1, onPositionChange, onZoomChange }: {
  uri: string | null; frame: CoverFrame; position?: PhotoPosition; zoom?: number;
  onPositionChange?: (position: PhotoPosition) => void;
  onZoomChange?: (zoom: number) => void;
}) {
  const image = useImage(uri);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const gestureStart = useRef<{ position: PhotoPosition; zoom: number }>({ position, zoom });
  const path = useMemo(() => size.width > 0 && size.height > 0
    ? framePath(frame, size.width, size.height) : null, [frame, size]);
  const scale = (image && size.width && size.height ? Math.max(size.width / image.width(), size.height / image.height()) : 1) * zoom;
  const imageWidth = image ? image.width() * scale : size.width;
  const imageHeight = image ? image.height() * scale : size.height;
  const pan = usePanGesture({
    enabled: !!image && !!onPositionChange, maxPointers: 1, minDistance: 1, runOnJS: true,
    onActivate: () => { gestureStart.current = { position, zoom }; },
    onUpdate: event => {
      const start = gestureStart.current;
      const baseScale = Math.max(size.width / image!.width(), size.height / image!.height()) * start.zoom;
      const overflowX = Math.max(1, (image!.width() * baseScale - size.width) / 2);
      const overflowY = Math.max(1, (image!.height() * baseScale - size.height) / 2);
      onPositionChange?.({
        x: Math.max(-1, Math.min(1, start.position.x + event.translationX / overflowX)),
        y: Math.max(-1, Math.min(1, start.position.y + event.translationY / overflowY)),
      });
    },
  });
  const pinch = usePinchGesture({
    enabled: !!image && !!onZoomChange, runOnJS: true,
    onActivate: () => { gestureStart.current = { position, zoom }; },
    onUpdate: event => onZoomChange?.(Math.max(1, Math.min(3, gestureStart.current.zoom * event.scale))),
  });
  const gestures = useSimultaneousGestures(pan, pinch);
  return <GestureDetector gesture={gestures}>
    <View style={[styles.photo, uri && frame !== 'square' && styles.transparentPhoto]}
      onLayout={({ nativeEvent }) => setSize(old => old.width === nativeEvent.layout.width && old.height === nativeEvent.layout.height
        ? old : nativeEvent.layout)}>
    {uri && image && path ? <Canvas style={StyleSheet.absoluteFill}>
      <Group clip={path}><SkiaImage image={image}
        x={(size.width - imageWidth) / 2 + position.x * (imageWidth - size.width) / 2}
        y={(size.height - imageHeight) / 2 + position.y * (imageHeight - size.height) / 2}
        width={imageWidth} height={imageHeight} fit="fill" /></Group>
    </Canvas> : uri ? <Image source={{ uri }} resizeMode="cover" style={{ position: 'absolute',
      left: (size.width - imageWidth) / 2 + position.x * (imageWidth - size.width) / 2,
      top: (size.height - imageHeight) / 2 + position.y * (imageHeight - size.height) / 2,
      width: imageWidth, height: imageHeight }} /> :
      <Text style={styles.hint}>Tap to choose a photo or video</Text>}
    </View>
  </GestureDetector>;
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 1, backgroundColor: '#e9dfcc', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  transparentPhoto: { backgroundColor: 'transparent' },
  hint: { color: '#625b51' },
});
