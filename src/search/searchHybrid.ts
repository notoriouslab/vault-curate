/**
 * Hybrid Fusion search (Phase 5 of 004-vault-curate-rebrand).
 *
 * Design rationale: see openspec/changes/004-vault-curate-rebrand/design.md D6.
 *
 * Three retrievers run in parallel:
 *   1. BM25 over chunk content (max-pooled per note)
 *   2. Semantic cosine over chunk vectors (max-pooled per note)
 *   3. Fuzzy title match (Jaro-Winkler)
 *
 * Results are fused via Reciprocal Rank Fusion (k=60). Tier scope filter
 * (hot / cold / all) is applied after fusion. Weights live in SQLiteStore
 * meta — Phase 8 Settings UI will expose them; for now they default to
 * 1.0 / 1.0 / 0.5.
 */
import type { EmbeddingProvider } from '../embedding';
import type { SQLiteStore } from '../storage/SQLiteStore';
import { blobToVec } from '../storage/vecCodec';
import type { SearchResult } from '../types';
import { fuzzyTitleSearch } from '../utils/jaroWinkler';
import { rankMap, RRF_K, rrfFuse, topNFused } from './rrfFuse';
import { t2sForEmbed } from '../indexer/preproc';
import { stripChunkPrefix } from '../indexer/tokenChunker';
import { normalizeForSearch, tokenizeForBM25 } from '../storage/bm25';
import { expandQuery } from '../synonyms';
import { buildSnippet, type LegHit } from './snippet';
import { matchTags } from './tagMatch';
import {
    applyVerbatimBoost, containsPhrase, hasHeadingLine, parseVerbatimQuery, titleStartsWith,
} from './verbatim';

/** 034 D3: a leg's best chunk per note, kept alongside its score. */
type LegBest = { score: number; chunkIndex: number };
/** BM25 also tracks the best REAL chunk: its best overall may be the
 *  per-note description doc (chunkIndex -1), which has no place to jump to. */
type Bm25Best = LegBest & { bestReal: LegBest | null; descHit: boolean };
/** 045: marks a BM25 best that came from the note's tags, not from its text. */
const TAG_DOC_INDEX = -2;

const scoresOf = (m: Map<string, LegBest>): Map<string, number> =>
    new Map(Array.from(m, ([path, v]) => [path, v.score]));

const DEFAULT_WEIGHTS = { bm25: 1.0, semantic: 1.0, fuzzy: 0.5 };

/**
 * 034 T8: a note's semantic score is its best chunk's cosine minus
 * SEMANTIC_CHUNK_PENALTY · ln(chunk count). Taking the plain max hands long
 * notes one draw per chunk, and once chunks shrank to the model's 512-token
 * window a ten-chunk note routinely out-drew a one-chunk note that matched
 * better (paired test: 0 better / 9 worse on untruncated paraphrase queries).
 * 0.02 removed that regression on both the token and the old 2000-char
 * chunking and held up on held-out query halves (openspec research
 * 2026-09-24-truncation-pilot, aggregation.ts).
 */
export const SEMANTIC_CHUNK_PENALTY = 0.02;

// Hard caps on derived counts so a tampered topResults (or future settings
// drift) can't blow up BM25 / fusion / sort allocations in large vaults.
const MAX_CANDIDATE_POOL = 500;
const MAX_FUSED_TAKE = 300;

export type HybridWeights = { bm25: number; semantic: number; fuzzy: number };

export type SearchHybridDeps = {
    store: SQLiteStore;
    /** 015: null on mobile when no remote endpoint is configured — the
     *  semantic leg is skipped and BM25 + fuzzy carry the search. */
    provider: EmbeddingProvider | null;
};

export type SearchHybridSettings = {
    topResults: number;
    searchScope: 'hot' | 'cold' | 'all';
    /** 010 D5: query-time tier derivation; stored tier is the fallback. */
    tierResolver?: (path: string) => 'hot' | 'cold';
    /** 019 D5: liveness check for a result path. Index rows can outlive
     *  their file (deleted outside Obsidian — issue #13), and a ghost that
     *  reaches the UI opens to nothing at all. Injected, like tierResolver,
     *  so this module stays Obsidian-free; omitted = no filtering. */
    exists?: (path: string) => boolean;
    /** 015: fired when a present-but-failing retrieval leg degrades to
     *  keyword-only, so the UI can say so instead of failing silently.
     *  NOT fired for a null provider — layer 0 is a mode, not a failure. */
    onDegrade?: (leg: 'semantic') => void;
    /** 026: user-defined synonym expansion (settings UI, Advanced). The
     *  expanded query feeds the BM25 and semantic legs only — the fuzzy
     *  TITLE leg keeps the raw query, since appended words would poison
     *  title matching. Omitted/empty = no expansion. */
    synonyms?: Record<string, string[]>;
    /** 045: a note's frontmatter tags, read at query time. Omitted = tags
     *  take no part in the search. */
    tagsOf?: (path: string) => string[];
};

