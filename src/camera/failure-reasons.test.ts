import { describe, expect, test } from "vitest";
import { parseFailureReason } from "./failure-reasons";

describe("parseFailureReason", function failureReasonTests() {
	test("a model that can't load is reported as modelLoad", function namesTheModelFailure() {
		expect(parseFailureReason({ code: "modelInitialization" })).toBe(
			"modelLoad",
		);
	});

	test("a missing camera permission reaches the app by name", function namesThePermissionFailure() {
		expect(parseFailureReason({ code: "cameraPermission" })).toBe(
			"cameraPermission",
		);
	});

	test("a failure nobody knows is unreadable, not hidden", function namesAnUnknownFailure() {
		expect(parseFailureReason({ code: "somethingNew" })).toBe(
			"unreadableEvent",
		);
		expect(parseFailureReason(null)).toBe("unreadableEvent");
	});
});
