import { describe, expect, test, vi } from "vitest";
import { readPosePhoto } from "./read-photo";

vi.mock("expo", function mockExpo() {
	function requireNativeModule() {
		throw new Error("native missing");
	}

	return { requireNativeModule };
});

describe("readPosePhoto", function readPosePhotoTests() {
	test("a missing photo fails with its path", async function rejectsAnEmptyPhoto() {
		await expect(readPosePhoto({ path: "" })).rejects.toThrow(
			"Could not read a pose from .",
		);
	});

	test("an unknown model tells the app which models it can run", async function rejectsAnUnknownModel() {
		await expect(
			readPosePhoto({ path: "pose.jpg", poseModel: "tiny" }),
		).rejects.toThrow('Unknown pose model. Use "lite", "full", or "heavy".');
	});

	test("reading a photo outside a development build says Expo Go cannot load it", async function needsADevelopmentBuild() {
		await expect(readPosePhoto({ path: "pose.jpg" })).rejects.toThrow(
			"This needs a development build. Expo Go cannot load the pose camera.",
		);
	});
});
