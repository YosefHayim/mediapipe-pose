import AVFoundation
import ExpoModulesCore
import MediaPipeTasksVision

final class ExpoMediaPipePoseView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  var options = PoseCameraOptions()
  var processingOptions = PoseProcessingOptions()
  var isActive = true
  let onLandmark = EventDispatcher()
  let onInferenceError = EventDispatcher()

  private let session = AVCaptureSession()
  private let worker = DispatchQueue(label: "expo.modules.mediapipepose", qos: .userInitiated)
  private lazy var preview = AVCaptureVideoPreviewLayer(session: session)
  // Main-thread identity invalidates queued events as soon as props or lifecycle change.
  private var generation = 0
  private var requestedOptions: PoseCameraOptions?
  // Capture, model creation, inference, and teardown all run on worker.
  private var detector: PoseLandmarker?
  private var videoOutput: AVCaptureVideoDataOutput?
  private var captureOptions: PoseCameraOptions?
  private var captureGeneration = 0
  private var lastTimestamp = -1
  private var appliedProcessingOptions = PoseProcessingOptions()
  private var frameTiming = PoseFrameTiming()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    preview.videoGravity = .resizeAspectFill
    layer.addSublayer(preview)
    NotificationCenter.default.addObserver(
      self, selector: #selector(lifecycleChanged), name: UIApplication.didBecomeActiveNotification,
      object: nil)
    NotificationCenter.default.addObserver(
      self, selector: #selector(lifecycleChanged),
      name: UIApplication.didEnterBackgroundNotification, object: nil)
    NotificationCenter.default.addObserver(
      self, selector: #selector(cameraInterrupted), name: .AVCaptureSessionWasInterrupted,
      object: session)
    NotificationCenter.default.addObserver(
      self, selector: #selector(cameraFailed), name: .AVCaptureSessionRuntimeError, object: session)
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
    let ownedSession = session
    let ownedDetector = detector
    worker.async {
      ownedSession.stopRunning()
      withExtendedLifetime(ownedDetector) {}
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    preview.frame = bounds
    switch window?.windowScene?.interfaceOrientation {
    case .landscapeLeft: options.orientation = .landscapeLeft
    case .landscapeRight: options.orientation = .landscapeRight
    case .portraitUpsideDown: options.orientation = .portraitUpsideDown
    case .portrait: options.orientation = .portrait
    default: break
    }
    applyChanges()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    applyChanges()
  }

  @objc private func lifecycleChanged() {
    DispatchQueue.main.async { [weak self] in self?.applyChanges() }
  }

  @objc private func cameraInterrupted() {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.requestedOptions != nil else { return }
      self.emitFailure("cameraRuntime", token: self.generation)
    }
  }

  @objc private func cameraFailed() { cameraInterrupted() }

  func applyChanges() {
    let applicationIsActive = UIApplication.shared.applicationState == .active
    let viewIsVisible = window != nil && !bounds.isEmpty
    let shouldCapture = isActive && applicationIsActive && viewIsVisible
    let desired = shouldCapture ? options : nil
    if shouldCapture && !processingOptions.isValid {
      // Terminal errors require an isActive toggle or remount, including invalid processing props.
      requestedOptions = desired
      emitFailure("cameraConfiguration", token: generation)
      return
    }
    let processing = processingOptions
    worker.async { [weak self] in self?.appliedProcessingOptions = processing }
    guard desired != requestedOptions else { return }
    requestedOptions = desired
    generation += 1
    let token = generation
    worker.async { [weak self] in
      guard let self else { return }
      self.stopCapture()
      guard let desired else { return }
      self.startCapture(desired, token: token)
    }
  }

  private func stopCapture() {
    videoOutput?.setSampleBufferDelegate(nil, queue: nil)
    videoOutput = nil
    session.stopRunning()
    session.beginConfiguration()
    session.inputs.forEach { session.removeInput($0) }
    session.outputs.forEach { session.removeOutput($0) }
    session.commitConfiguration()
    detector = nil
    captureOptions = nil
  }

  private func startCapture(_ requested: PoseCameraOptions, token: Int) {
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else {
      emitFailure("cameraPermission", token: token)
      return
    }
    guard requested.isValid else {
      emitFailure("cameraConfiguration", token: token)
      return
    }
    do {
      detector = try openDetector(requested)
    } catch {
      emitFailure("modelLoad", token: token)
      return
    }
    do {
      try configureCamera(requested)
      configureConnection(videoOutput?.connection(with: .video), requested: requested)
      DispatchQueue.main.sync { [weak self] in
        guard let self, self.generation == token else { return }
        self.configureConnection(self.preview.connection, requested: requested)
      }
      captureOptions = requested
      captureGeneration = token
      lastTimestamp = -1
      frameTiming = PoseFrameTiming()
      session.startRunning()
    } catch {
      stopCapture()
      emitFailure("cameraConfiguration", token: token)
    }
  }

  private func openDetector(_ requested: PoseCameraOptions) throws -> PoseLandmarker {
    let configuration = PoseLandmarkerOptions()
    configuration.baseOptions.modelAssetPath = try PoseModel.path(
      variant: requested.modelVariant, localPath: requested.modelPath)
    configuration.baseOptions.delegate = try PoseModel.pickDelegate(requested.poseDelegate)
    // Sequential video inference on the capture worker keeps timestamps and metadata paired.
    // AVCaptureVideoDataOutput drops frames while this worker is busy.
    configuration.runningMode = .video
    configuration.numPoses = requested.maxPoses
    configuration.shouldOutputSegmentationMasks = false
    configuration.minPoseDetectionConfidence = Float(requested.minPoseDetectionConfidence)
    configuration.minPosePresenceConfidence = Float(requested.minPosePresenceConfidence)
    configuration.minTrackingConfidence = Float(requested.minTrackingConfidence)
    return try PoseLandmarker(options: configuration)
  }

  private func configureCamera(_ requested: PoseCameraOptions) throws {
    guard let camera = PoseCameraCapabilities.camera(facing: requested.facing) else {
      throw CameraFailure.unavailableCamera
    }
    let input = try AVCaptureDeviceInput(device: camera)
    let output = AVCaptureVideoDataOutput()
    output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
    output.alwaysDiscardsLateVideoFrames = true
    output.setSampleBufferDelegate(self, queue: worker)
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    session.sessionPreset = .hd1280x720
    guard session.canAddInput(input), session.canAddOutput(output) else {
      throw CameraFailure.unavailableCamera
    }
    session.addInput(input)
    session.addOutput(output)
    videoOutput = output
    try camera.lockForConfiguration()
    defer { camera.unlockForConfiguration() }
    guard let format = PoseCameraCapabilities.format(camera: camera, fps: requested.previewFps)
    else {
      throw CameraFailure.unavailableCamera
    }
    camera.activeFormat = format
    let interval = CMTime(value: 1, timescale: Int32(requested.previewFps))
    camera.activeVideoMinFrameDuration = interval
    camera.activeVideoMaxFrameDuration = interval
  }

  private func configureConnection(_ connection: AVCaptureConnection?, requested: PoseCameraOptions)
  {
    guard let connection else { return }
    if connection.isVideoOrientationSupported {
      connection.videoOrientation = requested.orientation
    }
    if connection.isVideoMirroringSupported {
      connection.automaticallyAdjustsVideoMirroring = false
      connection.isVideoMirrored = requested.facing == "front"
    }
  }

  func captureOutput(
    _ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    guard output === videoOutput, let requested = captureOptions, let detector,
      let pixels = CMSampleBufferGetImageBuffer(sampleBuffer)
    else { return }
    let token = captureGeneration
    let nowMs = CACurrentMediaTime() * 1000
    let processing = appliedProcessingOptions
    guard frameTiming.shouldInfer(at: nowMs, fps: processing.frameLimit) else { return }
    let timestamp = Int(nowMs)
    guard timestamp > lastTimestamp else { return }
    lastTimestamp = timestamp
    let receivedAt = Date().timeIntervalSince1970 * 1000
    do {
      let frame = try MPImage(sampleBuffer: sampleBuffer, orientation: .up)
      let inference = try detector.detect(videoFrame: frame, timestampInMilliseconds: timestamp)
      guard frameTiming.shouldDeliver(at: nowMs, fps: processing.callbackFps) else { return }
      let metadata: [String: Any] = [
        "width": CVPixelBufferGetWidth(pixels), "height": CVPixelBufferGetHeight(pixels),
        "cameraFacing": requested.facing, "receivedAtMs": receivedAt,
      ]
      var event = try PoseLandmarkPayload.make(inference)
      event["additionalData"] = metadata
      emit(onLandmark, event, token: token)
    } catch {
      captureOptions = nil
      emitFailure("inferenceRuntime", token: token)
    }
  }

  private func emitFailure(_ code: String, token: Int) {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.generation == token, self.requestedOptions != nil else { return }
      self.generation += 1
      // Keep requestedOptions until props or lifecycle change, avoiding an automatic retry loop.
      self.worker.async { self.stopCapture() }
      self.onInferenceError(["code": code])
    }
  }

  private func emit(_ dispatcher: EventDispatcher, _ event: [String: Any], token: Int) {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.generation == token, self.requestedOptions != nil else { return }
      dispatcher(event)
    }
  }
}

private enum CameraFailure: Error {
  case unavailableCamera
}
