import { Text as NativeText, TextInput as NativeTextInput, type TextProps, type TextInputProps } from 'react-native';

export const typography = {
  regular: { fontFamily: 'LibreBaskerville_400Regular' },
  bold: { fontFamily: 'LibreBaskerville_700Bold' },
  italic: { fontFamily: 'LibreBaskerville_400Regular_Italic' },
};

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[typography.regular, style]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <NativeTextInput {...props} style={[typography.regular, style]} />;
}
