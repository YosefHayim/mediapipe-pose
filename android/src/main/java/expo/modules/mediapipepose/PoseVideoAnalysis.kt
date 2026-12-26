package expo.modules.mediapipepose

import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.os.Build
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import expo.modules.kotlin.Promise
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.atomic.AtomicBoolean

private class PoseVideoSession(
    val retriever: MediaMetadataRetriever,
    val detector: PoseLandmarker,
    val durationMs: Long,
    val maxImageDimension: Int,
) {
    val id = UUID.randomUUID().toString()
    var lastTimestamp = -1L

    fun close() {
        try {
            detector.close()
        } finally {
            retriever.release()
        }
    }
}

internal class PoseVideoAnalysis {
    private val worker = Executors.newSingleThreadExecutor()
    private val destroyed = AtomicBoolean(false)
    private var session: PoseVideoSession? = null

    private fun submit(promise: Promise, operation: () -> Any?) {
        if (destroyed.get()) {
            promise.reject("videoAnalysisDisposed", "Video analysis owner is closed", null)
            return
        }

        try {
            worker.execute {
                if (destroyed.get()) {
                    promise.reject("videoAnalysisDisposed", "Video analysis owner is closed", null)
                    return@execute
                }

                try {
                    promise.resolve(operation())
                } catch (error: Exception) {
                    promise.reject(
                        "videoAnalysis",
                        "Video analysis failed: ${error.message}",
                        error,
                    )
                }
            }
        } catch (error: RejectedExecutionException) {
            promise.reject("videoAnalysisDisposed", "Video analysis owner is closed", error)
        }
    }

    fun open(
        context: Context,
        location: String,
        options: PoseImageOptions,
        trackingConfidence: Double,
        promise: Promise,
    ) =
        submit(promise) {
            check(session == null) { "Close the active video analysis before opening another" }
            require(Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                "Bounded video decoding requires Android API 27 or newer"
            }
            options.minTrackingConfidence = trackingConfidence
            options.validate()
            val opened = openSession(context, location, options)
            session = opened

            mapOf("id" to opened.id, "durationMs" to opened.durationMs)
        }

    private fun openSession(
        context: Context,
        location: String,
        options: PoseImageOptions,
    ): PoseVideoSession {
        val file = PoseModel.localFile(location)
        val retriever = MediaMetadataRetriever()

        try {
            retriever.setDataSource(file.path)
            val durationMs = readDurationMs(retriever)
            val detector = PoseDetector.open(context, options, RunningMode.VIDEO)

            return PoseVideoSession(retriever, detector, durationMs, options.maxImageDimension)
        } catch (error: Exception) {
            retriever.release()
            throw error
        }
    }

    private fun readDurationMs(retriever: MediaMetadataRetriever): Long {
        val hasVideo = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO)
        require(hasVideo == "yes") { "File has no video track" }

        val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
        val durationMs = requireNotNull(duration).toLong()
        require(durationMs > 0)

        return durationMs
    }

    fun read(id: String, timestampMs: Long, promise: Promise) =
        submit(promise) {
            val current = requireNotNull(session) { "Video analysis is not open" }
            require(current.id == id) { "Unknown video analysis" }
            require(
                timestampMs > current.lastTimestamp && timestampMs in 0 until current.durationMs
            )
            current.lastTimestamp = timestampMs

            try {
                detectPose(current, timestampMs)
            } catch (error: Exception) {
                closeSession(id)
                throw error
            }
        }

    private fun detectPose(current: PoseVideoSession, timestampMs: Long): Map<String, Any> {
        val pixels = decodeFrame(current, timestampMs)

        try {
            BitmapImageBuilder(pixels).build().use { image ->
                val result = current.detector.detectForVideo(image, timestampMs)
                val landmarks = PoseLandmarkPayload.make(result)
                val imageSize = mapOf("width" to pixels.width, "height" to pixels.height)
                val detection = landmarks + mapOf("imageSize" to imageSize)

                return mapOf("timestampMs" to timestampMs, "detection" to detection)
            }
        } finally {
            if (!pixels.isRecycled) {
                pixels.recycle()
            }
        }
    }

    private fun decodeFrame(current: PoseVideoSession, timestampMs: Long): Bitmap {
        check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1)
        val timestampMicroseconds = timestampMs * 1000
        val decoded =
            requireNotNull(
                current.retriever.getScaledFrameAtTime(
                    timestampMicroseconds,
                    MediaMetadataRetriever.OPTION_CLOSEST,
                    current.maxImageDimension,
                    current.maxImageDimension,
                )
            ) {
                "Video frame could not be decoded"
            }

        try {
            return requireNotNull(decoded.copy(Bitmap.Config.ARGB_8888, false))
        } finally {
            decoded.recycle()
        }
    }

    private fun closeSession(id: String) {
        val current = session ?: return

        if (current.id != id) {
            return
        }

        session = null
        current.close()
    }

    fun close(id: String, promise: Promise) =
        submit(promise) {
            closeSession(id)
            null
        }

    fun destroy() {
        if (!destroyed.compareAndSet(false, true)) {
            return
        }

        worker.execute {
            val current = session
            session = null
            current?.close()
        }
        worker.shutdown()
    }
}
