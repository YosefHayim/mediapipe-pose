import { LANDMARK_NAMES, type LandmarkName } from "../landmarks/names";

export type SkeletonRendering = "shown" | "hidden";

export interface SkeletonJointChoice {
	landmarkName: LandmarkName;
	shown?: SkeletonRendering;
	color?: string;
}

interface SkeletonJointLook {
	shown: SkeletonRendering;
	color: string;
}

export function checkSkeletonJoints(
	skeletonJoints: readonly SkeletonJointChoice[],
): void {
	const checkedNames = new Set<LandmarkName>();

	for (const { landmarkName, shown } of skeletonJoints) {
		if (LANDMARK_NAMES.includes(landmarkName) == false) {
			throw new Error(`Unknown landmark "${landmarkName}".`);
		}

		if (checkedNames.has(landmarkName)) {
			throw new Error(`The skeleton lists ${landmarkName} twice.`);
		}

		if (shown != null && shown != "shown" && shown != "hidden") {
			throw new Error('A skeleton joint is "shown" or "hidden".');
		}

		checkedNames.add(landmarkName);
	}
}

export function findJointLook(
	landmarkName: LandmarkName,
	skeletonJoints: readonly SkeletonJointChoice[],
	skeletonColor: string,
): SkeletonJointLook {
	const chosenJoint = skeletonJoints.find(function isSameJoint(joint) {
		return joint.landmarkName == landmarkName;
	});

	return {
		shown: chosenJoint?.shown ?? "shown",
		color: chosenJoint?.color ?? skeletonColor,
	};
}
