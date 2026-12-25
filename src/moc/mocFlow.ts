// 044 D4: the MOC flow, moved out of SearchView so a file-explorer
// multi-selection can build a MOC without the sidebar. The sidebar passes
// its current tab's results; the selection passes the picked notes.
// Output for the sidebar is unchanged by the move (T5); the dogfood fixes
// after it (local date in names, one-line previews) apply to both. Items and the flat-MOC query are
// now fixed when the flow starts; the old flat fallback re-read the tab,
// but every fallback happened before the first await (clustering is
// synchronous and FallbackToFlatError is thrown before naming), so no UI
// event could change the tab in between and the output is the same.

import { Notice, TFile } from "obsidian";
import type { App } from "obsidian";
import type { SearchResult, VaultSearchSettings } from "../types";
import type { SQLiteStore } from "../storage/SQLiteStore";
import { formatLocalDateTime, getContentPreview, toWikilink } from "../utils";
import { classifyMocSize } from "../clustering";
import { FallbackToFlatError, generateMocGrouped, type NoteForMoc, renderMocGrouped } from "../moc-generator";
import { t } from "../i18n";

export type DiscoverMode = "current" | "global";

export type MocSource =
    /** groupedQuery: `snapshot || currentQuery || "Search"`; flatQuery:
     *  `snapshot ?? currentQuery`. The two differ on "", kept as they were. */
    | { kind: "search"; groupedQuery: string; flatQuery: string | undefined }
    | { kind: "discover"; mode: DiscoverMode }
    | { kind: "selection" };

/** The sidebar's source for its current tab. Kept pure so the `||` / `??`
 *  split between the grouped and flat query is tested (044 T5 review). */
export function sidebarMocSource(
    activeTab: "search" | "discover",
    discoverMode: DiscoverMode,
    snapshotQuery: string | undefined,
    currentQuery: string,
): MocSource {
    return activeTab === "discover"
        ? { kind: "discover", mode: discoverMode }
        : {
            kind: "search",
            groupedQuery: snapshotQuery || currentQuery || "Search",
            flatQuery: snapshotQuery ?? currentQuery,
        };
}

export interface MocContext {
    app: App;
    store: SQLiteStore | null;
    settings: VaultSearchSettings;
}

export type MocItem = Pick<SearchResult, "path" | "title" | "tags" | "score" | "tier">;

/** 046 D2: a MOC this plugin wrote, told by the properties it writes, so a
 *  renamed or moved one still counts and a hand-written one does not. */
export function isGeneratedMoc(frontmatter: Record<string, unknown> | undefined): boolean {
    if (!frontmatter) return false;
    if (frontmatter.moc_version !== undefined) return true;
    const tags: unknown = frontmatter.tags;
    return frontmatter.category === "MOC" && Array.isArray(tags) && tags.includes("MOC")
        && FLAT_MOC_TAGS.some((tag) => tags.includes(tag));
}
const FLAT_MOC_TAGS = ["search", "discover-current", "discover-global", "selection"];

/** MOC 2.0 entry point. Attempts topic-grouped MOC generation; falls back
 *  to the flat v0.3.0 MOC when clustering is degenerate or results < 5. */
