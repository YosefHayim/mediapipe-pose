import { afterEach, describe, expect, test, vi } from "vitest";
import type { PoseNativeModule } from "./pose-module";
import { readPosePhoto, readPoseVideo } from "./read-pose-file";

const phone = vi.hoisted(function createPhoneWithoutPoseModule() {
	const installed: { poseModule: PoseNativeModule | null } = {
		poseModule: null,
	};

	return installed;
});

vi.mock("expo", function mockExpo() {
	function requireNativeModule() {
		if (phone.poseModule == null) {
			throw new Error("native missing");
		}

		return phone.poseModule;
	}

	return { requireNativeModule };
});

afterEach(function removePoseModule() {
	phone.poseModule = null;
});

function readPosePhotoTests() {
	test("a missing photo fails with its path", rejectsAnEmptyPhoto);
	test(
		"an unknown model tells the app which models it can run",
		rejectsAnUnknownModel,
	);
	test(
		"reading a photo outside a development build says Expo Go cannot load it",
		needsADevelopmentBuild,
	);
}

function readPoseVideoTests() {
	test(
		"a video frame rate outside 1 to 60 fails before the file opens",
		rejectsABadSampleRate,
	);
	test("a short video can be read right after a too-long video was refused", async function readsTheNextVideo() {
		const tenMinutesMs = 600_000;
		const oneSecondMs = 1000;

		phone.poseModule = createOneVideoAtATimeModule([tenMinutesMs, oneSecondMs]);

		await expect(readPoseVideo({ path: "long.mp4" })).rejects.toThrow(
			"This video would pose too many frames. Lower sampleFrameRate.",
		);

		const shortVideoFrames = await readPoseVideo({ path: "short.mp4" });

		expect(shortVideoFrames).toHaveLength(5);
	});
}

describe("readPosePhoto", readPosePhotoTests);
describe("readPoseVideo", readPoseVideoTests);

async function rejectsAnEmptyPhoto() {
	await expect(readEmptyPhoto()).rejects.toThrow(
		"Could not read a pose from .",
	);
}

function readEmptyPhoto() {
	return readPosePhoto({ path: "" });
}

async function rejectsAnUnknownModel() {
	await expect(readTinyModel()).rejects.toThrow(
		'Unknown pose model. Use "lite", "full", or "heavy".',
	);
}

function readTinyModel() {
	return readPosePhoto({ path: "pose.jpg", poseModel: "tiny" });
}

async function needsADevelopmentBuild() {
	await expect(readPhotoWithoutNative()).rejects.toThrow(
		"This needs a development build. Expo Go cannot load the pose camera.",
	);
}

function readPhotoWithoutNative() {
	return readPosePhoto({ path: "pose.jpg" });
}

async function rejectsABadSampleRate() {
	await expect(readVideoTooFast()).rejects.toThrow(
		"Frame rate must be a whole number from 1 to 60.",
	);
}

function readVideoTooFast() {
	return readPoseVideo({ path: "pose.mp4", sampleFrameRate: 0 });
}

function createOneVideoAtATimeModule(
	videoDurationsMs: number[],
): PoseNativeModule {
	let isVideoOpen = false;

	return {
		async analyzePoseImage() {
			throw new Error("This phone only reads videos.");
		},
		async openPoseVideo() {
			if (isVideoOpen) {
				throw new Error("Close the active video analysis first.");
			}

			isVideoOpen = true;

			return { id: "video", durationMs: videoDurationsMs.shift() };
		},
		async readPoseVideoFrame(_id, timestampMs) {
			return {
				timestampMs,
				detection: {
					landmarks: [],
					worldLandmarks: [],
					imageSize: { width: 100, height: 100 },
				},
			};
		},
		async closePoseVideo() {
			isVideoOpen = false;
		},
		async requestCameraPermission() {
			return "granted";
		},
	};
}
