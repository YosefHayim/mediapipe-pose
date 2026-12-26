package expo.modules.mediapipepose

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.SystemClock
import android.util.Range
import androidx.camera.core.CameraInfo
import androidx.camera.core.CameraState
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.UseCaseGroup
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.Observer
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/** One run of the camera. Its token is stale once the view's generation moves on. */
private class PoseCapture(
    val owner: LifecycleOwner,
    val options: PoseCameraOptions,
    val token: Int,
) {
    val frameTiming = PoseFrameTiming()
    var lastTimestamp = -1L
    var hasFailed = false
}

class ExpoMediaPipePoseView(context: Context, appContext: AppContext) :
    ExpoView(context, appContext), LifecycleEventObserver {
    override val shouldUseAndroidLayout = true
    var options = PoseCameraOptions()
    var processingOptions = PoseProcessingOptions()
    @Volatile private var appliedProcessingOptions = PoseProcessingOptions()
    var isActive = true
    private val onLandmark by EventDispatcher()
    private val onInferenceError by EventDispatcher()
    private val previewView =
        PreviewView(context).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FILL_CENTER
        }
    private val worker = Executors.newSingleThreadExecutor()
    private val mainExecutor = ContextCompat.getMainExecutor(context)
    private val generation = AtomicInteger()
    private var lifecycleOwner: LifecycleOwner? = null
    private var requestedOptions: PoseCameraOptions? = null
    private var provider: ProcessCameraProvider? = null
    private var preview: Preview? = null
    private var analysis: ImageAnalysis? = null
    private var observedCamera: CameraInfo? = null
    private var cameraObserver: Observer<CameraState>? = null
    private var destroyed = false
    // Only worker accesses the detector, including initialization and close.
    private var detector: PoseLandmarker? = null

    init {
        addView(previewView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        val activity = appContext.currentActivity

        if (activity !is LifecycleOwner) {
            onInferenceError(mapOf("code" to "nativeViewInitialization"))
            return
        }

        lifecycleOwner = activity
        activity.lifecycle.addObserver(this)
        applyChanges()
    }

    override fun onDetachedFromWindow() {
        lifecycleOwner?.lifecycle?.removeObserver(this)
        lifecycleOwner = null
        stopCapture()
        super.onDetachedFromWindow()
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        super.onLayout(changed, left, top, right, bottom)
        previewView.layout(0, 0, right - left, bottom - top)
        val currentDisplay = display ?: return
        options =
            options.copy(rotation = currentDisplay.rotation, viewWidth = width, viewHeight = height)
        applyChanges()
    }

    override fun onStateChanged(source: LifecycleOwner, event: Lifecycle.Event) {
        when (event) {
            Lifecycle.Event.ON_START -> applyChanges()
            Lifecycle.Event.ON_STOP -> stopCapture()
            else -> Unit
        }
    }

    fun destroy() {
        if (destroyed) {
            return
        }

        lifecycleOwner?.lifecycle?.removeObserver(this)
        lifecycleOwner = null
        stopCapture()
        destroyed = true
        worker.shutdown()
    }

    fun applyChanges() {
        if (!isActive && requestedOptions != null) {
            stopCapture()
        }

        if (!isActive) {
            return
        }

        val owner = lifecycleOwner ?: return

        if (destroyed || !isOnScreen(owner)) {
            return
        }

        if (!processingOptions.isValid()) {
            // Terminal errors require an isActive toggle or remount, including invalid processing
            // props.
            requestedOptions = options
            emitFailure("cameraConfiguration", generation.get())
            return
        }

        appliedProcessingOptions = processingOptions

        if (requestedOptions == options) {
            return
        }

        stopCapture()
        startCapture(PoseCapture(owner, options, generation.get()))
    }

    private fun isOnScreen(owner: LifecycleOwner): Boolean {
        val hasLayout = width > 0 && height > 0
        val isStarted = owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)

        return isAttachedToWindow && hasLayout && isStarted
    }

    private fun startCapture(capture: PoseCapture) {
        requestedOptions = capture.options
        val permission = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA)

        if (permission != PackageManager.PERMISSION_GRANTED) {
            emitFailure("cameraPermission", capture.token)
            return
        }

        if (!capture.options.isValid()) {
            emitFailure("cameraConfiguration", capture.token)
            return
        }

        worker.execute {
            if (isStale(capture)) {
                return@execute
            }

            try {
                detector = PoseDetector.open(context, capture.options, RunningMode.VIDEO)
                mainExecutor.execute { openCamera(capture) }
            } catch (_: Exception) {
                emitFailure("modelLoad", capture.token)
            }
        }
    }

    private fun stopCapture() {
        generation.incrementAndGet()
        requestedOptions = null
        cameraObserver?.let { observedCamera?.cameraState?.removeObserver(it) }
        cameraObserver = null
        observedCamera = null
        analysis?.clearAnalyzer()
        preview?.let { provider?.unbind(it) }
        analysis?.let { provider?.unbind(it) }
        preview = null
        analysis = null

        if (!destroyed) {
            worker.execute {
                detector?.close()
                detector = null
            }
        }
    }

    private fun isStale(capture: PoseCapture): Boolean = generation.get() != capture.token

    private fun openCamera(capture: PoseCapture) {
        if (isStale(capture)) {
            return
        }

        val pendingProvider = ProcessCameraProvider.getInstance(context)
        pendingProvider.addListener(
            providerReady@{
                if (isStale(capture)) {
                    return@providerReady
                }

                try {
                    val activeProvider = pendingProvider.get()
                    provider = activeProvider
                    bindCamera(activeProvider, capture)
                } catch (_: Exception) {
                    emitFailure("cameraConfiguration", capture.token)
                }
            },
            mainExecutor,
        )
    }

    private fun bindCamera(activeProvider: ProcessCameraProvider, capture: PoseCapture) {
        val selector = PoseCameraCapabilities.selector(capture.options.facing)
        val supportedFrameRates = activeProvider.getCameraInfo(selector).supportedFrameRateRanges
        val previewFps = capture.options.previewFps
        require(supportedFrameRates.contains(Range(previewFps, previewFps)))

        val cameraPreview = PoseCameraUseCases.createPreview(capture.options)
        val cameraAnalysis = PoseCameraUseCases.createAnalysis(capture.options)
        preview = cameraPreview
        analysis = cameraAnalysis
        cameraPreview.setSurfaceProvider(previewView.surfaceProvider)

        val useCases =
            UseCaseGroup.Builder()
                .setViewPort(requireNotNull(previewView.viewPort))
                .addUseCase(cameraPreview)
                .addUseCase(cameraAnalysis)
                .build()
        val camera = activeProvider.bindToLifecycle(capture.owner, selector, useCases)

        attachAnalyzer(cameraAnalysis, capture)
        watchForCameraErrors(camera.cameraInfo, capture)
    }

    private fun watchForCameraErrors(camera: CameraInfo, capture: PoseCapture) {
        val observer =
            Observer<CameraState> { state ->
                if (state.error != null) {
                    emitFailure("cameraRuntime", capture.token)
                }
            }
        observedCamera = camera
        cameraObserver = observer
        camera.cameraState.observe(capture.owner, observer)
    }

    private fun attachAnalyzer(cameraAnalysis: ImageAnalysis, capture: PoseCapture) {
        cameraAnalysis.setAnalyzer(worker) { cameraImage ->
            try {
                if (!isStale(capture) && !capture.hasFailed) {
                    analyzeFrame(cameraImage, capture)
                }
            } catch (_: Exception) {
                capture.hasFailed = true
                emitFailure("inferenceRuntime", capture.token)
            } finally {
                cameraImage.close()
            }
        }
    }

    private fun analyzeFrame(cameraImage: ImageProxy, capture: PoseCapture) {
        val nowMs = SystemClock.elapsedRealtimeNanos() / 1_000_000.0
        val processing = appliedProcessingOptions

        if (!capture.frameTiming.shouldInfer(nowMs, processing.frameLimit)) {
            return
        }

        val timestamp = nowMs.toLong()

        if (timestamp <= capture.lastTimestamp) {
            return
        }

        capture.lastTimestamp = timestamp
        val activeDetector = detector ?: return
        val receivedAtMs = System.currentTimeMillis()
        val pixels = uprightPixels(cameraImage, capture.options.facing == "front")

        try {
            BitmapImageBuilder(pixels).build().use { image ->
                val inference = activeDetector.detectForVideo(image, timestamp)

                if (!capture.frameTiming.shouldDeliver(nowMs, processing.callbackFps)) {
                    return
                }

                val cameraDetails =
                    mapOf(
                        "width" to pixels.width,
                        "height" to pixels.height,
                        "cameraFacing" to capture.options.facing,
                        "receivedAtMs" to receivedAtMs,
                    )
                val landmarks = PoseLandmarkPayload.make(inference)
                val frame = landmarks + mapOf("additionalData" to cameraDetails)
                emit(capture.token) { onLandmark(frame) }
            }
        } finally {
            recyclePixels(pixels)
        }
    }

    private fun uprightPixels(cameraImage: ImageProxy, mirrored: Boolean): Bitmap {
        val pixels = cameraImage.toBitmap()

        try {
            val transform = Matrix()
            transform.postRotate(cameraImage.imageInfo.rotationDegrees.toFloat())

            if (mirrored) {
                transform.postScale(-1f, 1f)
            }

            val crop = cameraImage.cropRect
            val upright =
                Bitmap.createBitmap(
                    pixels,
                    crop.left,
                    crop.top,
                    crop.width(),
                    crop.height(),
                    transform,
                    true,
                )

            if (upright !== pixels) {
                pixels.recycle()
            }

            return upright
        } catch (error: Exception) {
            recyclePixels(pixels)
            throw error
        }
    }

    private fun recyclePixels(pixels: Bitmap) {
        if (!pixels.isRecycled) {
            pixels.recycle()
        }
    }

    private fun emitFailure(code: String, token: Int) {
        emit(token) {
            val failedOptions = requestedOptions
            stopCapture()
            // Keep the failed request latched until configuration or active state changes.
            requestedOptions = failedOptions
            onInferenceError(mapOf("code" to code))
        }
    }

    private fun emit(token: Int, callback: () -> Unit) {
        mainExecutor.execute {
            val isCurrent = generation.get() == token && requestedOptions != null

            if (!destroyed && isCurrent) {
                callback()
            }
        }
    }
}
