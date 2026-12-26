import { loadPoseModule } from "../native-module";

export type CameraPermission = "granted" | "denied";

export async function requestCameraPermission(): Promise<CameraPermission> {
	const poseModule = loadPoseModule();

	let permission: string;

	try {
		permission = await poseModule.requestCameraPermission();
	} catch (error) {
		throw new Error("The camera permission dialog failed.", { cause: error });
	}

	if (permission == "granted" || permission == "denied") {
		return permission;
	}

	throw new Error("The camera permission dialog returned an unknown status.");
}
