import type { LandmarkName } from "./names";

export interface LandmarkPoint {
	x: number;
	y: number;
	z: number;
	visibility: number;
	presence: number;
}

export type NamedLandmarks = Record<LandmarkName, LandmarkPoint | null>;

export interface NamedPose {
	landmarks: NamedLandmarks;
	worldLandmarks: NamedLandmarks;
}

export type CameraFacing = "front" | "back";

export interface PoseFrame {
	landmarks: NamedLandmarks;
	worldLandmarks: NamedLandmarks;
	poses: NamedPose[];
	timestampMs: number;
	imageWidth: number;
	imageHeight: number;
	cameraFacing: CameraFacing | null;
}

export interface ImagePoint {
	x: number;
	y: number;
}

export interface ViewSize {
	width: number;
	height: number;
}

export function pointInImage(
	point: LandmarkPoint,
	imageWidth: number,
	imageHeight: number,
): ImagePoint {
	return {
		x: point.x * imageWidth,
		y: point.y * imageHeight,
	};
}

export function placeLandmarkInView(
	point: LandmarkPoint,
	image: ViewSize,
	view: ViewSize,
): ImagePoint {
	const sides = [image.width, image.height, view.width, view.height];
	const canDrawAllSides = sides.every(function isPositive(side) {
		return Number.isFinite(side) && side > 0;
	});

	if (canDrawAllSides == false) {
		throw new RangeError(
			"Image and view dimensions must be finite and positive",
		);
	}

	const scale = Math.max(view.width / image.width, view.height / image.height);
	const drawnWidth = image.width * scale;
	const drawnHeight = image.height * scale;

	return {
		x: point.x * drawnWidth + (view.width - drawnWidth) / 2,
		y: point.y * drawnHeight + (view.height - drawnHeight) / 2,
	};
}
