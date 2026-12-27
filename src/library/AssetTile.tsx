import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dateLabel, durationLabel } from '@/library/format';
import type { LibraryAsset } from '@/library/types';

type AssetTileProps = {
  asset: LibraryAsset;
  onOpen: (id: string) => void;
  size: number;
};

export const AssetTile = memo(function AssetTile({ asset, onOpen, size }: AssetTileProps) {
  const isVideo = asset.mediaKind === 'video';
  return (
    <Pressable
      accessibilityLabel={`${isVideo ? 'Video' : 'Photo'} ${dateLabel(asset.capturedAt)}`.trim()}
      onPress={() => onOpen(asset.id)}
      style={{ width: size, height: size, padding: 1 }}>
      <Image source={asset.uri} style={styles.thumbnail} contentFit="cover" cachePolicy="memory" recyclingKey={asset.id} />
      {isVideo && (
        <View style={styles.duration}>
          <SymbolView name="play.fill" tintColor="#fff" size={9} />
          <Text style={styles.durationText}>{durationLabel(asset.duration)}</Text>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  thumbnail: { width: '100%', height: '100%' },
  duration: { position: 'absolute', right: 6, bottom: 5, flexDirection: 'row', gap: 3, alignItems: 'center' },
  durationText: { color: '#fff', fontSize: 11, fontWeight: '600' },
});
