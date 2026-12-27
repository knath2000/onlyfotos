import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  Animated,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
  ViewToken,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { LibraryAsset, LibraryState } from '@/library/types';
import { useLibrary } from '@/library/LibraryProvider';

function durationLabel(value: number | null) {
  if (value == null) return '';
  const minutes = Math.floor(value / 60);
  return `${minutes}:${Math.floor(value % 60).toString().padStart(2, '0')}`;
}

function dateLabel(value: number | null) {
  if (value == null) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(value);
}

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

export function LibraryScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const dark = useColorScheme() === 'dark';
  const { assets, refresh, refreshing, requestAccess, state } = useLibrary();
  const [visibleDate, setVisibleDate] = useState(() => assets[0]?.capturedAt ?? null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const suppressAssetPressUntil = useRef(0);
  const columns = width > 700 ? 6 : width > 430 ? 5 : 4;
  const tileSize = Math.floor((width - 4) / columns);
  const headerHeight = insets.top + 168;
  const backgroundColor = dark ? '#000' : '#fff';
  const textColor = dark ? '#fff' : '#101114';
  const status = refreshing
    ? 'Refreshing…'
    : state.status === 'failed'
      ? 'Hidden album unavailable · Refresh to retry'
      : null;
  const videos = useMemo(() => assets.filter((asset) => asset.mediaKind === 'video'), [assets]);

  const playVideos = (shuffle: boolean) => {
    const first = videos[0];
    if (!first) return;
    router.push({
      pathname: '/viewer/[id]',
      params: { id: first.id, playlist: shuffle ? 'shuffle' : 'all' },
    });
  };

  const showLibraryMenu = () => {
    const options = ['Refresh Library', 'Play All', 'Shuffle All', 'Cancel'];
    suppressAssetPressUntil.current = Number.POSITIVE_INFINITY;
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options,
        cancelButtonIndex: 3,
        disabledButtonIndices: videos.length ? [] : [1, 2],
        userInterfaceStyle: 'dark',
      },
      (index) => {
        suppressAssetPressUntil.current = Date.now() + 400;
        if (index === 0) void refresh();
        if (index === 1) playVideos(false);
        if (index === 2) playVideos(true);
      },
    );
  };

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<LibraryAsset>[] }) => {
      const first = viewableItems
        .filter((token) => token.isViewable && token.item)
        .sort((left, right) => (left.index ?? 0) - (right.index ?? 0))[0]?.item;
      if (first) setVisibleDate(first.capturedAt);
    },
  ).current;

  if (!assets.length) {
    if (state.status === 'loading') return <View style={[styles.empty, { backgroundColor }]} />;
    const content = emptyContent(state);
    const action = { requestAccess, refresh, openSettings: () => Linking.openSettings() }[content.action];
    return (
      <SafeAreaView style={[styles.empty, { backgroundColor }]}>
        <View style={styles.emptyIcon}>
          <SymbolView name="eye.slash.fill" tintColor="#2878ff" size={48} />
        </View>
        <Text style={[styles.emptyTitle, { color: textColor }]}>{content.title}</Text>
        <Text style={styles.emptyBody}>{content.body}</Text>
        <Pressable disabled={refreshing} style={styles.primaryButton} onPress={() => void action()}>
          <Text style={styles.primaryButtonText}>{content.button}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const renderItem = ({ item }: { item: LibraryAsset }) => (
    <Pressable
      accessibilityLabel={`${item.mediaKind === 'video' ? 'Video' : 'Photo'} ${dateLabel(item.capturedAt)}`.trim()}
      onPress={() => {
        if (Date.now() < suppressAssetPressUntil.current) return;
        router.push({ pathname: '/viewer/[id]', params: { id: item.id } });
      }}
      style={{ width: tileSize, height: tileSize, padding: 1 }}>
      <Image source={item.uri} style={styles.thumbnail} contentFit="cover" cachePolicy="memory" recyclingKey={item.id} />
      {item.mediaKind === 'video' && (
        <View style={styles.duration}>
          <SymbolView name="play.fill" tintColor="#fff" size={9} />
          <Text style={styles.durationText}>{durationLabel(item.duration)}</Text>
        </View>
      )}
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <FlashList
        data={assets}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        contentContainerStyle={{ paddingTop: headerHeight }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        scrollEventThrottle={16}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 55 }}
      />
      <View pointerEvents="box-none" style={[styles.libraryHeader, { height: headerHeight }]}>
        <LinearGradient
          pointerEvents="none"
          colors={[
            'rgba(0,0,0,0.68)',
            'rgba(0,0,0,0.48)',
            'rgba(0,0,0,0.20)',
            'rgba(0,0,0,0)',
          ]}
          locations={[0, 0.4, 0.76, 1]}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.headerShade,
            {
              opacity: scrollY.interpolate({
                inputRange: [0, 72],
                outputRange: [1, 0],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
        <View style={[styles.headerContent, { paddingTop: insets.top + 38 }]}>
          <View>
            <Text style={styles.title}>Library</Text>
            <Text style={styles.date}>
              {status ?? dateLabel(visibleDate)}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel="Library actions"
              disabled={refreshing}
              onPress={showLibraryMenu}
              style={({ pressed }) => [styles.menuButton, pressed && styles.headerButtonPressed]}>
              <SymbolView name="line.3.horizontal" tintColor="#fff" size={24} />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  libraryHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, overflow: 'hidden' },
  headerShade: { backgroundColor: '#000' },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  title: { color: '#fff', fontSize: 48, lineHeight: 52, fontWeight: '700', letterSpacing: -1.8 },
  date: { color: '#fff', fontSize: 20, lineHeight: 25, fontWeight: '700', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 1 },
  menuButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(94, 94, 98, 0.52)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  headerButtonPressed: { opacity: 0.68, transform: [{ scale: 0.97 }] },
  thumbnail: { width: '100%', height: '100%' },
  duration: { position: 'absolute', right: 6, bottom: 5, flexDirection: 'row', gap: 3, alignItems: 'center' },
  durationText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  emptyIcon: { width: 88, height: 88, borderRadius: 24, backgroundColor: '#e8f1ff', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  emptyTitle: { fontSize: 25, fontWeight: '700', textAlign: 'center', marginBottom: 10 },
  emptyBody: { color: '#747982', fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 330, marginBottom: 28 },
  primaryButton: { backgroundColor: '#2878ff', paddingHorizontal: 22, paddingVertical: 14, borderRadius: 14 },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
