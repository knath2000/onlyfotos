import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { LibraryAsset } from '@/library/types';
import HiddenPhotoLibrary from '@/native/HiddenPhotoLibrary';

function useFilename(id: string) {
  const [loaded, setLoaded] = useState<{ id: string; filename: string | null } | null>(null);

  useEffect(() => {
    let current = true;
    HiddenPhotoLibrary.getFilename(id)
      .catch(() => null)
      .then((filename) => {
        if (current) setLoaded({ id, filename });
      });
    return () => {
      current = false;
    };
  }, [id]);

  return loaded?.id === id ? loaded.filename : null;
}

export function Caption({ asset, position }: { asset: LibraryAsset; position?: string }) {
  const filename = useFilename(asset.id);
  return (
    <View pointerEvents="none" style={styles.caption}>
      <Text style={styles.filename} numberOfLines={1}>{filename ?? ' '}</Text>
      {asset.capturedAt != null && (
        <Text style={styles.date}>{new Date(asset.capturedAt).toLocaleString()}</Text>
      )}
      {position && <Text style={styles.playlistPosition}>{position}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  caption: { position: 'absolute', bottom: 34, left: 20, right: 20, alignItems: 'center' },
  filename: { color: '#fff', fontSize: 14, fontWeight: '600' },
  date: { color: '#c4c5c9', fontSize: 12, marginTop: 3 },
  playlistPosition: { color: '#8f9198', fontSize: 11, marginTop: 5 },
});
