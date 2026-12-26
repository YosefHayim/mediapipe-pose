import { checkFilePath, describeUnreadableFile } from "../file-path";
import { parsePoseFrame } from "../landmarks/parse-pose-frame";
import type { PoseFrame } from "../landmarks/pose-frame";
import { loadPoseModule, type PoseNativeModule } from "../native-module";
import { isNativeObject, parseNativeNumber } from "../native-values";
import type { PosePhotoRequest } from "../photo/read-photo";
import {
	checkFrameRate,
	createNativePoseImageSettings,
	createPoseSettings,
	DEFAULT_SETTINGS,
	type PoseSettings,
} from "../settings";
import { listSampleTimestamps } from "./sample-timestamps";

export interface PoseVideoRequest extends PosePhotoRequest {
	sampleFrameRate?: number;
}

interface OpenVideo {
	poseModule: PoseNativeModule;
	path: string;
	id: string;
	durationMs: number;
}

export async function readPoseVideo(
	video: PoseVideoRequest,
): Promise<PoseFrame[]> {
	checkFilePath(video.path);

	const poseSettings = createPoseSettings(video);
	const sampleFrameRate =
		video.sampleFrameRate ?? DEFAULT_SETTINGS.sampleFrameRate;
	checkFrameRate(sampleFrameRate);

	const openVideo = await openPoseVideo(video.path, poseSettings);
	const poseFrames: PoseFrame[] = [];

	try {
		const timestamps = listSampleTimestamps(
			openVideo.durationMs,
			sampleFrameRate,
		);

		for (const timestampMs of timestamps) {
			const poseFrame = await readVideoFrame(openVideo, timestampMs);

			poseFrames.push(poseFrame);
		}
	} catch (error) {
		await closeAfterFailure(openVideo, error);
	}

	try {
		await openVideo.poseModule.closePoseVideo(openVideo.id);
	} catch (error) {
		throw new Error(describeUnreadableFile(video.path), { cause: error });
	}

	return poseFrames;
}

async function openPoseVideo(
	path: string,
	poseSettings: PoseSettings,
): Promise<OpenVideo> {
	const poseModule = loadPoseModule();
	const nativeSettings = createNativePoseImageSettings(poseSettings);

	let nativeVideo: unknown;

	try {
		nativeVideo = await poseModule.openPoseVideo(
			path,
			nativeSettings,
			poseSettings.minTrackingConfidence,
		);
	} catch (error) {
		throw new Error(describeUnreadableFile(path), { cause: error });
	}

	if (isNativeObject(nativeVideo) == false) {
		throw new Error(describeUnreadableFile(path));
	}

	const id = nativeVideo["id"];
	const durationMs = parseNativeNumber(nativeVideo["durationMs"]);

	if (typeof id != "string" || id == "") {
		throw new Error(describeUnreadableFile(path));
	}

	if (durationMs == null || durationMs <= 0) {
		throw new Error(describeUnreadableFile(path));
	}

	return { poseModule, path, id, durationMs };
}

async function readVideoFrame(
	openVideo: OpenVideo,
	timestampMs: number,
): Promise<PoseFrame> {
	const nativeFrame = await openVideo.poseModule.readPoseVideoFrame(
		openVideo.id,
		timestampMs,
	);
	const poseFrame = parsePoseFrame(nativeFrame);

	if (poseFrame == null) {
		throw new Error(describeUnreadableFile(openVideo.path));
	}

	return poseFrame;
}

async function closeAfterFailure(
	openVideo: OpenVideo,
	readError: unknown,
): Promise<never> {
	try {
		await openVideo.poseModule.closePoseVideo(openVideo.id);
	} catch (closeError) {
		throw new AggregateError(
			[readError, closeError],
			describeUnreadableFile(openVideo.path),
		);
	}

	if (readError instanceof Error) {
		throw readError;
	}

	throw new Error(describeUnreadableFile(openVideo.path), {
		cause: readError,
	});
}
