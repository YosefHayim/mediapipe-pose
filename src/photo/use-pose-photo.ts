import { useState } from "react";
import type { PoseFrame } from "../landmarks/pose-frame";
import { type PosePhotoRequest, readPosePhoto } from "./read-photo";

export interface PosePhotoRead {
	frame: PoseFrame | null;
	failure: string | null;
	read: (photo: PosePhotoRequest) => Promise<void>;
}

export function usePosePhoto(): PosePhotoRead {
	const [frame, setFrame] = useState<PoseFrame | null>(null);
	const [failure, setFailure] = useState<string | null>(null);

	async function read(photo: PosePhotoRequest) {
		try {
			const poseFrame = await readPosePhoto(photo);

			setFrame(poseFrame);
			setFailure(null);
		} catch (error) {
			setFrame(null);

			if (!(error instanceof Error)) {
				throw error;
			}

			setFailure(error.message);
		}
	}

	return { frame, failure, read };
}
