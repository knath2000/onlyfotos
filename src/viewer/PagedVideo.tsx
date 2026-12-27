import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ZoomableMedia } from '@/viewer/ZoomableMedia';

export function PagedVideo({
  active,
  height,
  muted,
  onEdgeSwipe,
  onEnd,
  onMutedChange,
  uri,
  width,
}: {
  active: boolean;
  height: number;
  muted: boolean;
  onEdgeSwipe: (direction: 'next' | 'previous') => void;
  onEnd?: () => void;
  onMutedChange: (muted: boolean) => void;
  uri: string;
  width: number;
}) {
  const [mediaSize, setMediaSize] = useState({ width: 0, height: 0 });
  const player = useVideoPlayer(uri, (value) => {
    value.muted = muted;
    // While muted, mix with other audio instead of taking over the audio session.
    // This matches the Photos app: a video started muted never interrupts (or is
    // interrupted by) audio playing elsewhere, e.g. a PiP video from another app.
    value.audioMixingMode = muted ? 'mixWithOthers' : 'doNotMix';
    if (active) value.play();
  });

  useEffect(() => {
    player.muted = muted;
    player.audioMixingMode = muted ? 'mixWithOthers' : 'doNotMix';
    if (active) player.play();
    else player.pause();
  }, [active, muted, player]);

  useEffect(() => {
    const subscription = player.addListener('mutedChange', ({ muted: value }) => {
      onMutedChange(value);
    });
    return () => subscription.remove();
  }, [onMutedChange, player]);

  useEffect(() => {
    const subscription = player.addListener('sourceLoad', ({ availableVideoTracks }) => {
      const size = availableVideoTracks[0]?.size;
      if (size) setMediaSize(size);
    });
    return () => subscription.remove();
  }, [player]);

  useEffect(() => {
    if (!onEnd) return;
    const subscription = player.addListener('playToEnd', onEnd);
    return () => subscription.remove();
  }, [onEnd, player]);

  return (
    <ZoomableMedia
      active={active}
      height={height}
      mediaHeight={mediaSize.height}
      mediaWidth={mediaSize.width}
      nativeControls
      onEdgeSwipe={onEdgeSwipe}
      width={width}>
      <VideoView player={player} style={styles.media} nativeControls contentFit="contain" />
    </ZoomableMedia>
  );
}

const styles = StyleSheet.create({
  media: { width: '100%', height: '100%' },
});
