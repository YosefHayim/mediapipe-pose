import { isNativeObject, parseNativeNumber } from "../native-values";
import { LANDMARK_NAMES } from "./names";
import type {
	CameraFacing,
	LandmarkPoint,
	NamedLandmarks,
	NamedPose,
	PoseFrame,
	ViewSize,
} from "./pose-frame";

interface DetectedPeople extends NamedPose {
	poses: NamedPose[];
}

export function parsePoseFrame(nativeEvent: unknown): PoseFrame | null {
	if (isNativeObject(nativeEvent) == false) {
		return null;
	}

	const videoDetection = nativeEvent["detection"];

	if (isNativeObject(videoDetection)) {
		return parseVideoFrame(nativeEvent, videoDetection);
	}

	const cameraDetails = nativeEvent["additionalData"];

	if (isNativeObject(cameraDetails)) {
		return parseCameraFrame(nativeEvent, cameraDetails);
	}

	const photoTimestampMs = 0;

	return parseFileFrame(nativeEvent, photoTimestampMs);
}

function parseVideoFrame(
	videoStep: Record<string, unknown>,
	detection: Record<string, unknown>,
): PoseFrame | null {
	const timestampMs = parseNativeNumber(videoStep["timestampMs"]);

	if (timestampMs == null) {
		return null;
	}

	return parseFileFrame(detection, timestampMs);
}

function parseFileFrame(
	detection: Record<string, unknown>,
	timestampMs: number,
): PoseFrame | null {
	const image = parseImageSize(detection["imageSize"]);
	const people = parsePeople(detection);

	if (image == null || people == null) {
		return null;
	}

	return {
		...people,
		timestampMs,
		imageWidth: image.width,
		imageHeight: image.height,
		cameraFacing: null,
	};
}

function parseCameraFrame(
	detection: Record<string, unknown>,
	cameraDetails: Record<string, unknown>,
): PoseFrame | null {
	const timestampMs = parseNativeNumber(cameraDetails["receivedAtMs"]);
	const image = parseImageSize(cameraDetails);
	const people = parsePeople(detection);

	if (timestampMs == null || image == null || people == null) {
		return null;
	}

	return {
		...people,
		timestampMs,
		imageWidth: image.width,
		imageHeight: image.height,
		cameraFacing: parseCameraFacing(cameraDetails["cameraFacing"]),
	};
}

function parsePeople(
	detection: Record<string, unknown>,
): DetectedPeople | null {
	const firstPerson = parseNamedPose(detection);

	if (firstPerson == null) {
		return null;
	}

	const nativePoses = detection["poses"];

	if (Array.isArray(nativePoses) == false) {
		return { ...firstPerson, poses: [firstPerson] };
	}

	const poses: NamedPose[] = [];

	for (const nativePose of nativePoses) {
		const pose = parseNamedPose(nativePose);

		if (pose == null) {
			return null;
		}

		poses.push(pose);
	}

	return { ...firstPerson, poses };
}

function parseNamedPose(nativePose: unknown): NamedPose | null {
	if (isNativeObject(nativePose) == false) {
		return null;
	}

	const landmarks = parseNamedLandmarks(nativePose["landmarks"]);
	const worldLandmarks = parseNamedLandmarks(nativePose["worldLandmarks"]);

	if (landmarks == null || worldLandmarks == null) {
		return null;
	}

	return { landmarks, worldLandmarks };
}

function parseNamedLandmarks(nativePoints: unknown): NamedLandmarks | null {
	if (Array.isArray(nativePoints) == false) {
		return null;
	}

	const landmarks: Partial<NamedLandmarks> = {};

	for (const [index, landmarkName] of LANDMARK_NAMES.entries()) {
		landmarks[landmarkName] = parseLandmarkPoint(nativePoints[index]);
	}

	// The loop fills every name, but TypeScript can't see that.
	return landmarks as NamedLandmarks;
}

function parseLandmarkPoint(nativePoint: unknown): LandmarkPoint | null {
	if (isNativeObject(nativePoint) == false) {
		return null;
	}

	const x = parseNativeNumber(nativePoint["x"]);
	const y = parseNativeNumber(nativePoint["y"]);
	const z = parseNativeNumber(nativePoint["z"]);

	if (x == null || y == null || z == null) {
		return null;
	}

	const visibility = parseConfidence(nativePoint["visibility"]);
	const presence = parseConfidence(nativePoint["presence"]);

	if (visibility == null || presence == null) {
		return null;
	}

	return { x, y, z, visibility, presence };
}

function parseConfidence(nativeConfidence: unknown): number | null {
	const confidence = parseNativeNumber(nativeConfidence);

	if (confidence == null || confidence < 0 || confidence > 1) {
		return null;
	}

	return confidence;
}

function parseCameraFacing(nativeFacing: unknown): CameraFacing | null {
	if (nativeFacing == "front") {
		return "front";
	}

	if (nativeFacing == "back") {
		return "back";
	}

	return null;
}

function parseImageSize(nativeSize: unknown): ViewSize | null {
	if (isNativeObject(nativeSize) == false) {
		return null;
	}

	const width = parseNativeNumber(nativeSize["width"]);
	const height = parseNativeNumber(nativeSize["height"]);

	if (width == null || height == null || width <= 0 || height <= 0) {
		return null;
	}

	return { width, height };
}