export async function runMocFlow(ctx: MocContext, allItems: MocItem[], source: MocSource): Promise<void> {
    const { app } = ctx;
    const selection = source.kind === "selection";
    // 046 D2: earlier MOCs match the same query, cluster with each other and
    // push real notes into "other". Hand-picked notes are all kept.
    const items = selection
        ? allItems
        : allItems.filter((r) => !isGeneratedMoc(app.metadataCache.getCache(r.path)?.frontmatter));
    if (items.length < allItems.length) new Notice(t.mocSkippedGenerated(allItems.length - items.length));
    console.debug("[MOC 2.0] source:", source.kind, "results:", items.length);
    if (items.length === 0) {
        new Notice(t.mocNoResults);
        return;
    }

    // The query only feeds result.query; a selection MOC is titled by its
    // label, so its query is a fixed string (044 T5 W5/W6).
    const query = source.kind === "discover"
        ? (app.workspace.getActiveFile()?.basename ?? "Discover")
        : source.kind === "search" ? source.groupedQuery : "selection";

    const tier = classifyMocSize(items.length);
    console.debug("[MOC 2.0] tier:", tier, "query:", query);

    if (tier === "block") {
        if (items.length < 5) {
            new Notice(selection ? t.mocSelectionTooFew(items.length) : t.mocTooFewResults);
            await buildFlatMoc(ctx, items, source);
        } else {
            new Notice(selection ? t.mocSelectionTooMany(items.length) : t.mocTooManyResults(items.length));
        }
        return;
    }

    // tier === "warn" (51-100 notes): MVP just proceeds. A confirmation
    // modal is tracked as v0.4.1 follow-up (design D6 warn tier).

    // Phase 7 (004 rebrand): assemble NoteForMoc by reading body_vec from
    // SQLite (D8). The legacy in-memory plugin.index path is gone; description
    // comes from notes.description (SSOT) with metadataCache as fallback for
    // edits made since the last index pass.
    const store = ctx.store;
    if (!store) {
        new Notice(t.indexEmpty);
        return;
    }
    const notesForMoc: NoteForMoc[] = [];
    const missingPaths: string[] = [];
    // Establish the canonical dim from the first valid note so we can
    // skip rows with mismatched dim (provider switched mid-index).
    // Mixed dim feeds clustering NaN distances and corrupts the MOC silently.
    let canonicalDim = 0;
    let dimMismatchCount = 0;
    for (const r of items) {
        const stored = store.getNote(r.path);
        // 007 D4/A1: clustering runs on the same composed noteVec every
        // other surface ranks with (ui-state consistency).
        const noteVec = store.getNoteVec(r.path);
        if (!stored || !noteVec || noteVec.length === 0) {
            missingPaths.push(r.path);
            continue;
        }
        if (canonicalDim === 0) canonicalDim = noteVec.length;
        else if (noteVec.length !== canonicalDim) {
            dimMismatchCount++;
            continue;
        }
        let description = stored.description ?? "";
        if (!description) {
            const file = app.vault.getAbstractFileByPath(r.path);
            if (file instanceof TFile) {
                const cache = app.metadataCache.getFileCache(file);
                description = String(cache?.frontmatter?.description ?? "");
            }
        }
        notesForMoc.push({
            path: r.path,
            title: r.title,
            description,
            score: r.score,
            embedding: Array.from(noteVec),
            tier: r.tier,
            tags: r.tags,
        });
    }

    console.debug("[MOC 2.0] notesForMoc after assembly:", notesForMoc.length,
        "out of", items.length, "results");
    if (dimMismatchCount > 0) {
        console.warn(`[MOC 2.0] skipped ${dimMismatchCount} notes with mismatched embedding dim (canonical=${canonicalDim}). Re-index to recover.`);
        // Surface to the user — they won't open devtools but they
        // should know mixed-dim state explains the smaller MOC.
        new Notice(t.dimMismatchNotice(dimMismatchCount), 10000);
    }
    if (notesForMoc.length < 5) {
        console.warn("[MOC 2.0] too few notesForMoc. Missing in store:", missingPaths);
        // A selection arrives already filtered to indexed notes, so only a
        // dim mismatch lands here, and the notice above has said so.
        if (!selection) new Notice(t.mocTooFewResults);
        await buildFlatMoc(ctx, items, source);
        return;
    }

    const progress = new Notice(t.mocClusteringStatus(0, notesForMoc.length), 0);
    const onStage = (stage: "clustering" | "naming", current: number, total: number) => {
        const text = stage === "clustering"
            ? t.mocClusteringStatus(current, total)
            : t.mocNamingStatus(current, total);
        progress.setMessage(text);
    };

    try {
        const result = await generateMocGrouped({
            notes: notesForMoc,
            query,
            settings: ctx.settings,
            onStage,
            // A group the LLM could not name gets no intro in a selection
            // MOC: there is no query to say it relates to (044 dogfood).
            ...(selection
                ? { order: "title" as const, intros: { misc: t.mocMiscIntroSelection, fallback: "" } }
                : {}),
        });
        progress.hide();

        const fileName = `MOC-${localStamp(new Date())}-grouped.md`;

        const content = selection
            ? renderMocGrouped(result, notesForMoc, {
                title: t.mocTitleSelection(notesForMoc.length),
                description: t.mocDescSelection(notesForMoc.length),
            })
            : renderMocGrouped(result, notesForMoc);
        // A write error is not an AI failure: say what happened (044).
        try {
            const existing = app.vault.getAbstractFileByPath(fileName);
            if (existing instanceof TFile) {
                await app.vault.modify(existing, content);
            } else {
                await app.vault.create(fileName, content);
            }
        } catch (e) {
            console.error("vault-curate: grouped MOC write failed", e);
            new Notice(t.mocWriteFailed);
            return;
        }

        new Notice(t.mocCreated(fileName));
        if (result.namingError) new Notice(t.mocNamingFailed(result.namingError), 10000);

        const file = app.vault.getAbstractFileByPath(fileName);
        if (file instanceof TFile) {
            await app.workspace.getLeaf(false).openFile(file);
        }
    } catch (err) {
        progress.hide();
        if (err instanceof FallbackToFlatError) {
            console.debug("[MOC 2.0] clustering degenerate, falling back to flat");
            new Notice(t.mocClusteringDegenerate);
            await buildFlatMoc(ctx, items, source);
            return;
        }
        console.error("Vault Curate: MOC 2.0 generation failed", err);
        new Notice(t.mocLlmUnavailable);
    }
}

