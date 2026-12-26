export type PoseModel = "lite" | "full" | "heavy";

export type PoseDelegate = "gpu" | "cpu";

export interface PoseSettings {
	poseModel: PoseModel;
	poseDelegate: PoseDelegate;
	maxPoseCount: number;
	minPoseDetectionConfidence: number;
	minPosePresenceConfidence: number;
	minTrackingConfidence: number;
	poseModelPath: string | null;
}

export interface PoseSettingsRequest {
	poseModel?: string;
	poseDelegate?: string;
	maxPoseCount?: number;
	minPoseDetectionConfidence?: number;
	minPosePresenceConfidence?: number;
	minTrackingConfidence?: number;
	poseModelPath?: string | null;
}

export interface NativePoseImageSettings {
	personMaskEnabled: false;
	maskMaxDimension: 256;
	maxPoses: number;
	modelVariant: PoseModel;
	modelPath: string | null;
	maxImageDimension: 2048;
	minPoseDetectionConfidence: number;
	minPosePresenceConfidence: number;
	poseDelegate: PoseDelegate;
}

export const DEFAULT_SETTINGS = {
	poseModel: "full",
	poseModelPath: null,
	poseDelegate: "gpu",
	maxPoseCount: 1,
	minPoseDetectionConfidence: 0.5,
	minPosePresenceConfidence: 0.5,
	minTrackingConfidence: 0.5,
	isCameraRunning: true,
	cameraFacing: "front",
	poseFrameRate: 30,
	sampleFrameRate: 5,
	skeletonRendering: "shown",
	skeletonColor: "#38bdf8",
	skeletonJoints: [],
} as const;

export function createPoseSettings(request: PoseSettingsRequest): PoseSettings {
	const poseModel = checkPoseModel(
		request.poseModel ?? DEFAULT_SETTINGS.poseModel,
	);
	const poseDelegate = checkPoseDelegate(
		request.poseDelegate ?? DEFAULT_SETTINGS.poseDelegate,
	);

	const maxPoseCount = request.maxPoseCount ?? DEFAULT_SETTINGS.maxPoseCount;
	checkMaxPoseCount(maxPoseCount);

	const minPoseDetectionConfidence =
		request.minPoseDetectionConfidence ??
		DEFAULT_SETTINGS.minPoseDetectionConfidence;
	checkConfidence(minPoseDetectionConfidence, "minPoseDetectionConfidence");

	const minPosePresenceConfidence =
		request.minPosePresenceConfidence ??
		DEFAULT_SETTINGS.minPosePresenceConfidence;
	checkConfidence(minPosePresenceConfidence, "minPosePresenceConfidence");

	const minTrackingConfidence =
		request.minTrackingConfidence ?? DEFAULT_SETTINGS.minTrackingConfidence;
	checkConfidence(minTrackingConfidence, "minTrackingConfidence");

	const poseModelPath = request.poseModelPath ?? DEFAULT_SETTINGS.poseModelPath;

	if (poseModelPath == "") {
		throw new Error("Pose model path must be a local file path.");
	}

	return {
		poseModel,
		poseDelegate,
		maxPoseCount,
		minPoseDetectionConfidence,
		minPosePresenceConfidence,
		minTrackingConfidence,
		poseModelPath,
	};
}

export function checkFrameRate(frameRate: number): void {
	const isWhole = Number.isInteger(frameRate);

	if (isWhole == false || frameRate < 1 || frameRate > 60) {
		throw new Error("Frame rate must be a whole number from 1 to 60.");
	}
}

export function createNativePoseImageSettings(
	poseSettings: PoseSettings,
): NativePoseImageSettings {
	return {
		personMaskEnabled: false,
		maskMaxDimension: 256,
		maxPoses: poseSettings.maxPoseCount,
		modelVariant: poseSettings.poseModel,
		modelPath: poseSettings.poseModelPath,
		maxImageDimension: 2048,
		minPoseDetectionConfidence: poseSettings.minPoseDetectionConfidence,
		minPosePresenceConfidence: poseSettings.minPosePresenceConfidence,
		poseDelegate: poseSettings.poseDelegate,
	};
}

function checkPoseModel(poseModel: string): PoseModel {
	if (poseModel == "lite" || poseModel == "full" || poseModel == "heavy") {
		return poseModel;
	}

	throw new Error('Unknown pose model. Use "lite", "full", or "heavy".');
}

function checkPoseDelegate(poseDelegate: string): PoseDelegate {
	if (poseDelegate == "gpu" || poseDelegate == "cpu") {
		return poseDelegate;
	}

	throw new Error('Unknown pose delegate. Use "gpu" or "cpu".');
}

function checkMaxPoseCount(maxPoseCount: number) {
	const isWhole = Number.isInteger(maxPoseCount);

	if (isWhole == false || maxPoseCount < 1 || maxPoseCount > 6) {
		throw new Error("maxPoseCount must be a whole number from 1 to 6.");
	}
}

function checkConfidence(confidence: number, settingName: string) {
	const isNumber = Number.isFinite(confidence);

	if (isNumber == false || confidence < 0 || confidence > 1) {
		throw new Error(`${settingName} must be between 0 and 1.`);
	}
}
