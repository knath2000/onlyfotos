import Photos
import os

/// Read-only access to the Hidden smart album.
///
/// Expo calls into this from its own queue and Photos reports changes on
/// another, so shared state is kept behind a lock.
final class HiddenAlbum: NSObject, PHPhotoLibraryChangeObserver {
  private struct State {
    var lastFetch: PHFetchResult<PHAsset>?
    var onChange: (@Sendable () -> Void)?
  }

  private let state = OSAllocatedUnfairLock(uncheckedState: State())

  func startObserving(onChange: @escaping @Sendable () -> Void) {
    state.withLock { $0.onChange = onChange }
    PHPhotoLibrary.shared().register(self)
  }

  func stopObserving() {
    PHPhotoLibrary.shared().unregisterChangeObserver(self)
    state.withLock { $0.onChange = nil }
  }

  func assets() -> [HiddenAsset] {
    let result = Self.fetch()
    state.withLockUnchecked { $0.lastFetch = result }
    guard let result else {
      return []
    }

    var assets: [HiddenAsset] = []
    assets.reserveCapacity(result.count)
    result.enumerateObjects { asset, _, _ in
      assets.append(HiddenAsset(asset))
    }
    return assets
  }

  /// Cheap compared with `assets()`: Photos counts without loading each asset.
  func count() -> Int {
    Self.fetch()?.count ?? 0
  }

  func photoLibraryDidChange(_ change: PHChange) {
    let onChange = state.withLockUnchecked { state -> (@Sendable () -> Void)? in
      guard let current = state.lastFetch, let details = change.changeDetails(for: current) else {
        return nil
      }
      state.lastFetch = details.fetchResultAfterChanges
      return state.onChange
    }
    onChange?()
  }

  /// The original filename, or nil when the asset no longer exists.
  static func filename(forIdentifier identifier: String) -> String? {
    let options = PHFetchOptions()
    options.includeHiddenAssets = true
    guard let asset = PHAsset.fetchAssets(withLocalIdentifiers: [identifier], options: options).firstObject else {
      return nil
    }
    let resources = PHAssetResource.assetResources(for: asset)
    let original = resources.first { $0.type == .photo || $0.type == .video } ?? resources.first
    return original?.originalFilename
  }

  private static func fetch() -> PHFetchResult<PHAsset>? {
    let albums = PHAssetCollection.fetchAssetCollections(
      with: .smartAlbum,
      subtype: .smartAlbumAllHidden,
      options: nil
    )
    guard let album = albums.firstObject else {
      return nil
    }

    let options = PHFetchOptions()
    options.includeHiddenAssets = true
    options.includeAllBurstAssets = true
    options.includeAssetSourceTypes = .typeUserLibrary
    options.predicate = NSPredicate(
      format: "mediaType == %d OR mediaType == %d",
      PHAssetMediaType.image.rawValue,
      PHAssetMediaType.video.rawValue
    )
    options.sortDescriptors = [
      NSSortDescriptor(key: "creationDate", ascending: false),
      NSSortDescriptor(key: "modificationDate", ascending: false),
    ]
    return PHAsset.fetchAssets(in: album, options: options)
  }
}
