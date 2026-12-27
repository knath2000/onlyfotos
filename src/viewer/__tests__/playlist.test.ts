import { describe, expect, it } from '@jest/globals';

import type { LibraryAsset, MediaKind } from '@/library/types';
import { movePlaylist, openPlaylist, reconcilePlaylist } from '@/viewer/playlist';

function asset(id: string, mediaKind: MediaKind = 'video') {
  return { id, mediaKind, filename: `${id}.mov`, modifiedAt: 1 } as LibraryAsset;
}

const ids = (items: LibraryAsset[] | undefined) => items?.map((item) => item.id);
const library = [asset('a'), asset('photo', 'image'), asset('b'), asset('c'), asset('d')];

describe('openPlaylist', () => {
  it('opens the whole library at the requested item', () => {
    const playlist = openPlaylist(library, { id: 'b' });
    expect(ids(playlist?.items)).toEqual(['a', 'photo', 'b', 'c', 'd']);
    expect(playlist?.index).toBe(2);
  });

  it('plays only videos in library order', () => {
    const playlist = openPlaylist(library, { id: 'a', mode: 'all' });
    expect(ids(playlist?.items)).toEqual(['a', 'b', 'c', 'd']);
    expect(playlist?.index).toBe(0);
  });

  it('shuffles every video without pinning the requested one first', () => {
    const playlist = openPlaylist(library, { id: 'a', mode: 'shuffle' }, () => 0);
    expect(ids(playlist?.items)).toEqual(['b', 'c', 'd', 'a']);
    expect(playlist?.index).toBe(0);
  });

  it('reports a missing item instead of opening another one', () => {
    expect(openPlaylist(library, { id: 'gone' })).toBeNull();
    expect(openPlaylist([], { id: 'a', mode: 'shuffle' })).toBeNull();
  });
});

describe('reconcilePlaylist', () => {
  const shuffledOrder = { items: [asset('c'), asset('a'), asset('d'), asset('b')], index: 2 };

  it('keeps the order and position when the library refreshes', () => {
    const next = reconcilePlaylist(shuffledOrder, [...library]);
    expect(next).toBe(shuffledOrder);
  });

  it('stays on the current item when an earlier one is deleted', () => {
    const next = reconcilePlaylist(shuffledOrder, library.filter((item) => item.id !== 'c'));
    expect(ids(next?.items)).toEqual(['a', 'd', 'b']);
    expect(next?.items[next.index].id).toBe('d');
  });

  it('moves to the following item when the current one is deleted', () => {
    const next = reconcilePlaylist(shuffledOrder, library.filter((item) => item.id !== 'd'));
    expect(next?.items[next.index].id).toBe('b');
  });

  it('falls back to the last item when the current last one is deleted', () => {
    const next = reconcilePlaylist({ ...shuffledOrder, index: 3 }, library.filter((item) => item.id !== 'b'));
    expect(next?.items[next.index].id).toBe('d');
  });

  it('uses refreshed details and ignores new items', () => {
    const renamed = { ...asset('a'), filename: 'renamed.mov', modifiedAt: 2 };
    const next = reconcilePlaylist({ items: [asset('a')], index: 0 }, [asset('new'), renamed]);
    expect(next?.items).toEqual([renamed]);
  });

  it('returns null when everything was deleted', () => {
    expect(reconcilePlaylist(shuffledOrder, [])).toBeNull();
  });
});

describe('movePlaylist', () => {
  const playlist = { items: [asset('a'), asset('b')], index: 1 };

  it('stops at both ends', () => {
    expect(movePlaylist(playlist, 2)).toBe(playlist);
    expect(movePlaylist(playlist, -1).index).toBe(0);
  });
});
