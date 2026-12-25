// Frontmatter tags in search (045): pure helpers, no Obsidian imports.
//
// Tags are read live when a search runs and scored against the shared BM25
// index's statistics, never stored in that index: Find Similar, Discover and
// the relation graph query it WITH tags, and tag documents in there would
// pull their rankings toward broad tags (pilot: top-10 overlap 68%).

import { tokenizeForBM25Corpus } from '../storage/bm25';
import { parseTags } from './relatedFusion';
import { isStrong } from './snippet';

/** Tags shown on a result row. */
export const MATCHED_TAGS_CAP = 3;
/** Distinct tags kept tokenized; far above any real vault's vocabulary. */
const CACHE_MAX = 50_000;

const cache = new Map<string, string[]>();

function tokensOf(tag: string): string[] {
    let tokens = cache.get(tag);
    if (tokens === undefined) {
        if (cache.size >= CACHE_MAX) cache.clear();
        tokens = tokenizeForBM25Corpus(tag);
        cache.set(tag, tokens);
    }
    return tokens;
}

/** Frontmatter `tags` / `tag` value → plain tag names, leading # removed. */
export function cleanTags(raw: unknown): string[] {
    return parseTags(raw).map((t) => t.replace(/^#+/, '').trim()).filter(Boolean);
}

/** One note's tags as a single BM25 document. */
export function tagTokens(tags: string[]): string[] {
    return tags.flatMap(tokensOf);
}

/** The tags that share a word with the query, in the note's own order. A
 *  single CJK character counts only when no longer word matched any tag,
 *  the same rule the snippet highlighter uses. */
export function matchTags(tags: string[], queryTokens: string[]): string[] {
    const hitBy = (words: Set<string>) => tags.filter((t) => tokensOf(t).some((w) => words.has(w)));
    const strong = hitBy(new Set(queryTokens.filter(isStrong)));
    return (strong.length > 0 ? strong : hitBy(new Set(queryTokens))).slice(0, MATCHED_TAGS_CAP);
}
