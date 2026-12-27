import { SymbolView } from 'expo-symbols';
import { Linking, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLibrary } from '@/library/LibraryProvider';
import type { LibraryState } from '@/library/types';

type EmptyContent = {
  title: string;
  body: string;
  button: string;
  action: 'requestAccess' | 'openSettings' | 'refresh';
};

function emptyContent(state: Exclude<LibraryState, { status: 'loading' }>): EmptyContent {
  const title = 'Your Hidden album, beautifully';
  if (state.status === 'failed') {
    return { title: 'Hidden album unavailable', body: state.message, button: 'Try Again', action: 'refresh' };
  }
  if (state.status === 'ready') {
    return {
      title,
      body: 'No hidden items were returned. Make sure Use Face ID for Hidden is turned off in Photos settings.',
      button: 'Refresh Hidden Album',
      action: 'refresh',
    };
  }
  if (state.authorization === 'notDetermined') {
    return {
      title,
      body: 'Allow full Photos access to browse your iCloud Hidden album directly on this iPhone.',
      button: 'Allow Photos Access',
      action: 'requestAccess',
    };
  }
  return {
    title: 'Photos access required',
    body: state.authorization === 'limited'
      ? 'Limited Photos access cannot open the Hidden album. Choose Full Access in Settings.'
      : 'Allow full Photos access in Settings to open the Hidden album.',
    button: 'Open Settings',
    action: 'openSettings',
  };
}

export function EmptyLibrary() {
  const dark = useColorScheme() === 'dark';
  const { refresh, refreshing, requestAccess, state } = useLibrary();
  const backgroundColor = dark ? '#000' : '#fff';
  if (state.status === 'loading') return <View style={[styles.empty, { backgroundColor }]} />;

  const content = emptyContent(state);
  const action = { requestAccess, refresh, openSettings: () => Linking.openSettings() }[content.action];
  return (
    <SafeAreaView style={[styles.empty, { backgroundColor }]}>
      <View style={styles.emptyIcon}>
        <SymbolView name="eye.slash.fill" tintColor="#2878ff" size={48} />
      </View>
      <Text style={[styles.emptyTitle, { color: dark ? '#fff' : '#101114' }]}>{content.title}</Text>
      <Text style={styles.emptyBody}>{content.body}</Text>
      <Pressable disabled={refreshing} style={styles.primaryButton} onPress={() => void action()}>
        <Text style={styles.primaryButtonText}>{content.button}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  emptyIcon: { width: 88, height: 88, borderRadius: 24, backgroundColor: '#e8f1ff', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  emptyTitle: { fontSize: 25, fontWeight: '700', textAlign: 'center', marginBottom: 10 },
  emptyBody: { color: '#747982', fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 330, marginBottom: 28 },
  primaryButton: { backgroundColor: '#2878ff', paddingHorizontal: 22, paddingVertical: 14, borderRadius: 14 },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
