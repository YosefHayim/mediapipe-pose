import { LANDMARK_NAMES, type LandmarkName } from "../landmarks/names";
import { type PoseFrame, placeLandmarkInView } from "../landmarks/pose-frame";
import {
	checkSkeletonJoints,
	findJointLook,
	type SkeletonJointChoice,
} from "./joint-choices";

const POSE_CONNECTIONS: readonly (readonly [LandmarkName, LandmarkName])[] = [
	["nose", "leftEyeInner"],
	["leftEyeInner", "leftEye"],
	["leftEye", "leftEyeOuter"],
	["leftEyeOuter", "leftEar"],
	["nose", "rightEyeInner"],
	["rightEyeInner", "rightEye"],
	["rightEye", "rightEyeOuter"],
	["rightEyeOuter", "rightEar"],
	["mouthLeft", "mouthRight"],
	["leftShoulder", "rightShoulder"],
	["leftShoulder", "leftElbow"],
	["leftElbow", "leftWrist"],
	["leftWrist", "leftPinky"],
	["leftWrist", "leftIndex"],
	["leftWrist", "leftThumb"],
	["leftPinky", "leftIndex"],
	["rightShoulder", "rightElbow"],
	["rightElbow", "rightWrist"],
	["rightWrist", "rightPinky"],
	["rightWrist", "rightIndex"],
	["rightWrist", "rightThumb"],
	["rightPinky", "rightIndex"],
	["leftShoulder", "leftHip"],
	["rightShoulder", "rightHip"],
	["leftHip", "rightHip"],
	["leftHip", "leftKnee"],
	["leftKnee", "leftAnkle"],
	["leftAnkle", "leftHeel"],
	["leftHeel", "leftFootIndex"],
	["leftAnkle", "leftFootIndex"],
	["rightHip", "rightKnee"],
	["rightKnee", "rightAnkle"],
	["rightAnkle", "rightHeel"],
	["rightHeel", "rightFootIndex"],
	["rightAnkle", "rightFootIndex"],
];

interface PoseBoneLine {
	name: string;
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	color: string;
}

interface PoseBoneJoint {
	name: LandmarkName;
	x: number;
	y: number;
	color: string;
}

interface PoseDrawing {
	poseFrame: PoseFrame;
	viewWidth: number;
	viewHeight: number;
	skeletonColor: string;
	skeletonJoints: readonly SkeletonJointChoice[];
}

export interface PoseBones {
	lines: PoseBoneLine[];
	joints: PoseBoneJoint[];
}

export function listPoseBones(drawing: PoseDrawing): PoseBones {
	checkSkeletonJoints(drawing.skeletonJoints);

	const drawnJoints = new Map<LandmarkName, PoseBoneJoint>();

	for (const landmarkName of LANDMARK_NAMES) {
		const joint = placeJoint(landmarkName, drawing);

		if (joint != null) {
			drawnJoints.set(landmarkName, joint);
		}
	}

	const lines: PoseBoneLine[] = [];

	for (const [startName, endName] of POSE_CONNECTIONS) {
		const start = drawnJoints.get(startName);
		const end = drawnJoints.get(endName);

		if (start != null && end != null) {
			lines.push({
				name: `${startName}:${endName}`,
				x1: start.x,
				y1: start.y,
				x2: end.x,
				y2: end.y,
				color: start.color,
			});
		}
	}

	return { lines, joints: [...drawnJoints.values()] };
}

function placeJoint(
	landmarkName: LandmarkName,
	drawing: PoseDrawing,
): PoseBoneJoint | null {
	const minimumDrawnVisibility = 0.5;
	const point = drawing.poseFrame.landmarks[landmarkName];

	if (point == null || point.visibility < minimumDrawnVisibility) {
		return null;
	}

	const look = findJointLook(
		landmarkName,
		drawing.skeletonJoints,
		drawing.skeletonColor,
	);

	if (look.shown == "hidden") {
		return null;
	}

	const image = {
		width: drawing.poseFrame.imageWidth,
		height: drawing.poseFrame.imageHeight,
	};
	const view = { width: drawing.viewWidth, height: drawing.viewHeight };
	const placed = placeLandmarkInView(point, image, view);

	return { name: landmarkName, x: placed.x, y: placed.y, color: look.color };
}
