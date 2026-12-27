import type { LibraryAsset } from '@/library/types';

export type PlaylistMode = 'all' | 'shuffle';

/** The ordered items one viewer is paging through, fixed when the viewer opens. */
export type Playlist = {
  items: LibraryAsset[];
  index: number;
};

type PlaylistRequest = { id: string; mode?: PlaylistMode };

function shuffled<Item>(values: Item[], random: () => number) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/** Returns null when the requested item is not in the library. */
export function openPlaylist(
  assets: LibraryAsset[],
  { id, mode }: PlaylistRequest,
  random: () => number = Math.random,
): Playlist | null {
  const videos = mode ? assets.filter((asset) => asset.mediaKind === 'video') : assets;
  if (mode === 'shuffle') {
    return videos.length ? { items: shuffled(videos, random), index: 0 } : null;
  }
  const index = videos.findIndex((asset) => asset.id === id);
  return index < 0 ? null : { items: videos, index };
}

/**
 * Applies a library refresh without disturbing the order or the current item.
 * Deleted items drop out; new items wait until the viewer is opened again.
 * Returns the same playlist when nothing in it changed, so a refresh never
 * interrupts scrolling, and null when nothing is left to show.
 */
export function reconcilePlaylist(playlist: Playlist, assets: LibraryAsset[]): Playlist | null {
  const latest = new Map(assets.map((asset) => [asset.id, asset]));
  const items: LibraryAsset[] = [];
  let index = 0;
  let changed = false;
  playlist.items.forEach((item, position) => {
    const current = latest.get(item.id);
    if (current?.modifiedAt !== item.modifiedAt) changed = true;
    if (!current) return;
    if (position < playlist.index) index += 1;
    items.push(current);
  });
  if (!changed) return playlist;
  if (!items.length) return null;
  return { items, index: Math.min(index, items.length - 1) };
}

export function movePlaylist(playlist: Playlist, index: number): Playlist {
  const next = Math.max(0, Math.min(index, playlist.items.length - 1));
  return next === playlist.index ? playlist : { ...playlist, index: next };
}
