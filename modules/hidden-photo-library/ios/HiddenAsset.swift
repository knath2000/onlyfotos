import Photos

/// One Hidden album item, as sent to JavaScript.
struct HiddenAsset {
  enum MediaKind: String {
    case image
    case video
  }

  let id: String
  let mediaKind: MediaKind
  let capturedAt: Date?
  let modifiedAt: Date?
  let width: Int
  let height: Int
  let duration: TimeInterval?

  init(_ asset: PHAsset) {
    id = asset.localIdentifier
    mediaKind = asset.mediaType == .video ? .video : .image
    capturedAt = asset.creationDate ?? asset.modificationDate
    modifiedAt = asset.modificationDate ?? asset.creationDate
    width = asset.pixelWidth
    height = asset.pixelHeight
    duration = asset.mediaType == .video ? asset.duration : nil
  }

  /// Matches `LibraryAsset` in `src/library/types.ts`. Expo's `Record` would
  /// build this by reflection, which is slow across a whole library.
  var javaScriptValue: [String: Any?] {
    [
      "id": id,
      "uri": "ph://\(id)",
      "mediaKind": mediaKind.rawValue,
      "capturedAt": capturedAt.map(Self.milliseconds),
      "modifiedAt": modifiedAt.map(Self.milliseconds),
      "width": width,
      "height": height,
      "duration": duration,
    ]
  }

  private static func milliseconds(_ date: Date) -> Double {
    date.timeIntervalSince1970 * 1000
  }
}
