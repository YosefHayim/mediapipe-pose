import MediaPipeTasksVision

protocol PoseDetectorSettings {
  var modelVariant: String { get }
  var modelPath: String? { get }
  var poseDelegate: String { get }
  var maxPoses: Int { get }
  var minPoseDetectionConfidence: Double { get }
  var minPosePresenceConfidence: Double { get }
  var minTrackingConfidence: Double { get }
}

internal enum PoseDetector {
  static func open(_ settings: PoseDetectorSettings, mode: RunningMode) throws -> PoseLandmarker {
    let configuration = PoseLandmarkerOptions()
    configuration.baseOptions.modelAssetPath = try PoseModel.path(
      variant: settings.modelVariant, localPath: settings.modelPath)
    configuration.baseOptions.delegate = try PoseModel.pickDelegate(settings.poseDelegate)
    configuration.runningMode = mode
    configuration.numPoses = settings.maxPoses
    configuration.shouldOutputSegmentationMasks = false
    configuration.minPoseDetectionConfidence = Float(settings.minPoseDetectionConfidence)
    configuration.minPosePresenceConfidence = Float(settings.minPosePresenceConfidence)
    configuration.minTrackingConfidence = Float(settings.minTrackingConfidence)
    return try PoseLandmarker(options: configuration)
  }
}
