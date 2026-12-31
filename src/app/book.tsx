import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { BookReader } from '../features/canvas/BookReader';
import { coverFor } from '../features/bookshelf/books';

export default function BookScreen() {
  const { id, title, local, cover, photo, coverVideo } = useLocalSearchParams<{
    id: string; title: string; local: string; cover?: string; photo?: string; coverVideo?: string;
  }>();
  if (!id) return <Redirect href="/" />;
  return <>
    <Stack.Screen options={{ gestureEnabled: false }} />
    <BookReader key={id} bookId={id} title={title} local={local === '1'}
      pageColor={coverFor(cover).page} coverColor={coverFor(cover).color} coverPhoto={photo} coverVideo={coverVideo}
      close={() => router.dismissTo('/')} />
  </>;
}
