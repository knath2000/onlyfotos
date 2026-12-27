import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

type LibraryHeaderProps = {
  height: number;
  menuDisabled: boolean;
  onMenu: () => void;
  scrollY: Animated.Value;
  subtitle: string;
  topInset: number;
};

export function LibraryHeader({ height, menuDisabled, onMenu, scrollY, subtitle, topInset }: LibraryHeaderProps) {
  return (
    <View pointerEvents="box-none" style={[styles.libraryHeader, { height }]}>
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
      <View style={[styles.headerContent, { paddingTop: topInset + 38 }]}>
        <View>
          <Text style={styles.title}>Library</Text>
          <Text style={styles.date}>{subtitle}</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityLabel="Library actions"
            disabled={menuDisabled}
            onPress={onMenu}
            style={({ pressed }) => [styles.menuButton, pressed && styles.headerButtonPressed]}>
            <SymbolView name="line.3.horizontal" tintColor="#fff" size={24} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
});
