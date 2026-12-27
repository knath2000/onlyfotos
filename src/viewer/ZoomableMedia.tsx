import { PropsWithChildren, useCallback, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

export function ZoomableMedia({
  active,
  children,
  height,
  mediaHeight,
  mediaWidth,
  nativeControls,
  onEdgeSwipe,
  width,
}: PropsWithChildren<{
  active: boolean;
  height: number;
  mediaHeight: number;
  mediaWidth: number;
  nativeControls?: boolean;
  onEdgeSwipe?: (direction: 'next' | 'previous') => void;
  width: number;
}>) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translationX = useSharedValue(0);
  const translationY = useSharedValue(0);
  const savedTranslationX = useSharedValue(0);
  const savedTranslationY = useSharedValue(0);
  const rawTranslationX = useSharedValue(0);

  const reset = useCallback(() => {
    'worklet';
    scale.value = withSpring(1);
    savedScale.value = 1;
    translationX.value = withSpring(0);
    translationY.value = withSpring(0);
    savedTranslationX.value = 0;
    savedTranslationY.value = 0;
    rawTranslationX.value = 0;
  }, [
    rawTranslationX,
    savedScale,
    savedTranslationX,
    savedTranslationY,
    scale,
    translationX,
    translationY,
  ]);

  const clampTranslation = (value: number, dimension: number, currentScale: number) => {
    'worklet';
    const limit = dimension * (currentScale - 1) / 2;
    return Math.max(-limit, Math.min(limit, value));
  };

  const fillScale = () => {
    'worklet';
    if (!mediaWidth || !mediaHeight) return 2;
    const mediaAspect = mediaWidth / mediaHeight;
    const viewportAspect = width / height;
    const containedWidth = mediaAspect > viewportAspect ? width : height * mediaAspect;
    const containedHeight = mediaAspect > viewportAspect ? width / mediaAspect : height;
    return Math.max(
      1,
      Math.min(4, Math.max(width / containedWidth, height / containedHeight)),
    );
  };

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(250)
    .onEnd((event, success) => {
      if (!success) return;
      if (scale.value > 1.01) {
        reset();
      } else {
        const targetScale = fillScale();
        const targetX = clampTranslation(
          (width / 2 - event.x) * (targetScale - 1),
          width,
          targetScale,
        );
        const targetY = clampTranslation(
          (height / 2 - event.y) * (targetScale - 1),
          height,
          targetScale,
        );
        scale.value = withSpring(targetScale);
        savedScale.value = targetScale;
        translationX.value = withSpring(targetX);
        translationY.value = withSpring(targetY);
        savedTranslationX.value = targetX;
        savedTranslationY.value = targetY;
        rawTranslationX.value = targetX;
      }
    });

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.max(1, Math.min(4, savedScale.value * event.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1.01) reset();
    });

  const pan = Gesture.Pan()
    .manualActivation(true)
    .onTouchesMove((_, manager) => {
      if (scale.value > 1.01) manager.activate();
      else manager.fail();
    })
    .onUpdate((event) => {
      rawTranslationX.value = savedTranslationX.value + event.translationX;
      translationX.value = clampTranslation(
        rawTranslationX.value,
        width,
        scale.value,
      );
      translationY.value = clampTranslation(
        savedTranslationY.value + event.translationY,
        height,
        scale.value,
      );
    })
    .onEnd(() => {
      const horizontalLimit = width * (scale.value - 1) / 2;
      if (onEdgeSwipe && rawTranslationX.value > horizontalLimit + 70) {
        runOnJS(onEdgeSwipe)('previous');
      } else if (onEdgeSwipe && rawTranslationX.value < -horizontalLimit - 70) {
        runOnJS(onEdgeSwipe)('next');
      }
      savedTranslationX.value = translationX.value;
      savedTranslationY.value = translationY.value;
      rawTranslationX.value = translationX.value;
    });

  const nativeGesture = Gesture.Native();
  doubleTap.simultaneousWithExternalGesture(nativeGesture);
  pinch.simultaneousWithExternalGesture(nativeGesture);
  pan.simultaneousWithExternalGesture(nativeGesture);
  const gesture = Gesture.Simultaneous(doubleTap, pinch, pan);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translationX.value },
      { translateY: translationY.value },
      { scale: scale.value },
    ],
  }));

  useEffect(() => {
    if (!active) reset();
  }, [active, reset]);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.media, animatedStyle]}>
        {nativeControls ? (
          <GestureDetector gesture={nativeGesture}>{children}</GestureDetector>
        ) : children}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  media: { width: '100%', height: '100%' },
});
