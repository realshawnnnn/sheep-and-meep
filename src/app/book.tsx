import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function BookScreen() {
  const { title } = useLocalSearchParams<{ title: string }>();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fffaf0', padding: 24 }}>
      <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/')}>
        <Text style={{ fontSize: 18, paddingVertical: 12 }}>Close</Text>
      </Pressable>
      <Text style={{ fontFamily: 'Georgia', fontSize: 30, textAlign: 'center', marginTop: 40 }}>
        {title}
      </Text>
    </SafeAreaView>
  );
}