/** Flat MOC fallback (used by runMocFlow when clustering can't help). */
async function buildFlatMoc(ctx: MocContext, items: MocItem[], source: MocSource): Promise<void> {
    const { app } = ctx;
    if (items.length === 0) {
        new Notice(t.mocNoResults);
        return;
    }
    const selection = source.kind === "selection";
    const tag = source.kind === "discover" ? `discover-${source.mode}` : source.kind;

    const now = new Date();
    const fileName = `MOC-${localStamp(now)}.md`;

    // Build a descriptive title from source context
    let mocTitle = `MOC ${localDate(now, "-")}`;
    let mocDesc = "";
    if (source.kind === "search") {
        // 017 C1 co-fix: name the MOC after the query the results belong
        // to (snapshot), not whatever is in the input box right now.
        const snapshotQuery = source.flatQuery;
        if (snapshotQuery) {
            mocTitle = t.mocTitleSearch(snapshotQuery);
            mocDesc = t.mocDescSearch(snapshotQuery);
        }
    } else if (source.kind === "discover" && source.mode === "current") {
        const activeFile = app.workspace.getActiveFile();
        if (activeFile) {
            const stored = ctx.store?.getNote(activeFile.path);
            const noteTitle = stored?.title ?? activeFile.basename;
            mocTitle = t.mocTitleRelated(noteTitle);
            mocDesc = t.mocDescRelated(noteTitle);
        }
    } else if (source.kind === "discover") {
        mocTitle = t.mocTitleGlobal;
        mocDesc = t.mocDescGlobal;
    } else {
        mocTitle = t.mocTitleSelection(items.length);
        mocDesc = t.mocDescSelectionFlat(items.length);
    }

    // Build MOC content
    const lines: string[] = [];
    lines.push("---");
    lines.push(`title: ${JSON.stringify(mocTitle)}`);
    lines.push(`description: ${JSON.stringify(mocDesc)}`);
    lines.push(`pubDate: ${formatLocalDateTime(now)}`);
    lines.push("category: MOC");
    lines.push("tags:");
    lines.push("  - MOC");
    lines.push(`  - ${tag}`);
    lines.push("---");
    lines.push("");
    lines.push(`# ${mocTitle}`);
    lines.push("");

    // Group by tier; a selection has no score, so it lists by title.
    const byTitle = (a: MocItem, b: MocItem) => a.title.localeCompare(b.title);
    const hot = items.filter(r => r.tier === "hot");
    const cold = items.filter(r => r.tier === "cold");
    if (selection) {
        hot.sort(byTitle);
        cold.sort(byTitle);
    }
    const line = (r: MocItem, preview: string) => selection
        ? `- ${toWikilink(r.path, r.title)} — ${preview}`
        : `- ${toWikilink(r.path, r.title)} (${r.score.toFixed(2)}) — ${preview}`;

    if (hot.length > 0) {
        lines.push("## Hot");
        lines.push("");
        for (const r of hot) {
            const preview = await previewFor(app, r);
            lines.push(line(r, preview));
            lines.push("");
        }
    }

    if (cold.length > 0) {
        lines.push("## Cold");
        lines.push("");
        for (const r of cold) {
            const preview = await previewFor(app, r);
            lines.push(line(r, preview));
            lines.push("");
        }
    }

    // Write and open. Callers fire this without awaiting (`void`), so a
    // disk error would otherwise be an unhandled rejection with no notice
    // (044 backlog item, fixed before ship).
    const content = lines.join("\n");
    try {
        const existingFile = app.vault.getAbstractFileByPath(fileName);
        if (existingFile instanceof TFile) {
            await app.vault.modify(existingFile, content);
        } else {
            await app.vault.create(fileName, content);
        }
    } catch (e) {
        console.error("vault-curate: flat MOC write failed", e);
        new Notice(t.mocWriteFailed);
        return;
    }

    new Notice(t.mocCreated(fileName));

    // Open the MOC
    const file = app.vault.getAbstractFileByPath(fileName);
    if (file instanceof TFile) {
        await app.workspace.getLeaf(false).openFile(file);
    }
}

/** One line: a preview with paragraph breaks would end the list item
 *  early and spill the rest as loose paragraphs (044 dogfood). */
async function previewFor(app: App, item: MocItem): Promise<string> {
    const file = app.vault.getAbstractFileByPath(item.path);
    if (!(file instanceof TFile)) return "";
    return (await getContentPreview(app, file, 80)).replace(/\s+/g, " ").trim();
}

/** Local calendar date; toISOString() is UTC and named a MOC made at
 *  00:37 in UTC+8 after the previous day (044 dogfood). */
function localDate(d: Date, sep = ""): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join(sep);
}

/** `YYYYMMDD-HHmm` in local time, for MOC file names. */
function localStamp(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${localDate(d)}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}
