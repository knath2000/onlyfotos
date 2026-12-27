import { NativeModule, requireNativeModule } from 'expo';

import type { LibraryAsset, PhotoAuthorizationStatus } from '@/library/types';

type HiddenPhotoLibraryEvents = {
  onLibraryChange(): void;
};

declare class HiddenPhotoLibraryModule extends NativeModule<HiddenPhotoLibraryEvents> {
  getAuthorizationStatus(): PhotoAuthorizationStatus;
  requestAuthorization(): Promise<PhotoAuthorizationStatus>;
  getHiddenAssets(): Promise<LibraryAsset[]>;
  getHiddenAssetCount(): Promise<number>;
  getFilename(id: string): Promise<string | null>;
}

export default requireNativeModule<HiddenPhotoLibraryModule>('HiddenPhotoLibrary');
