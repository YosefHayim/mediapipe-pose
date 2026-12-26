import ExpoModulesCore
import ImageIO
import MediaPipeTasksVision
import UIKit

internal struct PoseImageOptions: Record, PoseDetectorSettings {
  @Field var maxPoses: Int = 1
  @Field var modelVariant: String = "full"
  @Field var modelPath: String? = nil
  @Field var poseDelegate: String = "gpu"
  @Field var maxImageDimension: Int = 2048
  @Field var minPoseDetectionConfidence: Double = 0.5
  @Field var minPosePresenceConfidence: Double = 0.5
  @Field var minTrackingConfidence: Double = 0.5

  func validate() throws {
    guard (1...6).contains(maxPoses) else { throw PoseMediaError.invalidOptions }
    guard (256...2048).contains(maxImageDimension) else { throw PoseMediaError.invalidOptions }
    guard ["gpu", "cpu"].contains(poseDelegate) else { throw PoseMediaError.invalidOptions }
    let confidences = [
      minPoseDetectionConfidence, minPosePresenceConfidence, minTrackingConfidence,
    ]
    guard confidences.allSatisfy({ $0.isFinite && (0...1).contains($0) }) else {
      throw PoseMediaError.invalidOptions
    }
  }
}

internal enum PoseImageAnalysis {
  static func analyze(_ location: String, options: PoseImageOptions) throws -> [String: Any] {
    try autoreleasepool {
      try options.validate()
      let pixels = try decodeUpright(
        PoseModel.localURL(location), maxDimension: options.maxImageDimension)
      let detector = try PoseDetector.open(options, mode: .image)
      let image = try MPImage(uiImage: UIImage(cgImage: pixels))
      let result = try detector.detect(image: image)

      var payload = try PoseLandmarkPayload.make(result)
      payload["imageSize"] = ["width": pixels.width, "height": pixels.height]
      return payload
    }
  }

  private static func decodeUpright(_ url: URL, maxDimension: Int) throws -> CGImage {
    let withoutCaching = [kCGImageSourceShouldCache: false] as CFDictionary
    guard let source = CGImageSourceCreateWithURL(url as CFURL, withoutCaching) else {
      throw PoseMediaError.invalidImage
    }
    try checkPixelCount(source)

    let decoding: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: maxDimension,
      kCGImageSourceShouldCacheImmediately: true,
    ]
    guard let pixels = CGImageSourceCreateThumbnailAtIndex(source, 0, decoding as CFDictionary)
    else { throw PoseMediaError.invalidImage }
    return pixels
  }

  private static func checkPixelCount(_ source: CGImageSource) throws {
    guard let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      let width = properties[kCGImagePropertyPixelWidth] as? NSNumber,
      let height = properties[kCGImagePropertyPixelHeight] as? NSNumber,
      width.doubleValue > 0, height.doubleValue > 0
    else { throw PoseMediaError.invalidImage }

    guard width.doubleValue * height.doubleValue <= 16_777_216 else {
      throw NSError(
        domain: "ExpoMediaPipePose", code: 1,
        userInfo: [
          NSLocalizedDescriptionKey:
            "Source image exceeds 16,777,216 pixels; resize it before analysis."
        ])
    }
  }
}
