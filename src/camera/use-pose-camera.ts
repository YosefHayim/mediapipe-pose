import { useState } from "react";
import type { CameraFacing, PoseFrame } from "../landmarks/pose-frame";
import {
	DEFAULT_SETTINGS,
	type PoseDelegate,
	type PoseModel,
} from "../settings";
import type {
	SkeletonJointChoice,
	SkeletonRendering,
} from "../skeleton/joint-choices";
import type { PoseFailure } from "./failure-reasons";
import {
	type CameraPermission,
	requestCameraPermission,
} from "./request-permission";

export interface PoseCameraRequest {
	isCameraRunning?: boolean;
	cameraFacing?: CameraFacing;
	poseModel?: PoseModel;
	poseModelPath?: string | null;
	poseDelegate?: PoseDelegate;
	maxPoseCount?: number;
	poseFrameRate?: number;
	minPoseDetectionConfidence?: number;
	minPosePresenceConfidence?: number;
	minTrackingConfidence?: number;
	skeletonRendering?: SkeletonRendering;
	skeletonColor?: string;
	skeletonJoints?: readonly SkeletonJointChoice[];
}

export interface PoseCamera extends Required<PoseCameraRequest> {
	permission: "unknown" | CameraPermission;
	frame: PoseFrame | null;
	failure: PoseFailure | null;
	askForCamera: () => Promise<void>;
	handlePoseFrame: (poseFrame: PoseFrame) => void;
	handlePoseFailure: (failure: PoseFailure) => void;
}

export function usePoseCamera(chosen: PoseCameraRequest = {}): PoseCamera {
	const [permission, setPermission] =
		useState<PoseCamera["permission"]>("unknown");
	const [frame, setFrame] = useState<PoseFrame | null>(null);
	const [failure, setFailure] = useState<PoseFailure | null>(null);

	async function askForCamera() {
		try {
			const nextPermission = await requestCameraPermission();

			setPermission(nextPermission);
			setFailure(null);
		} catch (error) {
			setFailure({ reason: "cameraPermission" });
			console.error({ error });
		}
	}

	function handlePoseFrame(nextFrame: PoseFrame) {
		setFrame(nextFrame);
		setFailure(null);
	}

	function handlePoseFailure(nextFailure: PoseFailure) {
		setFailure(nextFailure);
	}

	return {
		permission,
		frame,
		failure,
		askForCamera,
		handlePoseFrame,
		handlePoseFailure,
		isCameraRunning: chosen.isCameraRunning ?? DEFAULT_SETTINGS.isCameraRunning,
		cameraFacing: chosen.cameraFacing ?? DEFAULT_SETTINGS.cameraFacing,
		poseModel: chosen.poseModel ?? DEFAULT_SETTINGS.poseModel,
		poseModelPath: chosen.poseModelPath ?? DEFAULT_SETTINGS.poseModelPath,
		poseDelegate: chosen.poseDelegate ?? DEFAULT_SETTINGS.poseDelegate,
		maxPoseCount: chosen.maxPoseCount ?? DEFAULT_SETTINGS.maxPoseCount,
		poseFrameRate: chosen.poseFrameRate ?? DEFAULT_SETTINGS.poseFrameRate,
		minPoseDetectionConfidence:
			chosen.minPoseDetectionConfidence ??
			DEFAULT_SETTINGS.minPoseDetectionConfidence,
		minPosePresenceConfidence:
			chosen.minPosePresenceConfidence ??
			DEFAULT_SETTINGS.minPosePresenceConfidence,
		minTrackingConfidence:
			chosen.minTrackingConfidence ?? DEFAULT_SETTINGS.minTrackingConfidence,
		skeletonRendering:
			chosen.skeletonRendering ?? DEFAULT_SETTINGS.skeletonRendering,
		skeletonColor: chosen.skeletonColor ?? DEFAULT_SETTINGS.skeletonColor,
		skeletonJoints: chosen.skeletonJoints ?? DEFAULT_SETTINGS.skeletonJoints,
	};
}
