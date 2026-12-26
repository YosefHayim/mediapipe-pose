package expo.modules.mediapipepose

import android.util.Range
import android.util.Size
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy

/** CameraX calls each camera output, such as the preview, a use case. */
internal object PoseCameraUseCases {
    fun createPreview(options: PoseCameraOptions): Preview =
        Preview.Builder()
            .setTargetFrameRate(Range(options.previewFps, options.previewFps))
            .setResolutionSelector(createFrameSizeSelector())
            .setTargetRotation(options.rotation)
            .build()

    fun createAnalysis(options: PoseCameraOptions): ImageAnalysis =
        ImageAnalysis.Builder()
            .setResolutionSelector(createFrameSizeSelector())
            .setTargetRotation(options.rotation)
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
            .build()

    private fun createFrameSizeSelector(): ResolutionSelector {
        val closestToHd =
            ResolutionStrategy(
                Size(1280, 720),
                ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER,
            )

        return ResolutionSelector.Builder().setResolutionStrategy(closestToHd).build()
    }
}
