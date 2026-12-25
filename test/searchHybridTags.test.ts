/** 045 T2: frontmatter tags take part in search and show up on the row. */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { SQLiteStore, type PersistAdapter } from '../src/storage/SQLiteStore';
import { searchHybrid, type SearchHybridSettings } from '../src/search/searchHybrid';
import { renderResultItem } from '../src/utils';
import type { EmbeddingProvider } from '../src/embedding/EmbeddingProvider';
import type { SearchResult } from '../src/types';

const wasmBytes = () => new Uint8Array(readFileSync('node_modules/sql.js/dist/sql-wasm.wasm'));
const mem: PersistAdapter = { read: async () => null, write: async () => {}, exists: async () => false };
const unit = (c: number) => new Float32Array([c, Math.sqrt(1 - c * c)]);
const provider: EmbeddingProvider = {
    providerType: 'ollama', modelId: 'm', dimension: 2, displayName: 't',
    warmup: async () => {}, isReady: async () => true, dispose: () => {},
    embed: async (texts) => texts.map(() => new Float32Array([1, 0])),
};
const TAGS: Record<string, string[]> = { 'tagged.md': ['開源', '社群媒體'], 'both.md': ['社群媒體'], 'described.md': ['社群媒體'] };
const tagsOf = (p: string) => TAGS[p] ?? [];
let store: SQLiteStore;

beforeAll(async () => {
    store = await SQLiteStore.open(mem, 'h.db', wasmBytes());
    const add = (path: string, body: string, sim: number, description: string | null = null) => {
        store.upsertNote({ path, mtime: 1, title: path, description, tier: 'hot', bodyVec: unit(sim), bodyDim: 2, indexedAt: 1, descVec: null });
        store.upsertChunks(path, [{ notePath: path, chunkIndex: 0, content: body, vec: unit(sim) }]);
    };
    for (let i = 0; i < 8; i++) add(`filler${i}.md`, `無關的內容第 ${i} 篇`, 0.8 - i * 0.01);
    add('tagged.md', '讀得完的閱讀空間', 0.2, '一段沒有提到那個詞的描述');
    add('both.md', '我在社群媒體上看到的事', 0.3);
    add('described.md', '其他內容', 0.25, '談社群媒體的描述');
});

const run = (q: string, extra: Partial<SearchHybridSettings> = {}, p: EmbeddingProvider | null = provider) =>
    searchHybrid(q, { store, provider: p }, { topResults: 5, searchScope: 'all', ...extra });
const row = (rs: SearchResult[], path: string) => rs.find((r) => r.path === path);

describe('tags in hybrid search', () => {
    it('finds a note only its tag describes, and says which tag', async () => {
        expect(row(await run('社群媒體'), 'tagged.md')).toBeUndefined();
        expect(row(await run('社群媒體', { tagsOf }), 'tagged.md')?.matchedTags).toEqual(['社群媒體']);
        expect(row(await run('媒體', { tagsOf }), 'tagged.md')?.matchedTags).toEqual(['社群媒體']);
    });
    it('reaches tags through synonyms', async () => {
        const r = await run('SNS', { tagsOf, synonyms: { SNS: ['社群媒體'] } });
        expect(row(r, 'tagged.md')?.matchedTags).toEqual(['社群媒體']);
    });
    it('changes nothing when no note has a matching tag', async () => {
        const plain = await run('內容');
        expect(await run('內容', { tagsOf })).toEqual(plain);
        expect(plain.every((r) => !('matchedTags' in r))).toBe(true);
    });
    it('works without a semantic provider, leaving the snippet to the fallback', async () => {
        const r = row(await run('社群媒體', { tagsOf }, null), 'tagged.md');
        expect(r?.matchedTags).toEqual(['社群媒體']);
        expect(r?.snippet).toBeUndefined();
    });
    it('does not pass an unmatched description off as the keyword passage', async () => {
        const r = await run('社群媒體', { tagsOf });
        expect(row(r, 'tagged.md')?.snippet?.source).toBe('semantic');
        expect(row(r, 'described.md')?.snippet?.source).toBe('description');
        expect(row(r, 'both.md')?.snippet?.source).toBe('bm25');
    });
    it('still applies scope and liveness', async () => {
        expect(row(await run('社群媒體', { tagsOf, tierResolver: () => 'hot', searchScope: 'cold' }), 'tagged.md')).toBeUndefined();
        expect(row(await run('社群媒體', { tagsOf, exists: (p) => p !== 'tagged.md' }), 'tagged.md')).toBeUndefined();
    });
    it('gives no verbatim boost for a tag', async () => {
        // A boost would add 1/61 on top of at most two leg shares.
        const r = row(await run('社群媒體', { tagsOf }), 'tagged.md');
        expect(r?.score).toBeLessThanOrEqual(2 / 61);
    });
});

describe('result row', () => {
    const base: SearchResult = { path: 'f/a.md', title: 'a', tags: [], score: 1, tier: 'hot', snippet: { text: 'x', ranges: [], source: 'semantic', anchor: null, chunkIndex: 0, chunkCount: 1, anchorRatio: 0 } };
    const text = (r: SearchResult) => {
        const el = document.createElement('div');
        renderResultItem(el, r, {} as never);
        return el.querySelector('.vault-curate-tags')?.textContent ?? null;
    };
    it('shows matched tags with a leading #', () => {
        expect(text({ ...base, matchedTags: ['社群媒體', 'AI Agent'] })).toBe('#社群媒體 #AI Agent');
    });
    it('shows no tag line without a match', () => {
        expect(text(base)).toBeNull();
    });
});

describe('wiring', () => {
    it.each(['src/main.ts', 'src/searcher.ts', 'src/search-view.ts'])('%s passes tagsOf to searchHybrid', (file) => {
        const src = readFileSync(file, 'utf8');
        const calls = src.split(/searchHybrid\(\s/).slice(1);
        expect(calls.length).toBeGreaterThan(0);
        for (const c of calls) expect(c.slice(0, c.indexOf(');'))).toMatch(/tagsOf: this\.(plugin\.)?searchTagsOf\(\)/);
    });
});
