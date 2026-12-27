import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { LibraryProvider, useLibrary } from '@/library/LibraryProvider';
import type { LibraryAsset, PhotoAuthorizationStatus } from '@/library/types';

const mockLibrary = {
  addListener: jest.fn((_event: string, listener: () => void) => {
    mockLibrary.notify = listener;
    return { remove: jest.fn() };
  }),
  notify: () => {},
  getAuthorizationStatus: jest.fn<() => PhotoAuthorizationStatus>(),
  requestAuthorization: jest.fn<() => Promise<PhotoAuthorizationStatus>>(),
  getHiddenAssets: jest.fn<() => Promise<LibraryAsset[]>>(),
  getHiddenAssetCount: jest.fn<() => Promise<number>>(),
};

jest.mock('@/native/HiddenPhotoLibrary', () => ({
  __esModule: true,
  get default() {
    return mockLibrary;
  },
}));

const assets = (...ids: string[]) => ids.map((id) => ({ id }) as LibraryAsset);
let becomeActive: () => void;

function album(...ids: string[]) {
  mockLibrary.getHiddenAssets.mockResolvedValue(assets(...ids));
  mockLibrary.getHiddenAssetCount.mockResolvedValue(ids.length);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLibrary.getAuthorizationStatus.mockReturnValue('authorized');
  album('a', 'b');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    becomeActive = () => listener('active');
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

async function renderLibrary() {
  const view = renderHook(() => useLibrary(), { wrapper: LibraryProvider });
  await waitFor(() => expect(view.result.current.state.status).not.toBe('loading'));
  return view.result;
}

describe('LibraryProvider', () => {
  it('loads the album once and skips the reload when nothing changed', async () => {
    const library = await renderLibrary();
    expect(library.current.assets).toHaveLength(2);
    await act(async () => becomeActive());
    expect(mockLibrary.getHiddenAssets).toHaveBeenCalledTimes(1);
  });

  it('empties the album when it disappears while the app is in the background', async () => {
    const library = await renderLibrary();
    album();
    await act(async () => becomeActive());
    expect(library.current.assets).toHaveLength(0);
  });

  it('reloads when Photos reports a change', async () => {
    const library = await renderLibrary();
    album('a', 'c');
    await act(async () => mockLibrary.notify());
    expect(library.current.assets.map((asset) => asset.id)).toEqual(['a', 'c']);
  });

  it('keeps the last items when a refresh fails', async () => {
    const library = await renderLibrary();
    mockLibrary.getHiddenAssets.mockRejectedValue(new Error('Photos is busy'));
    await act(() => library.current.refresh());
    expect(library.current.state).toMatchObject({ status: 'failed', message: 'Photos is busy' });
    expect(library.current.assets).toHaveLength(2);
    expect(library.current.refreshing).toBe(false);
  });

  it('does not observe or read Photos before access is granted', async () => {
    mockLibrary.getAuthorizationStatus.mockReturnValue('notDetermined');
    const library = await renderLibrary();
    expect(mockLibrary.addListener).not.toHaveBeenCalled();
    expect(mockLibrary.getHiddenAssets).not.toHaveBeenCalled();

    mockLibrary.requestAuthorization.mockImplementation(async () => {
      mockLibrary.getAuthorizationStatus.mockReturnValue('authorized');
      return 'authorized';
    });
    await act(() => library.current.requestAccess());
    expect(library.current.assets).toHaveLength(2);
    expect(mockLibrary.addListener).toHaveBeenCalled();
  });
});
