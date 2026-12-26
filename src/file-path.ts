export function checkFilePath(path: string): void {
	if (path == "") {
		throw new Error(describeUnreadableFile(path));
	}
}

export function describeUnreadableFile(path: string): string {
	return `Could not read a pose from ${path}.`;
}
