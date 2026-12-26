import { useState } from "react";
import type { PoseFrame } from "../landmarks/pose-frame";
import { type PoseVideoRequest, readPoseVideo } from "./read-video";

export interface PoseVideoRead {
	frames: PoseFrame[];
	shownFrameIndex: number;
	shownFrame: PoseFrame | null;
	failure: string | null;
	read: (video: PoseVideoRequest) => Promise<void>;
	chooseShownFrame: (frameIndex: number) => void;
}

export function usePoseVideo(): PoseVideoRead {
	const [frames, setFrames] = useState<PoseFrame[]>([]);
	const [shownFrameIndex, setShownFrameIndex] = useState(0);
	const [failure, setFailure] = useState<string | null>(null);

	async function read(video: PoseVideoRequest) {
		try {
			const poseFrames = await readPoseVideo(video);

			setFrames(poseFrames);
			setShownFrameIndex(0);
			setFailure(null);
		} catch (error) {
			setFrames([]);
			setShownFrameIndex(0);

			if (!(error instanceof Error)) {
				throw error;
			}

			setFailure(error.message);
		}
	}

	function chooseShownFrame(frameIndex: number) {
		if (frames[frameIndex] == null) {
			throw new Error("That video frame is not in the sample.");
		}

		setShownFrameIndex(frameIndex);
	}

	return {
		frames,
		shownFrameIndex,
		shownFrame: frames[shownFrameIndex] ?? null,
		failure,
		read,
		chooseShownFrame,
	};
}
