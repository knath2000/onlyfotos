import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import type { LibraryAsset, LibraryState } from '@/library/types';
import HiddenPhotoLibrary from '@/native/HiddenPhotoLibrary';

type LibraryContextValue = {
  state: LibraryState;
  assets: LibraryAsset[];
  /** True only while a refresh the user asked for is running. */
  refreshing: boolean;
  requestAccess: () => Promise<void>;
  refresh: () => Promise<void>;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);
const NO_ASSETS: LibraryAsset[] = [];

function assetsIn(state: LibraryState) {
  return 'assets' in state ? state.assets : NO_ASSETS;
}

function initialState(): LibraryState {
  const authorization = HiddenPhotoLibrary.getAuthorizationStatus();
  return authorization === 'authorized' ? { status: 'loading' } : { status: 'needsAccess', authorization };
}

export function LibraryProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState(initialState);
  const [refreshing, setRefreshing] = useState(false);
  const loadedCount = useRef<number | null>(null);
  const loading = useRef<Promise<void> | null>(null);
  const stale = useRef(false);

  // Overlapping requests share one read, which repeats if the album changed meanwhile.
  const load = useCallback(() => {
    stale.current = true;
    loading.current ??= (async () => {
      while (stale.current) {
        stale.current = false;
        try {
          const assets = await HiddenPhotoLibrary.getHiddenAssets();
          loadedCount.current = assets.length;
          setState({ status: 'ready', assets });
        } catch (error) {
          loadedCount.current = null;
          const message = error instanceof Error ? error.message : 'Unable to read the Hidden album.';
          setState((current) => ({ status: 'failed', message, assets: assetsIn(current) }));
        }
      }
      loading.current = null;
    })();
    return loading.current;
  }, []);

  // Photos does not announce every change, such as Face ID being turned on for
  // Hidden, so compare counts whenever the app becomes active.
  const sync = useCallback(async () => {
    const authorization = HiddenPhotoLibrary.getAuthorizationStatus();
    if (authorization !== 'authorized') {
      loadedCount.current = null;
      setState({ status: 'needsAccess', authorization });
      return;
    }
    const count = await HiddenPhotoLibrary.getHiddenAssetCount().catch(() => null);
    if (count === null || count !== loadedCount.current) await load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const requestAccess = useCallback(async () => {
    await HiddenPhotoLibrary.requestAuthorization();
    await sync();
  }, [sync]);

  useEffect(() => {
    void sync();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void sync();
    });
    return () => subscription.remove();
  }, [sync]);

  // Observing before access is granted would make iOS prompt on launch.
  const hasAccess = state.status !== 'needsAccess';
  useEffect(() => {
    if (!hasAccess) return;
    const subscription = HiddenPhotoLibrary.addListener('onLibraryChange', () => void load());
    return () => subscription.remove();
  }, [hasAccess, load]);

  const value = useMemo(
    () => ({ state, assets: assetsIn(state), refreshing, requestAccess, refresh }),
    [state, refreshing, requestAccess, refresh],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const context = useContext(LibraryContext);
  if (!context) throw new Error('useLibrary must be used inside LibraryProvider');
  return context;
}
