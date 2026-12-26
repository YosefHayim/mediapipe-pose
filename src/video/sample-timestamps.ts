export function listSampleTimestamps(
	durationMs: number,
	sampleFrameRate: number,
): number[] {
	const maxSampleCount = 1000;
	const stepMs = Math.floor(1000 / sampleFrameRate);
	const sampleCount = Math.ceil(durationMs / stepMs);

	if (sampleCount > maxSampleCount) {
		throw new Error(
			"This video would pose too many frames. Lower sampleFrameRate.",
		);
	}

	return Array.from(
		{ length: sampleCount },
		function toTimestampMs(_, sampleIndex) {
			return sampleIndex * stepMs;
		},
	);
}
