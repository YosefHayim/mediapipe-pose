export function isNativeObject(
	nativeValue: unknown,
): nativeValue is Record<string, unknown> {
	return (
		typeof nativeValue == "object" &&
		nativeValue != null &&
		Array.isArray(nativeValue) == false
	);
}

export function parseNativeNumber(nativeValue: unknown): number | null {
	if (typeof nativeValue == "number" && Number.isFinite(nativeValue)) {
		return nativeValue;
	}

	return null;
}