export function readHybridWeights(store: SQLiteStore): HybridWeights {
    const parse = (key: string, def: number): number => {
        const raw = store.getMeta(key);
        if (!raw) return def;
        const n = Number(raw);
        return Number.isFinite(n) && n >= 0 ? n : def;
    };
    return {
        bm25: parse('weight_bm25', DEFAULT_WEIGHTS.bm25),
        semantic: parse('weight_semantic', DEFAULT_WEIGHTS.semantic),
        fuzzy: parse('weight_fuzzy', DEFAULT_WEIGHTS.fuzzy),
    };
}

export async function searchHybrid(
    query: string,
    deps: SearchHybridDeps,
    settings: SearchHybridSettings,
): Promise<SearchResult[]> {
    const q = query.trim();
    if (q.length === 0) return [];

    // 026: synonym expansion feeds BM25 + semantic; fuzzy keeps raw q.
    const qx = expandQuery(q, settings.synonyms);
    if (qx !== q) console.debug(`vault-curate: synonyms expanded '${q}' → '${qx}'`);

    const tStart = Date.now();
    const candidatePool = Math.min(MAX_CANDIDATE_POOL, Math.max(50, settings.topResults * 5));
    const weights = readHybridWeights(deps.store);

    const tBm25 = Date.now();
    const tSemantic = Date.now();
    const tFuzzy = Date.now();
    // 038: the BM25 leg's candidate chunks are also where verbatim matches are
    // looked for (a literal match always ranks there), so no extra full scan.
    const bm25Chunks: Array<{ notePath: string; chunkIndex: number }> = [];
    const bm25P = runBM25(deps.store, qx, candidatePool, bm25Chunks, settings.tagsOf).then((m) => {
        console.debug(`vault-curate: BM25 ${m.size} hits (${Date.now() - tBm25}ms)`);
        return m;
    });
    // 015: no provider → the semantic leg is a no-op (layer 0, expected on
    // mobile); a present-but-failing provider degrades to keyword-only
    // instead of poisoning the whole Promise.all (rrfFuse skips empty maps).
    const semanticP = deps.provider === null
        ? Promise.resolve(new Map<string, LegBest>())
        : runSemantic(deps.store, deps.provider, qx).then((m) => {
            console.debug(`vault-curate: semantic ${m.size} hits (${Date.now() - tSemantic}ms)`);
            return m;
        }).catch((e) => {
            console.warn("vault-curate: semantic leg failed, falling back to keyword-only", e);
            settings.onDegrade?.("semantic");
            return new Map<string, LegBest>();
        });
    const titles = deps.store.getAllTitles();
    const fuzzyP = Promise.resolve(fuzzyTitleSearch(q, titles, candidatePool)).then((m) => {
        console.debug(`vault-curate: fuzzy ${m.size} hits (${Date.now() - tFuzzy}ms)`);
        return m;
    });
    const [bm25Map, semanticMap, fuzzyMap] = await Promise.all([bm25P, semanticP, fuzzyP]);

    const bm25Scores = scoresOf(bm25Map);
    const semanticScores = scoresOf(semanticMap);
    const fused = rrfFuse(
        [bm25Scores, semanticScores, fuzzyMap],
        [weights.bm25, weights.semantic, weights.fuzzy],
    );

    // Take generously, then apply scope filter, then trim to topResults.
    // 038: an exact title opening, heading or "quoted" phrase lifts its note
    // by one first-place share. Uses the raw query: verbatim means as typed.
    const { boosted, passages } = boostVerbatim(fused, q, titles, bm25Chunks, deps.store);
    // 045: narrow to the chosen tier BEFORE the cut. A tag shared by many Cold
    // notes could otherwise fill the cut and leave a Hot search empty.
    // Liveness first, as in materialise: a ghost row has no tier to ask for.
    const { searchScope, tierResolver, exists } = settings;
    const inScope = searchScope === 'all' || !tierResolver
        ? boosted
        : new Map([...boosted].filter(([path]) => (!exists || exists(path)) && tierResolver(path) === searchScope));
    const top = topNFused(inScope, Math.min(MAX_FUSED_TAKE, settings.topResults * 3));
    const out = materialise(top, deps.store, settings, {
        queryTokens: tokenizeForBM25(qx),
        bm25: bm25Map,
        semantic: semanticMap,
        bm25Ranks: rankMap(bm25Scores),
        semanticRanks: rankMap(semanticScores),
        weights,
        verbatim: passages,
    });
    console.debug(
        `vault-curate: hybrid '${q}' → ${out.length}/${fused.size} results in ${Date.now() - tStart}ms ` +
        `(weights ${weights.bm25}/${weights.semantic}/${weights.fuzzy}, scope=${settings.searchScope})`,
    );
    if (out.length > 0) {
        const preview = out.slice(0, 5).map((r, i) => `${i + 1}. ${r.title} (${r.score.toFixed(4)})`).join(' | ');
        console.debug(`vault-curate: top — ${preview}`);
    }
    return out;
}

