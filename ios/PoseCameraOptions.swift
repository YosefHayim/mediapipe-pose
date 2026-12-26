import AVFoundation

struct PoseCameraOptions: Equatable {
  var facing = "front"
  var previewFps = 30
  var maxPoses = 1
  var modelVariant = "full"
  var modelPath: String?
  var poseDelegate = "gpu"
  var orientation = AVCaptureVideoOrientation.portrait
  var minPoseDetectionConfidence = 0.5
  var minPosePresenceConfidence = 0.5
  var minTrackingConfidence = 0.5
  var isValid: Bool {
    guard (1...6).contains(maxPoses) else { return false }
    guard ["front", "back"].contains(facing) else { return false }
    guard ["lite", "full", "heavy"].contains(modelVariant) else { return false }
    guard ["gpu", "cpu"].contains(poseDelegate) else { return false }
    guard (1...60).contains(previewFps) else { return false }
    let confidenceValues = [
      minPoseDetectionConfidence, minPosePresenceConfidence, minTrackingConfidence,
    ]
    return confidenceValues.allSatisfy { $0.isFinite && (0...1).contains($0) }
  }
}
