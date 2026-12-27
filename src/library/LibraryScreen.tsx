import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActionSheetIOS, Animated, StyleSheet, useWindowDimensions, View, ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AssetTile } from '@/library/AssetTile';
import { EmptyLibrary } from '@/library/EmptyLibrary';
import { dateLabel } from '@/library/format';
import { LibraryHeader } from '@/library/LibraryHeader';
import { useLibrary } from '@/library/LibraryProvider';
import type { LibraryAsset } from '@/library/types';

export function LibraryScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { assets, refresh, refreshing, state } = useLibrary();
  const [visibleDate, setVisibleDate] = useState(() => assets[0]?.capturedAt ?? null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const suppressAssetPressUntil = useRef(0);
  const columns = width > 700 ? 6 : width > 430 ? 5 : 4;
  const tileSize = Math.floor((width - 4) / columns);
  const headerHeight = insets.top + 168;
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

  const openAsset = useCallback((id: string) => {
    if (Date.now() < suppressAssetPressUntil.current) return;
    router.push({ pathname: '/viewer/[id]', params: { id } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: LibraryAsset }) => <AssetTile asset={item} onOpen={openAsset} size={tileSize} />,
    [openAsset, tileSize],
  );

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<LibraryAsset>[] }) => {
      const first = viewableItems
        .filter((token) => token.isViewable && token.item)
        .sort((left, right) => (left.index ?? 0) - (right.index ?? 0))[0]?.item;
      if (first) setVisibleDate(first.capturedAt);
    },
  ).current;

  if (!assets.length) return <EmptyLibrary />;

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
      <LibraryHeader
        height={headerHeight}
        menuDisabled={refreshing}
        onMenu={showLibraryMenu}
        scrollY={scrollY}
        subtitle={status ?? dateLabel(visibleDate)}
        topInset={insets.top}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
});
