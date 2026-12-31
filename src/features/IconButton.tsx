import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  icon: '+' | '←' | '×' | '✓' | 'trash' | 'pencil';
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  danger?: boolean;
};

export function IconButton({ icon, label, onPress, disabled, selected, danger }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      style={[styles.button, selected && styles.selected, danger && styles.danger, disabled && styles.disabled]}>
      {icon === 'trash' ? (
        <View style={styles.trash}>
          <View style={styles.trashLid} />
          <View style={styles.trashBody} />
        </View>
      ) : icon === 'pencil' ? (
        <View style={styles.pencil}>
          <View style={styles.eraser} />
          <View style={styles.shaft} />
          <View style={styles.tip} />
        </View>
      ) : (
        <Text allowFontScaling={false} style={[styles.symbol, icon === '×' && styles.light, danger && styles.light]}>{icon}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  selected: { backgroundColor: '#fffaf0' },
  danger: { backgroundColor: '#b83a32' },
  disabled: { opacity: 0.45 },
  symbol: { color: '#243c35', fontSize: 32, lineHeight: 38 },
  light: { color: '#fffaf0' },
  pencil: { alignItems: 'center', gap: 1, transform: [{ rotate: '45deg' }] },
  trash: { alignItems: 'center', gap: 2 },
  trashLid: { width: 18, height: 3, backgroundColor: '#243c35', borderRadius: 2 },
  trashBody: { width: 14, height: 16, backgroundColor: '#243c35', borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  eraser: { width: 7, height: 4, backgroundColor: '#243c35', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  shaft: { width: 7, height: 15, backgroundColor: '#243c35' },
  tip: {
    borderTopWidth: 5, borderTopColor: '#243c35',
    borderLeftWidth: 3.5, borderRightWidth: 3.5, borderLeftColor: 'transparent', borderRightColor: 'transparent',
  },
});
