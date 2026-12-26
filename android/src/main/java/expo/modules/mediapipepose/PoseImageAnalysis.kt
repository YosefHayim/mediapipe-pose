package expo.modules.mediapipepose

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import androidx.exifinterface.media.ExifInterface
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.vision.core.RunningMode
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File

internal class PoseImageOptions : Record, PoseDetectorSettings {
    @Field override var maxPoses: Int = 1
    @Field override var modelVariant: String = "full"
    @Field override var modelPath: String? = null
    @Field override var poseDelegate: String = "gpu"
    @Field var maxImageDimension: Int = 2048
    @Field override var minPoseDetectionConfidence: Double = 0.5
    @Field override var minPosePresenceConfidence: Double = 0.5
    @Field override var minTrackingConfidence: Double = 0.5

    fun validate() {
        require(maxPoses in 1..6)
        require(maxImageDimension in 256..2048)
        require(poseDelegate in listOf("gpu", "cpu"))
        val confidences =
            listOf(minPoseDetectionConfidence, minPosePresenceConfidence, minTrackingConfidence)
        require(confidences.all { it.isFinite() && it in 0.0..1.0 })
    }
}

internal object PoseImageAnalysis {
    fun analyze(context: Context, location: String, options: PoseImageOptions): Map<String, Any> {
        options.validate()
        val pixels = decodeUpright(PoseModel.localFile(location), options.maxImageDimension)

        try {
            PoseDetector.open(context, options, RunningMode.IMAGE).use { detector ->
                BitmapImageBuilder(pixels).build().use { image ->
                    val landmarks = PoseLandmarkPayload.make(detector.detect(image))
                    val imageSize = mapOf("width" to pixels.width, "height" to pixels.height)

                    return landmarks + mapOf("imageSize" to imageSize)
                }
            }
        } finally {
            if (!pixels.isRecycled) {
                pixels.recycle()
            }
        }
    }

    private fun decodeUpright(file: File, maximumDimension: Int): Bitmap {
        val pixels = decode(file, maximumDimension)

        try {
            val exif = ExifInterface(file)
            val transform = Matrix()

            // ExifInterface defines rotation after the horizontal flip.
            if (exif.isFlipped) {
                transform.postScale(-1f, 1f)
            }

            transform.postRotate(exif.rotationDegrees.toFloat())
            val upright =
                Bitmap.createBitmap(pixels, 0, 0, pixels.width, pixels.height, transform, true)

            if (upright !== pixels) {
                pixels.recycle()
            }

            return upright
        } catch (error: Exception) {
            pixels.recycle()
            throw error
        }
    }

    private fun decode(file: File, maximumDimension: Int): Bitmap {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.path, bounds)
        require(bounds.outWidth > 0 && bounds.outHeight > 0) { "Image could not be decoded" }
        require(bounds.outWidth.toLong() * bounds.outHeight <= 16_777_216L) {
            "Source image exceeds 16,777,216 pixels; resize it before analysis."
        }

        val largestDimension = maxOf(bounds.outWidth, bounds.outHeight)
        var sampleSize = 1

        while (largestDimension > maximumDimension.toLong() * sampleSize) {
            sampleSize *= 2
        }

        val decoding =
            BitmapFactory.Options().apply {
                inSampleSize = sampleSize
                inPreferredConfig = Bitmap.Config.ARGB_8888
                inScaled = false
            }

        return requireNotNull(BitmapFactory.decodeFile(file.path, decoding)) {
            "Image could not be decoded"
        }
    }
}
