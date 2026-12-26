import AVFoundation

struct PoseCameraOptions: Equatable, PoseDetectorSettings {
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
    let confidences = [
      minPoseDetectionConfidence, minPosePresenceConfidence, minTrackingConfidence,
    ]

    return (1...6).contains(maxPoses)
      && ["front", "back"].contains(facing)
      && ["lite", "full", "heavy"].contains(modelVariant)
      && ["gpu", "cpu"].contains(poseDelegate)
      && (1...60).contains(previewFps)
      && confidences.allSatisfy { $0.isFinite && (0...1).contains($0) }
  }
}
