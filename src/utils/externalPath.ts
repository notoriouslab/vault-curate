/**
 * 045: Obsidian desktop can open files outside the vault. It gives them a
 * real TFile whose path starts with "file:", fires vault events for them and
 * returns them from getAbstractFileByPath, so only the path tells them apart.
 */
export function isExternalPath(path: string): boolean {
    return path.startsWith("file:");
}
