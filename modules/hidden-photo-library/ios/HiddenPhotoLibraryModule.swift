@preconcurrency import ExpoModulesCore
import Photos

private let libraryChangeEvent = "onLibraryChange"

public final class HiddenPhotoLibraryModule: Module {
  private let album = HiddenAlbum()

  public func definition() -> ModuleDefinition {
    Name("HiddenPhotoLibrary")

    Events(libraryChangeEvent)

    OnStartObserving { [weak self] in
      self?.album.startObserving { [weak self] in
        self?.sendEvent(libraryChangeEvent)
      }
    }

    OnStopObserving {
      self.album.stopObserving()
    }

    Function("getAuthorizationStatus") {
      PHPhotoLibrary.authorizationStatus(for: .readWrite).javaScriptValue
    }

    AsyncFunction("requestAuthorization") { (promise: Promise) in
      PHPhotoLibrary.requestAuthorization(for: .readWrite) { status in
        promise.resolve(status.javaScriptValue)
      }
    }

    AsyncFunction("getHiddenAssets") { () -> [[String: Any?]] in
      try Self.requireFullAccess()
      return self.album.assets().map(\.javaScriptValue)
    }

    AsyncFunction("getHiddenAssetCount") { () -> Int in
      try Self.requireFullAccess()
      return self.album.count()
    }

    AsyncFunction("getFilename") { (identifier: String) -> String? in
      try Self.requireFullAccess()
      return HiddenAlbum.filename(forIdentifier: identifier)
    }
  }

  private static func requireFullAccess() throws {
    guard PHPhotoLibrary.authorizationStatus(for: .readWrite) == .authorized else {
      throw Exception(
        name: "ERR_PHOTO_PERMISSION",
        description: "Full Photos access is required to read the Hidden album"
      )
    }
  }
}

private extension PHAuthorizationStatus {
  /// Matches `PhotoAuthorizationStatus` in `src/library/types.ts`.
  var javaScriptValue: String {
    switch self {
    case .authorized: "authorized"
    case .limited: "limited"
    case .denied: "denied"
    case .restricted: "restricted"
    case .notDetermined: "notDetermined"
    @unknown default: "restricted"
    }
  }
}
