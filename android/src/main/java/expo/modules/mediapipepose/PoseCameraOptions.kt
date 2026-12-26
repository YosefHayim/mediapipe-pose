package expo.modules.mediapipepose

data class PoseCameraOptions(
    val facing: String = "front",
    val previewFps: Int = 30,
    val maxPoses: Int = 1,
    val modelVariant: String = "full",
    val modelPath: String? = null,
    val poseDelegate: String = "gpu",
    val rotation: Int = 0,
    val viewWidth: Int = 0,
    val viewHeight: Int = 0,
    val minPoseDetectionConfidence: Double = 0.5,
    val minPosePresenceConfidence: Double = 0.5,
    val minTrackingConfidence: Double = 0.5,
) {
    fun isValid(): Boolean {
        if (maxPoses !in 1..6) return false
        if (facing !in listOf("front", "back")) return false
        if (modelVariant !in listOf("lite", "full", "heavy")) return false
        if (poseDelegate !in listOf("gpu", "cpu")) return false
        if (previewFps !in 1..60) return false
        val confidenceValues =
            listOf(minPoseDetectionConfidence, minPosePresenceConfidence, minTrackingConfidence)
        return confidenceValues.all { it.isFinite() && it in 0.0..1.0 }
    }
}
