import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { BookReader } from '../features/canvas/BookReader';

export default function BookScreen() {
  const { id, title, local } = useLocalSearchParams<{ id: string; title: string; local: string }>();
  if (!id) return <Redirect href="/" />;
  return <>
    <Stack.Screen options={{ gestureEnabled: false }} />
    <BookReader key={id} bookId={id} title={title} local={local === '1'} close={() => router.dismissTo('/')} />
  </>;
}
