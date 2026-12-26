import { requireNativeView } from "expo";
import { type ReactElement, useState } from "react";
import {
	type LayoutChangeEvent,
	StyleSheet,
	View,
	type ViewProps,
} from "react-native";
import { parsePoseFrame } from "../landmarks/parse-pose-frame";
import type { CameraFacing, PoseFrame } from "../landmarks/pose-frame";
import {
	checkFrameRate,
	createPoseSettings,
	DEFAULT_SETTINGS,
	type PoseDelegate,
	type PoseModel,
} from "../settings";
import { checkSkeletonJoints } from "../skeleton/joint-choices";
import { PoseSkeleton } from "../skeleton/view";
import { type PoseFailure, parseFailureReason } from "./failure-reasons";
import type { PoseCameraRequest } from "./use-pose-camera";

export interface PoseCameraViewProps extends PoseCameraRequest {
	style?: ViewProps["style"];
	onPoseFrame?: (poseFrame: PoseFrame) => void;
	onPoseFailure?: (failure: PoseFailure) => void;
}

interface NativePoseCameraProps {
	style?: ViewProps["style"];
	isActive: boolean;
	cameraFacing: CameraFacing;
	poseModelVariant: PoseModel;
	poseModelAssetPath: string | null;
	poseDelegate: PoseDelegate;
	maxPoses: number;
	frameLimit: number;
	callbackFps: number;
	previewFps: number;
	minPoseDetectionConfidence: number;
	minPosePresenceConfidence: number;
	minTrackingConfidence: number;
	onLandmark: (frameEvent: { nativeEvent: unknown }) => void;
	onInferenceError: (failureEvent: { nativeEvent: unknown }) => void;
}

const NativePoseCamera = loadNativePoseCamera();

export function PoseCameraView({
	style,
	isCameraRunning = DEFAULT_SETTINGS.isCameraRunning,
	cameraFacing = DEFAULT_SETTINGS.cameraFacing,
	poseModel = DEFAULT_SETTINGS.poseModel,
	poseModelPath = DEFAULT_SETTINGS.poseModelPath,
	poseDelegate = DEFAULT_SETTINGS.poseDelegate,
	maxPoseCount = DEFAULT_SETTINGS.maxPoseCount,
	poseFrameRate = DEFAULT_SETTINGS.poseFrameRate,
	minPoseDetectionConfidence = DEFAULT_SETTINGS.minPoseDetectionConfidence,
	minPosePresenceConfidence = DEFAULT_SETTINGS.minPosePresenceConfidence,
	minTrackingConfidence = DEFAULT_SETTINGS.minTrackingConfidence,
	skeletonRendering = DEFAULT_SETTINGS.skeletonRendering,
	skeletonColor = DEFAULT_SETTINGS.skeletonColor,
	skeletonJoints = DEFAULT_SETTINGS.skeletonJoints,
	onPoseFrame,
	onPoseFailure,
}: PoseCameraViewProps): ReactElement {
	const [viewSize, setViewSize] = useState({ width: 0, height: 0 });
	const [drawnFrame, setDrawnFrame] = useState<PoseFrame | null>(null);

	checkFrameRate(poseFrameRate);
	checkSkeletonJoints(skeletonJoints);

	const poseSettings = createPoseSettings({
		poseModel,
		poseModelPath,
		poseDelegate,
		maxPoseCount,
		minPoseDetectionConfidence,
		minPosePresenceConfidence,
		minTrackingConfidence,
	});

	function handleLayout(layoutEvent: LayoutChangeEvent) {
		const { width, height } = layoutEvent.nativeEvent.layout;

		setViewSize({ width, height });
	}

	function handleNativeFrame(frameEvent: { nativeEvent: unknown }) {
		const poseFrame = parsePoseFrame(frameEvent.nativeEvent);

		if (poseFrame == null) {
			onPoseFailure?.({ reason: "unreadableEvent" });
			return;
		}

		onPoseFrame?.(poseFrame);

		if (skeletonRendering == "shown") {
			setDrawnFrame(poseFrame);
		}
	}

	function handleNativeFailure(failureEvent: { nativeEvent: unknown }) {
		const reason = parseFailureReason(failureEvent.nativeEvent);

		onPoseFailure?.({ reason });
	}

	const hasSkeleton = skeletonRendering == "shown" && drawnFrame != null;

	return (
		<View style={style} onLayout={handleLayout}>
			<NativePoseCamera
				style={styles.camera}
				isActive={isCameraRunning}
				cameraFacing={cameraFacing}
				poseModelVariant={poseSettings.poseModel}
				poseModelAssetPath={poseSettings.poseModelPath}
				poseDelegate={poseSettings.poseDelegate}
				maxPoses={poseSettings.maxPoseCount}
				frameLimit={poseFrameRate}
				callbackFps={poseFrameRate}
				previewFps={30}
				minPoseDetectionConfidence={poseSettings.minPoseDetectionConfidence}
				minPosePresenceConfidence={poseSettings.minPosePresenceConfidence}
				minTrackingConfidence={poseSettings.minTrackingConfidence}
				onLandmark={handleNativeFrame}
				onInferenceError={handleNativeFailure}
			/>
			{hasSkeleton && (
				<View style={styles.skeleton} pointerEvents="none">
					<PoseSkeleton
						poseFrame={drawnFrame}
						viewWidth={viewSize.width}
						viewHeight={viewSize.height}
						skeletonColor={skeletonColor}
						skeletonJoints={skeletonJoints}
					/>
				</View>
			)}
		</View>
	);
}

function loadNativePoseCamera() {
	try {
		return requireNativeView<NativePoseCameraProps>("ExpoMediaPipePose");
	} catch (error) {
		throw new Error(
			"This needs a development build. Expo Go cannot load the pose camera.",
			{ cause: error },
		);
	}
}

const styles = StyleSheet.create({
	camera: { flex: 1 },
	skeleton: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
});
