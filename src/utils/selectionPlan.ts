// 044: rules for the file-explorer multi-select menu (`files-menu`).
// Pure: no Obsidian imports; main.ts maps TAbstractFile[] into SelectedEntry[].

/** Most notes the description and Canvas actions take at once (decided
 *  2026-12-08). Same value as RESULTS_CANVAS_CAP but an independent rule. */
export const SELECTION_CAP = 12;

export interface SelectedEntry {
    path: string;
    isFile: boolean;
    extension: string;
}

export interface SelectionPlan {
    /** Markdown note paths, sorted so the same selection always plans the same way. */
    notes: string[];
    /** Folders and non-markdown files dropped from the selection. */
    skipped: number;
    /** Exactly two notes: offer the semantic path between them. */
    showPath: boolean;
    /** Two or more notes: offer the path, MOC and Canvas actions. */
    showMulti: boolean;
    /** More notes than SELECTION_CAP. */
    overCap: boolean;
}

export function planSelection(entries: SelectedEntry[]): SelectionPlan {
    const notes = entries
        .filter((e) => e.isFile && e.extension === "md")
        .map((e) => e.path)
        .sort((a, b) => a.localeCompare(b));
    return {
        notes,
        skipped: entries.length - notes.length,
        showPath: notes.length === 2,
        showMulti: notes.length >= 2,
        overCap: notes.length > SELECTION_CAP,
    };
}

export interface DescriptionTargets {
    /** Notes to regenerate, each with the description seen now ("" for none),
     *  so the write-time check keeps any hand edit made meanwhile. */
    targets: { path: string; expected: string }[];
    /** Targets whose current description is non-blank text and will be replaced. */
    overwriteCount: number;
    /** Notes whose description is a number, list or object: left alone so
     *  structured data is never overwritten. */
    skippedNonString: number;
}

export function classifyDescriptionTargets(
    items: { path: string; description: unknown }[],
): DescriptionTargets {
    const targets: { path: string; expected: string }[] = [];
    let overwriteCount = 0;
    let skippedNonString = 0;
    for (const { path, description } of items) {
        if (description === undefined || description === null) {
            targets.push({ path, expected: "" });
        } else if (typeof description === "string") {
            targets.push({ path, expected: description });
            if (description.trim().length > 0) overwriteCount++;
        } else {
            skippedNonString++;
        }
    }
    return { targets, overwriteCount, skippedNonString };
}
