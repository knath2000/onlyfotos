export type MediaKind = 'image' | 'video';

export type LibraryConnectionState =
  | 'notConfigured'
  | 'connected'
  | 'unavailable'
  | 'permissionRevoked';

export type PhotoAuthorizationStatus =
  | 'authorized'
  | 'limited'
  | 'denied'
  | 'restricted'
  | 'notDetermined';

export type LibraryAsset = {
  id: string;
  uri: string;
  filename: string;
  mediaKind: MediaKind;
  capturedAt: number;
  modifiedAt: number;
  width: number | null;
  height: number | null;
  duration: number | null;
};

export type ScanProgress = {
  phase: 'idle' | 'enumerating' | 'complete' | 'cancelled' | 'failed';
  discovered: number;
  indexed: number;
  message?: string;
};
