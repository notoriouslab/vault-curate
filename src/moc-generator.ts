// ============================================================
// MOC 2.0 — topic-grouped Map of Content
// Flow: cluster embeddings → name clusters via LLM → render markdown
// ============================================================

import type {
    Cluster,
    NamedCluster,
    MocGroupedResult,
    VaultSearchSettings,
} from "./types";
import { clusterEmbeddings, shouldFallbackToFlat } from "./clustering";
import { formatLocalDateTime, requestLlmJson, toWikilink } from "./utils";
import { resolveLlmUrl } from "./utils/resolveLlmUrl";
import { resolveLlmApiKey } from "./utils/resolveLlmApiKey";
import { stripDangerousInvisibles } from "./description-generator";
import { locales, t } from "./i18n";
import { resolvePromptSet } from "./utils/aiOutputLanguage";
import { llmFailureReason } from "./utils/llmError";

// 60 s: a 27B local model took 45 s on one group (044 dogfood); after a
// timeout the server still finishes that request, so the next group waits too.
const LLM_NAMING_TIMEOUT_MS = 60000;
const NOTE_DESCRIPTION_CAP = 200;
const MIN_NAMING_TITLE_CHARS = 2;
const MAX_NAMING_TITLE_CHARS = 60;
const MIN_NAMING_INTRO_CHARS = 10;
const MAX_NAMING_INTRO_CHARS = 300;

/** Thrown when clustering is too degenerate to benefit from MOC 2.0. */
export class FallbackToFlatError extends Error {
    constructor() {
        super("Clustering degenerate, fallback to flat MOC");
        this.name = "FallbackToFlatError";
    }
}

/** Input shape the caller must assemble (wraps SearchResult + embedding + description). */
export interface NoteForMoc {
    path: string;
    title: string;
    description: string;
    score: number;
    embedding: number[];
    tier: "hot" | "cold";
    tags: string[];
}

export interface GenerateMocParams {
    notes: NoteForMoc[];
    query: string;
    settings: VaultSearchSettings;
    onStage?: (stage: "clustering" | "naming", current: number, total: number) => void;
    cancelled?: { value: boolean };
    /** 044 D4: "title" orders each group by note title (multi-selection has
     *  no relevance score); default "score" keeps the search ordering. */
    order?: "score" | "title";
    /** 044 dogfood: intro under the "other" group and under a group the LLM
     *  could not name. Default: the query wording (search/Discover). A
     *  multi-selection has no query, so it passes its own. */
    intros?: { misc: string; fallback: string };
}

/**
 * Main MOC 2.0 flow. Callers should catch `FallbackToFlatError` and
 * route to the v0.3.0 flat MOC path when thrown.
 */
export async function generateMocGrouped(params: GenerateMocParams): Promise<MocGroupedResult> {
    const { notes, query, settings, onStage, cancelled, order = "score" } = params;
    const intros = params.intros ?? { misc: t.mocMiscIntro, fallback: t.mocMiscIntro };

    onStage?.("clustering", 0, notes.length);
    const embeddings = notes.map(n => n.embedding);
    const clusters = clusterEmbeddings(embeddings);
    onStage?.("clustering", notes.length, notes.length);

    if (shouldFallbackToFlat(clusters)) {
        throw new FallbackToFlatError();
    }

    // Sort each cluster's note indices: by original score, descending, or
    // by title for a multi-selection (044 D4).
    for (const cluster of clusters) {
        if (order === "title") {
            cluster.noteIndices.sort((a, b) => notes[a].title.localeCompare(notes[b].title));
        } else {
            cluster.noteIndices.sort((a, b) => notes[b].score - notes[a].score);
        }
    }

    const nonNoise = clusters.filter(c => c.label !== -1);
    const noiseCluster = clusters.find(c => c.label === -1) ?? null;

    const named: NamedCluster[] = [];
    let namingError = "";
    for (let i = 0; i < nonNoise.length; i++) {
        if (cancelled?.value) {
            // Fill remaining clusters with fallback names and stop
            for (let j = i; j < nonNoise.length; j++) {
                named.push(fallbackNamedCluster(nonNoise[j], notes, j, intros.fallback));
            }
            break;
        }
        onStage?.("naming", i, nonNoise.length);
        try {
            const result = await nameCluster(nonNoise[i], notes, settings);
            named.push({ ...nonNoise[i], ...result, isFallback: false });
        } catch (err) {
            console.warn("Vault Curate: cluster naming failed, using fallback", err);
            namingError ||= llmFailureReason(err);
            named.push(fallbackNamedCluster(nonNoise[i], notes, i, intros.fallback));
        }
    }
    onStage?.("naming", nonNoise.length, nonNoise.length);

    const miscellaneous = noiseCluster ? createMiscellaneousCluster(noiseCluster, intros.misc) : null;

    return {
        clusters: named,
        miscellaneous,
        totalNotes: notes.length,
        query,
        ...(namingError ? { namingError } : {}),
    };
}

// ============================================================
// Cluster naming (LLM + fallback)
// ============================================================

