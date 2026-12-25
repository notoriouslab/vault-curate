/** 045 T1: scoring frontmatter tags with the shared BM25 index's statistics. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { buildBM25Index, scoreAgainstIndex, tokenizeForBM25, tokenizeForBM25Corpus } from '../src/storage/bm25';
import { cleanTags, matchTags, tagTokens } from '../src/search/tagMatch';
import { SQLiteStore, type PersistAdapter } from '../src/storage/SQLiteStore';

const q = tokenizeForBM25;
const wasmBytes = () => new Uint8Array(readFileSync('node_modules/sql.js/dist/sql-wasm.wasm'));
const mem: PersistAdapter = { read: async () => null, write: async () => {}, exists: async () => false };
const vec = new Float32Array([1, 0]);

async function storeWith(notes: Array<[path: string, mtime: number, body: string]>): Promise<SQLiteStore> {
    const store = await SQLiteStore.open(mem, 't.db', wasmBytes());
    for (const [path, mtime, body] of notes) {
        store.upsertNote({ path, mtime, title: path, description: null, tier: 'hot', bodyVec: vec, bodyDim: 2, indexedAt: 1, descVec: null });
        store.upsertChunks(path, [{ notePath: path, chunkIndex: 0, content: body, vec }]);
    }
    return store;
}

describe('cleanTags', () => {
    it('reads arrays, comma strings and leading #', () => {
        expect(cleanTags(['#旅遊', ' 美食 ', 3])).toEqual(['旅遊', '美食']);
        expect(cleanTags('旅遊, #美食')).toEqual(['旅遊', '美食']);
        expect(cleanTags(undefined)).toEqual([]);
        expect(cleanTags(['#', ''])).toEqual([]);
    });
});

describe('matchTags', () => {
    it('finds a two-character word inside a longer tag', () => {
        expect(matchTags(['社群媒體', '旅遊'], q('媒體'))).toEqual(['社群媒體']);
    });
    it('ignores case and character variants', () => {
        expect(matchTags(['GitHub', '台灣'], q('github 臺灣'))).toEqual(['GitHub', '台灣']);
    });
    it('keeps the note\'s order and caps at three', () => {
        expect(matchTags(['d ai', 'c ai', 'b ai', 'a ai'], q('ai'))).toEqual(['d ai', 'c ai', 'b ai']);
    });
    it('counts a single character only when nothing longer matched', () => {
        expect(matchTags(['書', '旅遊'], q('書 旅遊'))).toEqual(['旅遊']);
        expect(matchTags(['書', '旅遊'], q('書'))).toEqual(['書']);
    });
});

describe('scoreAgainstIndex', () => {
    const index = buildBM25Index([
        { id: 'a', tokens: ['旅遊', 'x', 'y', 'z'] },
        { id: 'b', tokens: ['x', 'y'] },
    ]);
    it('matches the formula worked by hand', () => {
        // N = 2 + 2, df = 1 + 1, avgdl = 3, doc length 1, k1 1.5, b 0.75.
        const idf = Math.log((4 - 2 + 0.5) / (2 + 0.5) + 1);
        const norm = 1 - 0.75 + 0.75 * (1 / 3);
        const hits = scoreAgainstIndex(index, [{ id: 'p', tokens: ['旅遊'] }, { id: 'n', tokens: ['美食'] }], ['旅遊']);
        expect(hits.map((h) => h.id)).toEqual(['p']);
        expect(hits[0].score).toBeCloseTo(idf * 2.5 / (1 + 1.5 * norm), 10);
    });
    it('returns nothing for an empty index, query or document list', () => {
        expect(scoreAgainstIndex(buildBM25Index([]), [{ id: 'p', tokens: ['x'] }], ['x'])).toEqual([]);
        expect(scoreAgainstIndex(index, [{ id: 'p', tokens: ['x'] }], [])).toEqual([]);
        expect(scoreAgainstIndex(index, [], ['x'])).toEqual([]);
    });
    it('leaves the index untouched', () => {
        const before = structuredClone(index);
        scoreAgainstIndex(index, [{ id: 'p', tokens: ['旅遊'] }], ['旅遊']);
        expect(index).toEqual(before);
    });
    it('scores 10,000 tagged notes in under 50 ms once tokens are cached', () => {
        const tagSets = Array.from({ length: 10_000 }, (_, i) => [`主題${i % 900}`, `分類${i % 70}`, '社群媒體', `tag-${i % 400}`, '閱讀筆記']);
        const run = () => scoreAgainstIndex(index, tagSets.map((t, i) => ({ id: String(i), tokens: tagTokens(t) })), q('社群媒體'));
        run();
        const best = Math.min(...[0, 1, 2].map(() => { const t = performance.now(); run(); return performance.now() - t; }));
        expect(best).toBeLessThan(50);
    });
});

describe('SQLiteStore.scoreTagDocs', () => {
    it('lists newer notes first on a tie, then by path, and leaves searchBM25 alone', async () => {
        const store = await storeWith([['b.md', 5, 'one two'], ['a.md', 5, 'one'], ['new.md', 9, 'two'], ['none.md', 1, 'three']]);
        const before = store.searchBM25('two', 50);
        const hits = store.scoreTagDocs('旅遊', (p) => (p === 'none.md' ? [] : ['旅遊']));
        expect(hits.map((h) => h.notePath)).toEqual(['new.md', 'a.md', 'b.md']);
        expect(store.searchBM25('two', 50)).toEqual(before);
        expect(store.searchBM25('旅遊', 50)).toEqual([]);
    });
    it('tokenizes tags on the corpus side', () => {
        expect(tagTokens(['社群媒體'])).toEqual(tokenizeForBM25Corpus('社群媒體'));
    });
});
