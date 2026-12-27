import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { useLibrary } from '@/library/LibraryProvider';
import type { LibraryAsset } from '@/library/types';
import { Caption } from '@/viewer/Caption';
import { MediaPage } from '@/viewer/MediaPage';
import { movePlaylist, openPlaylist, Playlist, PlaylistMode, reconcilePlaylist } from '@/viewer/playlist';

export function ViewerScreen() {
  const { id, playlist: mode } = useLocalSearchParams<{ id: string; playlist?: PlaylistMode }>();
  const { assets: libraryAssets, state } = useLibrary();
  const { width, height } = useWindowDimensions();
  const [playlist, setPlaylist] = useState<Playlist | null>(() => openPlaylist(libraryAssets, { id, mode }));
  const [muted, setMuted] = useState(true);
  const list = useRef<FlatList<LibraryAsset>>(null);
  const items = playlist?.items;
  const currentIndex = playlist?.index ?? 0;
  const currentIndexRef = useRef(currentIndex);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  // Before paint, so a finished load never flashes the unavailable message.
  useLayoutEffect(() => {
    setPlaylist((current) => (
      current ? reconcilePlaylist(current, libraryAssets) : openPlaylist(libraryAssets, { id, mode })
    ));
  }, [id, libraryAssets, mode]);

  // Rotation and deletions move the current page. The list positions itself on mount.
  const positioned = useRef({ items, width });
  useEffect(() => {
    const previous = positioned.current;
    positioned.current = { items, width };
    if (!previous.items || (previous.items === items && previous.width === width)) return;
    list.current?.scrollToOffset({ animated: false, offset: currentIndexRef.current * width });
  }, [items, width]);

  const currentAsset = items?.[currentIndex] ?? null;
  const itemLayout = useMemo(
    () => (_: ArrayLike<LibraryAsset> | null | undefined, index: number) => ({
      index,
      length: width,
      offset: width * index,
    }),
    [width],
  );

  const changePage = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    setPlaylist((current) => current && movePlaylist(current, index));
  };

  const goToPage = (index: number) => {
    if (!playlist || index < 0 || index >= playlist.items.length) return;
    setPlaylist(movePlaylist(playlist, index));
    list.current?.scrollToIndex({ animated: true, index });
  };

  const moveToAdjacentItem = (direction: 'next' | 'previous') => {
    goToPage(currentIndex + (direction === 'next' ? 1 : -1));
  };

  const advancePlaylist = () => {
    if (mode) goToPage(currentIndex + 1);
  };

  return (
    <View style={styles.container}>
      {items ? (
        <FlatList
          ref={list}
          data={items}
          decelerationRate="fast"
          getItemLayout={itemLayout}
          horizontal
          initialNumToRender={1}
          initialScrollIndex={currentIndex}
          keyExtractor={(item) => item.id}
          onMomentumScrollEnd={changePage}
          pagingEnabled
          renderItem={({ item, index }) => (
            <MediaPage
              active={index === currentIndex}
              asset={item}
              height={height}
              loadVideo={Math.abs(index - currentIndex) <= 1}
              muted={muted}
              onEdgeSwipe={moveToAdjacentItem}
              onMutedChange={setMuted}
              onVideoEnd={index === currentIndex ? advancePlaylist : undefined}
              width={width}
            />
          )}
          showsHorizontalScrollIndicator={false}
          windowSize={3}
        />
      ) : (
        <View style={styles.unavailable}>
          {state.status === 'loading' ? (
            <ActivityIndicator color="#fff" size="large" />
          ) : (
            <>
              <Text style={styles.unavailableTitle}>No longer available</Text>
              <Text style={styles.unavailableBody}>This item is not in your Hidden album.</Text>
            </>
          )}
        </View>
      )}
      <Pressable onPress={() => router.back()} style={styles.close} hitSlop={12}>
        <SymbolView name="xmark" tintColor="#fff" size={19} />
      </Pressable>
      {currentAsset && items && (
        <Caption
          asset={currentAsset}
          position={mode && `${mode === 'shuffle' ? 'Shuffle' : 'Play All'} · ${currentIndex + 1} of ${items.length}`}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  close: { position: 'absolute', zIndex: 2, top: 56, left: 18, width: 36, height: 36, borderRadius: 18, backgroundColor: '#28282cbb', alignItems: 'center', justifyContent: 'center' },
  unavailable: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  unavailableTitle: { color: '#fff', fontSize: 20, fontWeight: '700' },
  unavailableBody: { color: '#c4c5c9', fontSize: 14, marginTop: 7 },
});
