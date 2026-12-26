import AVFoundation

internal enum PoseCameraCapabilities {
  static func camera(facing: String) -> AVCaptureDevice? {
    let position: AVCaptureDevice.Position = facing == "front" ? .front : .back
    return AVCaptureDevice.DiscoverySession(
      deviceTypes: [.builtInWideAngleCamera], mediaType: .video, position: position
    ).devices.first
  }

  static func format(camera: AVCaptureDevice, fps: Int) -> AVCaptureDevice.Format? {
    let rate = Double(fps)
    return camera.formats.filter { format in
      format.videoSupportedFrameRateRanges.contains {
        $0.minFrameRate <= rate && $0.maxFrameRate >= rate
      }
    }.min { first, second in
      let firstSize = CMVideoFormatDescriptionGetDimensions(first.formatDescription)
      let secondSize = CMVideoFormatDescriptionGetDimensions(second.formatDescription)
      return abs(Int(firstSize.width) * Int(firstSize.height) - 1280 * 720)
        < abs(Int(secondSize.width) * Int(secondSize.height) - 1280 * 720)
    }
  }
}
