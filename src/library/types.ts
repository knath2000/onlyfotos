export type MediaKind = 'image' | 'video';

export type PhotoAuthorizationStatus =
  | 'authorized'
  | 'limited'
  | 'denied'
  | 'restricted'
  | 'notDetermined';

/** Matches `HiddenAsset.javaScriptValue` in the native module. */
export type LibraryAsset = {
  id: string;
  uri: string;
  mediaKind: MediaKind;
  capturedAt: number | null;
  modifiedAt: number | null;
  width: number;
  height: number;
  duration: number | null;
};

export type LibraryState =
  | { status: 'loading' }
  | { status: 'needsAccess'; authorization: Exclude<PhotoAuthorizationStatus, 'authorized'> }
  | { status: 'ready'; assets: LibraryAsset[] }
  /** Keeps the last successful read, so a failed refresh does not empty the grid. */
  | { status: 'failed'; message: string; assets: LibraryAsset[] };
