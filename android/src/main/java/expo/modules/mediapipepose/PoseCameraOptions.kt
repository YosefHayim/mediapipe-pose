package expo.modules.mediapipepose

data class PoseCameraOptions(
    val facing: String = "front",
    val previewFps: Int = 30,
    override val maxPoses: Int = 1,
    override val modelVariant: String = "full",
    override val modelPath: String? = null,
    override val poseDelegate: String = "gpu",
    val rotation: Int = 0,
    val viewWidth: Int = 0,
    val viewHeight: Int = 0,
    override val minPoseDetectionConfidence: Double = 0.5,
    override val minPosePresenceConfidence: Double = 0.5,
    override val minTrackingConfidence: Double = 0.5,
) : PoseDetectorSettings {
    fun isValid(): Boolean {
        val confidences =
            listOf(minPoseDetectionConfidence, minPosePresenceConfidence, minTrackingConfidence)

        return maxPoses in 1..6 &&
            facing in listOf("front", "back") &&
            modelVariant in listOf("lite", "full", "heavy") &&
            poseDelegate in listOf("gpu", "cpu") &&
            previewFps in 1..60 &&
            confidences.all { it.isFinite() && it in 0.0..1.0 }
    }
}