function boostVerbatim(
    fused: Map<string, number>,
    query: string,
    titles: Map<string, string>,
    candidates: Array<{ notePath: string; chunkIndex: number }>,
    store: SQLiteStore,
): { boosted: Map<string, number>; passages: Map<string, { hit: LegHit; token: string }> } {
    const passages = new Map<string, { hit: LegHit; token: string }>();
    const vq = parseVerbatimQuery(query);
    if (vq === null) return { boosted: fused, passages };
    // Same folding findHits applies to the text it highlights.
    const token = normalizeForSearch(vq.phrase).replace(/[A-Z]/g, (ch) => ch.toLowerCase());
    const hits = new Set<string>();
    for (const [path, title] of titles) {
        if (titleStartsWith(title, vq.phrase)) hits.add(path);
    }
    // Candidates arrive in BM25 score order; keep each note's earliest matching
    // chunk. -1 is the description virtual doc, which has no chunk row.
    const ordered = candidates
        .filter((c) => c.chunkIndex >= 0)
        .sort((a, b) => a.notePath.localeCompare(b.notePath) || a.chunkIndex - b.chunkIndex);
    for (const c of store.getChunkContents(ordered)) {
        if (passages.has(c.notePath)) continue;
        const text = stripChunkPrefix(c.content, titles.get(c.notePath) ?? '');
        if (!(vq.quoted ? containsPhrase(text, vq.phrase) : hasHeadingLine(text, vq.phrase))) continue;
        hits.add(c.notePath);
        passages.set(c.notePath, { hit: { chunkIndex: c.chunkIndex, content: text }, token });
    }
    if (hits.size > 0) console.debug(`vault-curate: verbatim boost → ${hits.size} notes`);
    return { boosted: applyVerbatimBoost(fused, hits), passages };
}

function runBM25(
    store: SQLiteStore,
    query: string,
    limit: number,
    chunks: Array<{ notePath: string; chunkIndex: number }>,
    tagsOf?: (path: string) => string[],
): Promise<Map<string, Bm25Best>> {
    // We pull more chunk hits than we need so max-pooling per note has room
    // to cover notes whose top chunk isn't the absolute best globally.
    const hits = store.searchBM25(query, limit * 2);
    const out = new Map<string, Bm25Best>();
    for (const h of hits) {
        chunks.push({ notePath: h.notePath, chunkIndex: h.chunkIndex });
        let cur = out.get(h.notePath);
        if (cur === undefined) {
            cur = { score: h.bm25Score, chunkIndex: h.chunkIndex, bestReal: null, descHit: false };
            out.set(h.notePath, cur);
        } else if (h.bm25Score > cur.score) {
            cur.score = h.bm25Score;
            cur.chunkIndex = h.chunkIndex;
        }
        if (h.chunkIndex >= 0 && (cur.bestReal === null || h.bm25Score > cur.bestReal.score)) {
            cur.bestReal = { score: h.bm25Score, chunkIndex: h.chunkIndex };
        }
        if (h.chunkIndex === -1) cur.descHit = true;
    }
    // 045: tags count as one more document per note. They are not added to
    // `chunks`: a verbatim boost needs a passage to point at. Notes matched
    // only by tag join after the text hits, so a tied score ranks text first.
    if (tagsOf) {
        for (const { notePath, score } of store.scoreTagDocs(query, tagsOf)) {
            const cur = out.get(notePath);
            if (cur === undefined) {
                out.set(notePath, { score, chunkIndex: TAG_DOC_INDEX, bestReal: null, descHit: false });
            } else if (score > cur.score) {
                cur.score = score;
                cur.chunkIndex = TAG_DOC_INDEX;
            }
        }
    }
    return Promise.resolve(out);
}

