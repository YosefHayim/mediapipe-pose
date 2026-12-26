import { describe, expect, test } from "vitest";
import { createPoseSettings } from "./settings";

describe("createPoseSettings", function poseSettingsTests() {
	test("an app that chooses nothing gets the full model, on the GPU, for one person", function usesTheDefaults() {
		expect(createPoseSettings({})).toEqual({
			poseModel: "full",
			poseDelegate: "gpu",
			maxPoseCount: 1,
			minPoseDetectionConfidence: 0.5,
			minPosePresenceConfidence: 0.5,
			minTrackingConfidence: 0.5,
			poseModelPath: null,
		});
	});

	test("one to six people can be found at once", function limitsThePeople() {
		expect(createPoseSettings({ maxPoseCount: 1 }).maxPoseCount).toBe(1);
		expect(createPoseSettings({ maxPoseCount: 6 }).maxPoseCount).toBe(6);

		for (const refusedCount of [0, 7, 1.5]) {
			expect(function askForRefusedCount() {
				createPoseSettings({ maxPoseCount: refusedCount });
			}).toThrow("maxPoseCount must be a whole number from 1 to 6.");
		}
	});

	test.each([
		"minPoseDetectionConfidence",
		"minPosePresenceConfidence",
		"minTrackingConfidence",
	] as const)("%s goes from 0 to 1", function limitsTheConfidence(settingName) {
		expect(createPoseSettings({ [settingName]: 0 })[settingName]).toBe(0);
		expect(createPoseSettings({ [settingName]: 1 })[settingName]).toBe(1);

		for (const refusedConfidence of [-0.1, 1.1, Number.NaN]) {
			expect(function askForRefusedConfidence() {
				createPoseSettings({ [settingName]: refusedConfidence });
			}).toThrow(`${settingName} must be between 0 and 1.`);
		}
	});

	test("an unknown processor tells the app which ones work", function refusesAnUnknownDelegate() {
		expect(function askForUnknownDelegate() {
			createPoseSettings({ poseDelegate: "npu" });
		}).toThrow('Unknown pose delegate. Use "gpu" or "cpu".');
	});

	test("an empty custom model path is refused", function refusesAnEmptyModelPath() {
		expect(function askForEmptyModelPath() {
			createPoseSettings({ poseModelPath: "" });
		}).toThrow("Pose model path must be a local file path.");
	});
});
