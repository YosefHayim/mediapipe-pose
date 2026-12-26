import Foundation

struct PoseProcessingOptions: Equatable {
  var frameLimit = 30
  var callbackFps = 30

  var isValid: Bool {
    guard (1...60).contains(frameLimit) else { return false }
    return (1...60).contains(callbackFps)
  }
}

struct PoseCadence {
  private var lastAcceptedMs: Double?
  private var nextDueMs: Double?
  private var previousFps: Int?

  mutating func allows(at nowMs: Double, fps: Int) -> Bool {
    let intervalMs = 1000 / Double(fps)
    if let lastAcceptedMs, previousFps != fps {
      nextDueMs = lastAcceptedMs + intervalMs
    }
    previousFps = fps
    guard let deadline = nextDueMs else {
      lastAcceptedMs = nowMs
      nextDueMs = nowMs + intervalMs
      return true
    }
    let toleranceMs = min(5, intervalMs * 0.25)
    guard nowMs + toleranceMs >= deadline else { return false }
    let missedFullInterval = nowMs >= deadline + intervalMs
    nextDueMs =
      missedFullInterval
      ? nowMs + intervalMs : max(deadline + intervalMs, nowMs + intervalMs - toleranceMs)
    lastAcceptedMs = nowMs
    return true
  }
}

struct PoseFrameTiming {
  private var inferenceCadence = PoseCadence()
  private var resultCadence = PoseCadence()

  mutating func shouldInfer(at nowMs: Double, fps: Int) -> Bool {
    inferenceCadence.allows(at: nowMs, fps: fps)
  }

  mutating func shouldDeliver(at nowMs: Double, fps: Int) -> Bool {
    resultCadence.allows(at: nowMs, fps: fps)
  }
}
