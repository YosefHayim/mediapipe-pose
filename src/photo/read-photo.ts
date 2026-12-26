import { checkFilePath, describeUnreadableFile } from "../file-path";
import { parsePoseFrame } from "../landmarks/parse-pose-frame";
import type { PoseFrame } from "../landmarks/pose-frame";
import { loadPoseModule } from "../native-module";
import {
	createNativePoseImageSettings,
	createPoseSettings,
	type PoseSettingsRequest,
} from "../settings";

export interface PosePhotoRequest extends PoseSettingsRequest {
	path: string;
}

export async function readPosePhoto(
	photo: PosePhotoRequest,
): Promise<PoseFrame> {
	checkFilePath(photo.path);

	const poseSettings = createPoseSettings(photo);
	const nativeSettings = createNativePoseImageSettings(poseSettings);
	const poseModule = loadPoseModule();

	let nativePhoto: unknown;

	try {
		nativePhoto = await poseModule.analyzePoseImage(photo.path, nativeSettings);
	} catch (error) {
		throw new Error(describeUnreadableFile(photo.path), { cause: error });
	}

	const poseFrame = parsePoseFrame(nativePhoto);

	if (poseFrame == null) {
		throw new Error(describeUnreadableFile(photo.path));
	}

	return poseFrame;
}
