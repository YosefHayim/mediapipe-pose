import type { ReactElement } from "react";
import { Circle, Line, Svg } from "react-native-svg";
import type { PoseFrame } from "../landmarks/pose-frame";
import { DEFAULT_SETTINGS } from "../settings";
import { listPoseBones } from "./bones";
import type { SkeletonJointChoice } from "./joint-choices";

export interface PoseSkeletonProps {
	poseFrame: PoseFrame;
	viewWidth: number;
	viewHeight: number;
	skeletonColor?: string;
	skeletonJoints?: readonly SkeletonJointChoice[];
}

export function PoseSkeleton({
	poseFrame,
	viewWidth,
	viewHeight,
	skeletonColor = DEFAULT_SETTINGS.skeletonColor,
	skeletonJoints = DEFAULT_SETTINGS.skeletonJoints,
}: PoseSkeletonProps): ReactElement | null {
	if (viewWidth <= 0 || viewHeight <= 0) {
		return null;
	}

	const bones = listPoseBones({
		poseFrame,
		viewWidth,
		viewHeight,
		skeletonColor,
		skeletonJoints,
	});

	return (
		<Svg
			width={viewWidth}
			height={viewHeight}
			pointerEvents="none"
			accessible={false}
		>
			{bones.lines.map(function showBoneLine(line) {
				return (
					<Line
						key={line.name}
						x1={line.x1}
						y1={line.y1}
						x2={line.x2}
						y2={line.y2}
						stroke={line.color}
						strokeWidth={3}
						strokeLinecap="round"
					/>
				);
			})}
			{bones.joints.map(function showBoneJoint(joint) {
				return (
					<Circle
						key={joint.name}
						cx={joint.x}
						cy={joint.y}
						r={4}
						fill={joint.color}
					/>
				);
			})}
		</Svg>
	);
}
