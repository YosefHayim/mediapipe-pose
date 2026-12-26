package expo.modules.mediapipepose

import android.content.Context
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker

interface PoseDetectorSettings {
    val modelVariant: String
    val modelPath: String?
    val poseDelegate: String
    val maxPoses: Int
    val minPoseDetectionConfidence: Double
    val minPosePresenceConfidence: Double
    val minTrackingConfidence: Double
}

internal object PoseDetector {
    fun open(context: Context, settings: PoseDetectorSettings, mode: RunningMode): PoseLandmarker {
        val model =
            PoseModel.options(settings.modelVariant, settings.modelPath, settings.poseDelegate)
        val configuration =
            PoseLandmarker.PoseLandmarkerOptions.builder()
                .setBaseOptions(model)
                .setRunningMode(mode)
                .setNumPoses(settings.maxPoses)
                .setOutputSegmentationMasks(false)
                .setMinPoseDetectionConfidence(settings.minPoseDetectionConfidence.toFloat())
                .setMinPosePresenceConfidence(settings.minPosePresenceConfidence.toFloat())
                .setMinTrackingConfidence(settings.minTrackingConfidence.toFloat())
                .build()

        return PoseLandmarker.createFromOptions(context, configuration)
    }
}
