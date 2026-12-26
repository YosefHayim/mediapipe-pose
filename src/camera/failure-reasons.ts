import { isNativeObject } from "../native-values";

export type PoseFailureReason =
	| "cameraPermission"
	| "modelLoad"
	| "cameraRuntime"
	| "cameraConfiguration"
	| "inferenceRuntime"
	| "nativeViewInitialization"
	| "unreadableEvent";

export interface PoseFailure {
	reason: PoseFailureReason;
}

export function parseFailureReason(nativeEvent: unknown): PoseFailureReason {
	if (isNativeObject(nativeEvent) == false) {
		return "unreadableEvent";
	}

	const failureCode = nativeEvent["code"];

	switch (failureCode) {
		case "modelInitialization":
			return "modelLoad";
		case "cameraPermission":
		case "cameraRuntime":
		case "cameraConfiguration":
		case "inferenceRuntime":
		case "nativeViewInitialization":
			return failureCode;
		default:
			return "unreadableEvent";
	}
}
