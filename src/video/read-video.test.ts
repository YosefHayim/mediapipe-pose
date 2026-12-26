import { afterEach, describe, expect, test, vi } from "vitest";
import type { PoseNativeModule } from "../native-module";
import { readPoseVideo } from "./read-video";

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

describe("readPoseVideo", function readPoseVideoTests() {
	test("a video frame rate outside 1 to 60 fails before the file opens", async function rejectsABadSampleRate() {
		await expect(
			readPoseVideo({ path: "pose.mp4", sampleFrameRate: 0 }),
		).rejects.toThrow("Frame rate must be a whole number from 1 to 60.");
	});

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
});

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
