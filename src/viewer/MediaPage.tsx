import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { LibraryAsset } from '@/library/types';
import { PagedVideo } from '@/viewer/PagedVideo';
import { ZoomableMedia } from '@/viewer/ZoomableMedia';

export function MediaPage({
  active,
  asset,
  height,
  loadVideo,
  muted,
  onEdgeSwipe,
  onMutedChange,
  onVideoEnd,
  width,
}: {
  active: boolean;
  asset: LibraryAsset;
  height: number;
  loadVideo: boolean;
  muted: boolean;
  onEdgeSwipe: (direction: 'next' | 'previous') => void;
  onMutedChange: (muted: boolean) => void;
  onVideoEnd?: () => void;
  width: number;
}) {
  const uri = asset.uri;
  return (
    <View style={[styles.page, { width, height }]}>
      {asset.mediaKind === 'image' ? (
        <ZoomableImage
          active={active}
          height={height}
          onEdgeSwipe={onEdgeSwipe}
          uri={uri}
          width={width}
        />
      ) : loadVideo ? (
        <PagedVideo
          active={active}
          height={height}
          muted={muted}
          onEdgeSwipe={onEdgeSwipe}
          onEnd={onVideoEnd}
          onMutedChange={onMutedChange}
          uri={uri}
          width={width}
        />
      ) : null}
    </View>
  );
}

function ZoomableImage({
  active,
  height,
  onEdgeSwipe,
  uri,
  width,
}: {
  active: boolean;
  height: number;
  onEdgeSwipe: (direction: 'next' | 'previous') => void;
  uri: string;
  width: number;
}) {
  const [mediaSize, setMediaSize] = useState({ width: 0, height: 0 });

  return (
    <ZoomableMedia
      active={active}
      height={height}
      mediaHeight={mediaSize.height}
      mediaWidth={mediaSize.width}
      onEdgeSwipe={onEdgeSwipe}
      width={width}>
      <Image
        source={uri}
        cachePolicy="memory"
        style={styles.media}
        contentFit="contain"
        onLoad={({ source }) => setMediaSize({ width: source.width, height: source.height })}
        transition={150}
      />
    </ZoomableMedia>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', justifyContent: 'center' },
  media: { width: '100%', height: '100%' },
});