async function runSemantic(
    store: SQLiteStore,
    provider: EmbeddingProvider,
    query: string,
): Promise<Map<string, LegBest>> {
    // The indexer's `ensureProviderReady` only fires from rebuild/update/indexSingleFile.
    // A user who reopens Obsidian and searches without re-indexing must trigger
    // warmup here — otherwise the WASM provider throws on the first embed().
    if (!(await provider.isReady())) {
        await provider.warmup();
    }
    // 008 D3: query embeds in the same t2s-converted space as the index
    // (Traditional stays everywhere else — BM25 leg below uses raw query).
    const queryVec = (await provider.embed([t2sForEmbed(query)]))[0];
    if (!queryVec || queryVec.length === 0) return new Map();

    const out = new Map<string, LegBest>();
    const chunkCounts = new Map<string, number>();
    // getAllChunksRaw keeps the vec as Uint8Array; we decode lazily and only
    // hold one Float32Array view per chunk in scope, which is fine — the
    // bottleneck is the cosine loop, not allocation.
    for (const c of store.getAllChunksRaw()) {
        const v = blobToVec(c.vec);
        const cos = cosineSim(queryVec, v);
        chunkCounts.set(c.notePath, (chunkCounts.get(c.notePath) ?? 0) + 1);
        const cur = out.get(c.notePath);
        if (cur === undefined || cos > cur.score) {
            out.set(c.notePath, { score: cos, chunkIndex: c.chunkIndex });
        }
    }
    for (const [path, best] of out) {
        best.score -= SEMANTIC_CHUNK_PENALTY * Math.log(chunkCounts.get(path) ?? 1);
    }
    return out;
}

/** Read the winning chunks for one result and build its snippet. Only called
 *  for results that made the cut, so the extra reads stay at topResults. */
function snippetFor(
    path: string,
    title: string,
    description: string | null,
    store: SQLiteStore,
    snip: SnippetContext,
) {
    const b = snip.bm25.get(path);
    const s = snip.semantic.get(path);
    const read = (idx: number) => {
        const content = store.getChunkContent(path, idx);
        return content === null ? null : { chunkIndex: idx, content: stripChunkPrefix(content, title) };
    };
    return buildSnippet({
        queryTokens: snip.queryTokens,
        bm25Rank: snip.bm25Ranks.get(path) ?? null,
        semanticRank: snip.semanticRanks.get(path) ?? null,
        bm25Real: b?.bestReal ? read(b.bestReal.chunkIndex) : null,
        bm25Desc: b && !b.bestReal && b.descHit && description ? { content: description } : null,
        semantic: s ? read(s.chunkIndex) : null,
        weights: { bm25: snip.weights.bm25, semantic: snip.weights.semantic },
        k: RRF_K,
        chunkCount: store.countChunksFor(path),
        verbatim: snip.verbatim.get(path) ?? null,
    });
}

function cosineSim(a: Float32Array, b: Float32Array): number {
    const len = Math.min(a.length, b.length);
    if (len === 0) return 0;
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < len; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    const denom = Math.sqrt(na) * Math.sqrt(nb);
    return denom === 0 ? 0 : dot / denom;
}

/** 034 D3: what materialise needs to build each result's snippet. */
type SnippetContext = {
    queryTokens: string[];
    bm25: Map<string, Bm25Best>;
    semantic: Map<string, LegBest>;
    bm25Ranks: Map<string, number>;
    semanticRanks: Map<string, number>;
    weights: HybridWeights;
    /** 038 D6: verbatim-match passage per note. */
    verbatim: Map<string, { hit: LegHit; token: string }>;
};

function materialise(
    top: Array<{ docId: string; score: number }>,
    store: SQLiteStore,
    settings: SearchHybridSettings,
    snip: SnippetContext,
): SearchResult[] {
    const out: SearchResult[] = [];
    for (const { docId, score } of top) {
        const note = store.getNote(docId);
        if (!note) continue;
        // 019 D5: drop ghost rows BEFORE the topResults break below, so a
        // page full of deleted notes returns real results instead of a
        // short list. 010 D5 already hid ghosts from Cold promotion (see
        // makeTierResolver); search results had no such guard.
        if (settings.exists && !settings.exists(docId)) continue;
        const tier: 'hot' | 'cold' = settings.tierResolver?.(docId)
            ?? (note.tier === 'cold' ? 'cold' : 'hot');
        if (settings.searchScope === 'hot' && tier !== 'hot') continue;
        if (settings.searchScope === 'cold' && tier !== 'cold') continue;
        const result: SearchResult = {
            path: docId,
            title: note.title,
            tags: [], // Phase 5 doesn't track tags in SQLiteStore; revisit if UI uses them.
            score,
            tier,
        };
        const snippet = snippetFor(docId, note.title, note.description, store, snip);
        if (snippet) result.snippet = snippet;
        const matched = settings.tagsOf ? matchTags(settings.tagsOf(docId), snip.queryTokens) : [];
        if (matched.length > 0) result.matchedTags = matched;
        out.push(result);
        if (out.length >= settings.topResults) break;
    }
    return out;
}
