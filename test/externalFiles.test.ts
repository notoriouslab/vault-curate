/** 045 T3: files opened from outside the vault (path `file:...`) stay out of the index. */
import { describe, it, expect } from 'vitest';
import { isExternalPath } from '../src/utils/externalPath';
import { makeFile, makeHarness, makeProvider } from './helpers/indexerHarness';

const EXT = 'file:///Users/me/Downloads/x.md';
const EXT2 = 'file:///Users/me/y.md';
const setup = async () => {
    const provider = makeProvider({ tokenPolicy: false });
    const h = await makeHarness({ 'a.md': '內容 a', 'file-notes/b.md': '內容 b', 'file.md': '內容 c', [EXT]: '外部內容', [EXT2]: '外部內容' }, provider);
    return { ...h, provider };
};
const seed = (h: Awaited<ReturnType<typeof setup>>, path: string) => {
    const vec = new Float32Array([1, 0]);
    h.store.upsertNote({ path, mtime: 1, title: path, description: null, tier: 'hot', bodyVec: vec, bodyDim: 2, indexedAt: 1, descVec: null });
    h.store.upsertChunks(path, [{ notePath: path, chunkIndex: 0, content: '外部內容', vec }]);
};

describe('external files', () => {
    it('recognises only the file: prefix', () => {
        expect([EXT, 'file:C:/x.md'].every(isExternalPath)).toBe(true);
        expect(['a.md', 'file.md', 'file-notes/b.md', 'x/file:y.md'].some(isExternalPath)).toBe(false);
    });
    it('indexSingleFile neither stores nor embeds one', async () => {
        const h = await setup();
        await h.indexer.indexSingleFile(makeFile(EXT));
        expect(h.store.listNotePaths()).toEqual([]);
        expect(h.provider.embedCalls).toBe(0);
        await h.indexer.indexSingleFile(makeFile('file-notes/b.md'));
        expect(h.store.listNotePaths()).toEqual(['file-notes/b.md']);
    });
    it('a rename event does not bring one in, and clears its old row', async () => {
        const h = await setup();
        seed(h, EXT);
        await h.indexer.renameNote(EXT, EXT2, makeFile(EXT2));
        expect(h.store.listNotePaths()).toEqual([]);
        expect(h.provider.embedCalls).toBe(0);
    });
    it('startup reconcile drops rows already collected, keeping vault notes', async () => {
        const h = await setup();
        for (const p of ['a.md', 'file-notes/b.md', 'file.md', EXT]) seed(h, p);
        expect(h.indexer.reconcileStale()).toBe(1);
        expect(h.store.listNotePaths().sort()).toEqual(['a.md', 'file-notes/b.md', 'file.md']);
        expect(h.store.getChunks(EXT)).toEqual([]);
    });
    it('startup clears them even when they outnumber the vault notes', async () => {
        const h = await setup();
        seed(h, 'a.md');
        for (let i = 0; i < 150; i++) seed(h, `file:///Users/me/${i}.md`);
        expect(h.indexer.reconcileStale()).toBe(150);
        expect(h.store.listNotePaths()).toEqual(['a.md']);
    });
    it('is excluded from vault-wide passes and file events', async () => {
        const h = await setup();
        expect(h.indexer.shouldExclude(EXT)).toBe(true);
        expect(h.indexer.shouldExclude('file-notes/b.md')).toBe(false);
    });
});
