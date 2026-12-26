import Foundation

@main
struct FrameTimingTests {
  static func main() {
    var timing = PoseFrameTiming()
    var inferenceCount = 0
    var resultCount = 0
    for index in 0..<60 {
      let timestamp = Double(index) * 1000 / 60
      if !timing.shouldInfer(at: timestamp, fps: 15) { continue }
      inferenceCount += 1
      if timing.shouldDeliver(at: timestamp, fps: 5) { resultCount += 1 }
    }
    precondition(inferenceCount == 15)
    precondition(resultCount == 5)

    var dynamic = PoseFrameTiming()
    precondition(dynamic.shouldInfer(at: 0, fps: 1))
    precondition(!dynamic.shouldInfer(at: 10, fps: 1))
    precondition(dynamic.shouldInfer(at: 20, fps: 60))
    precondition(!dynamic.shouldInfer(at: 30, fps: 1))
    precondition(dynamic.shouldInfer(at: 1020, fps: 1))
    precondition(dynamic.shouldDeliver(at: 0, fps: 1))
    precondition(dynamic.shouldDeliver(at: 20, fps: 60))
    precondition(!dynamic.shouldDeliver(at: 30, fps: 1))
    precondition(dynamic.shouldDeliver(at: 1020, fps: 1))

    var jittered = PoseFrameTiming()
    for index in 0..<120 {
      let jitter = index % 2 == 0 ? 2.0 : -2.0
      let timestamp = Double(index) * 1000 / 30 + jitter
      precondition(jittered.shouldInfer(at: timestamp, fps: 30))
      precondition(jittered.shouldDeliver(at: timestamp, fps: 30))
    }
    precondition(jittered.shouldInfer(at: 10000, fps: 30))
    precondition(!jittered.shouldInfer(at: 10001, fps: 30))
    precondition(jittered.shouldDeliver(at: 10000, fps: 30))
    precondition(!jittered.shouldDeliver(at: 10001, fps: 30))

    var fastInput = PoseFrameTiming()
    var accepted = 0
    for timestamp in 0..<10000 {
      if fastInput.shouldInfer(at: Double(timestamp), fps: 30) { accepted += 1 }
    }
    precondition((300...301).contains(accepted))

    precondition(PoseProcessingOptions(frameLimit: 1, callbackFps: 60).isValid)
    precondition(!PoseProcessingOptions(frameLimit: 0).isValid)
    precondition(!PoseProcessingOptions(callbackFps: 61).isValid)
    print("Swift frame timing: independent cadence, rate changes and validation passed")
  }
}
