package expo.modules.mediapipepose

import androidx.camera.core.CameraSelector

internal object PoseCameraCapabilities {
    fun selector(facing: String): CameraSelector {
        if (facing == "front") {
            return CameraSelector.DEFAULT_FRONT_CAMERA
        }

        return CameraSelector.DEFAULT_BACK_CAMERA
    }
}
