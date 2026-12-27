import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { LibraryProvider } from '@/library/LibraryProvider';

// Hidden photos are cached in memory only. Earlier builds also wrote resized
// copies to disk, so remove anything they left behind.
void Image.clearDiskCache();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LibraryProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="viewer/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
      </LibraryProvider>
    </GestureHandlerRootView>
  );
}
