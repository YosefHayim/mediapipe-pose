package expo.modules.mediapipepose

data class PoseProcessingOptions(val frameLimit: Int = 30, val callbackFps: Int = 30) {
    fun isValid(): Boolean = frameLimit in 1..60 && callbackFps in 1..60
}

class PoseCadence {
    private var lastAcceptedMs: Double? = null
    private var nextDueMs: Double? = null
    private var previousFps: Int? = null

    fun allows(nowMs: Double, fps: Int): Boolean {
        val intervalMs = 1000.0 / fps
        val lastAccepted = lastAcceptedMs

        if (lastAccepted != null && previousFps != fps) {
            nextDueMs = lastAccepted + intervalMs
        }

        previousFps = fps
        val deadline = nextDueMs

        if (deadline == null) {
            lastAcceptedMs = nowMs
            nextDueMs = nowMs + intervalMs
            return true
        }

        val toleranceMs = minOf(5.0, intervalMs * 0.25)

        if (nowMs + toleranceMs < deadline) {
            return false
        }

        val missedFullInterval = nowMs >= deadline + intervalMs

        if (missedFullInterval) {
            nextDueMs = nowMs + intervalMs
        } else {
            nextDueMs = maxOf(deadline + intervalMs, nowMs + intervalMs - toleranceMs)
        }

        lastAcceptedMs = nowMs
        return true
    }
}

class PoseFrameTiming {
    private val inferenceCadence = PoseCadence()
    private val resultCadence = PoseCadence()

    fun shouldInfer(nowMs: Double, fps: Int): Boolean = inferenceCadence.allows(nowMs, fps)

    fun shouldDeliver(nowMs: Double, fps: Int): Boolean = resultCadence.allows(nowMs, fps)
}