async function nameCluster(
    cluster: Cluster,
    notes: NoteForMoc[],
    settings: VaultSearchSettings,
): Promise<{ title: string; intro: string }> {
    const notesBlock = cluster.noteIndices
        .map((idx, i) => {
            const n = notes[idx];
            const desc = (n.description || "")
                .slice(0, NOTE_DESCRIPTION_CAP)
                .replace(/\s+/g, " ")
                .trim();
            return `${i + 1}. ${n.title}${desc ? " — " + desc : ""}`;
        })
        .join("\n");

    const prompt = resolvePromptSet(settings, t, locales).mocNaming(notesBlock);

    return requestLlmJson(
        {
            ollamaUrl: resolveLlmUrl(settings.llmUrl, settings.ollamaUrl),
            llmModel: settings.llmModel,
            apiFormat: settings.apiFormat,
            apiKey: resolveLlmApiKey(settings),
        },
        prompt,
        parseClusterNamingResponse,
        { timeoutMs: LLM_NAMING_TIMEOUT_MS },
    );
}

function parseClusterNamingResponse(raw: string): { title: string; intro: string } {
    const attempt = (text: string): { title: string; intro: string } | null => {
        try {
            const parsed: unknown = JSON.parse(text);
            if (typeof parsed !== "object" || parsed === null) return null;
            const obj = parsed as { title?: unknown; intro?: unknown };
            const titleRaw = typeof obj.title === "string" ? obj.title : "";
            const introRaw = typeof obj.intro === "string" ? obj.intro : "";
            const title = stripDangerousInvisibles(titleRaw).trim();
            const intro = stripDangerousInvisibles(introRaw, " ").trim();
            if (title.length < MIN_NAMING_TITLE_CHARS || title.length > MAX_NAMING_TITLE_CHARS) return null;
            if (intro.length < MIN_NAMING_INTRO_CHARS || intro.length > MAX_NAMING_INTRO_CHARS) return null;
            // Reject literal newlines + leading frontmatter / fence sequences
            // a malicious LLM could use to break out of the MOC body.
            if (/[\n\r]/.test(title) || /[\n\r]/.test(intro)) return null;
            if (/^(---|```)/.test(title) || /^(---|```)/.test(intro)) return null;
            return { title, intro };
        } catch {
            return null;
        }
    };

    const parsed =
        attempt(raw) ??
        attempt(raw.replace(/```json\n?|\n?```/g, "").trim());

    if (!parsed) throw new Error("Invalid cluster naming JSON");
    return parsed;
}

function fallbackNamedCluster(
    cluster: Cluster,
    notes: NoteForMoc[],
    index: number,
    intro: string,
): NamedCluster {
    const firstNote = notes[cluster.noteIndices[0]];
    const base = t.mocFallbackGroup(index + 1);
    return {
        ...cluster,
        title: firstNote?.title ? `${base}: ${firstNote.title}` : base,
        intro,
        isFallback: true,
    };
}

function createMiscellaneousCluster(noise: Cluster, intro: string): NamedCluster {
    return {
        ...noise,
        title: t.mocMiscellaneous,
        intro,
        isFallback: false,
    };
}

// ============================================================
// Rendering
// ============================================================

/**
 * Render a `MocGroupedResult` into a complete markdown document.
 * The `notes` array must be the same one passed to `generateMocGrouped`
 * (cluster `noteIndices` reference into it).
 *
 * 044 D4: `label` is given only for a multi-selection MOC. It
 * replaces the query-based title and description, and the frontmatter says
 * `source: selection` instead of `source_query`. Without it the output is
 * exactly the search/Discover MOC.
 */
export function renderMocGrouped(
    result: MocGroupedResult,
    notes: NoteForMoc[],
    label?: { title: string; description: string },
): string {
    const { clusters, miscellaneous, totalNotes, query } = result;
    const clusterCount = clusters.length + (miscellaneous && miscellaneous.noteIndices.length > 0 ? 1 : 0);

    const lines: string[] = [
        "---",
        `pubDate: "${formatLocalDateTime(new Date())}"`,
        `description: ${JSON.stringify(label ? label.description : t.mocGroupedDescription(query))}`,
        label ? "source: selection" : `source_query: ${JSON.stringify(query)}`,
        "moc_version: 2",
        `cluster_count: ${clusterCount}`,
        `total_notes: ${totalNotes}`,
        "---",
        "",
        `# ${label ? label.title : t.mocTitleSearch(query)}`,
        "",
    ];

    const renderCluster = (c: NamedCluster) => {
        lines.push(`## ${c.title}`);
        if (c.intro) {
            lines.push(c.intro);
            lines.push("");
        }
        for (const idx of c.noteIndices) {
            const n = notes[idx];
            if (!n) continue;
            lines.push(`- ${toWikilink(n.path, n.title)}`);
        }
        lines.push("");
    };

    for (const c of clusters) renderCluster(c);

    if (miscellaneous && miscellaneous.noteIndices.length > 0) {
        lines.push("---");
        lines.push("");
        renderCluster(miscellaneous);
    }

    return lines.join("\n");
}
