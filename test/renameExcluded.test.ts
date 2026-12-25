/** 046 D3: a note moved into an excluded folder leaves the index and is not embedded again. */
import { describe, it, expect } from 'vitest';
import { makeHarness, makeProvider } from './helpers/indexerHarness';

const setup = async () => {
    const provider = makeProvider({ tokenPolicy: false });
    const h = await makeHarness({ 'a.md': '內容 a', 'b.md': '內容 b' }, provider);
    h.settings.excludePatterns = ['Private/'];
    await h.indexer.rebuild();
    provider.embedCalls = 0;
    // Obsidian changes the path of the same TFile, then fires the event.
    const move = (from: string, to: string) => {
        const e = h.files.get(from)!;
        h.files.delete(from);
        e.file.path = to;
        h.files.set(to, e);
        return e.file;
    };
    return { ...h, provider, move };
};

describe('moving a note into an excluded folder', () => {
    it('drops its row and embeds nothing; moving it out indexes it again', async () => {
        const h = await setup();
        await h.indexer.renameNote('a.md', 'Private/a.md', h.move('a.md', 'Private/a.md'));
        expect(h.store.listNotePaths()).toEqual(['b.md']);
        expect(h.provider.embedCalls).toBe(0);
        await h.indexer.renameNote('Private/a.md', 'a.md', h.move('Private/a.md', 'a.md'));
        expect(h.store.listNotePaths().sort()).toEqual(['a.md', 'b.md']);
    });
    it('an edit still waiting on its timer does not bring it back', async () => {
        const h = await setup();
        const file = h.move('a.md', 'Private/a.md');
        await h.indexer.renameNote('a.md', 'Private/a.md', file);
        await h.indexer.indexSingleFile(file); // what the 2 s timer calls
        expect(h.store.listNotePaths()).toEqual(['b.md']);
        expect(h.provider.embedCalls).toBe(0);
    });
    it('a move while the note is being embedded does not write it', async () => {
        const h = await setup();
        const embed = h.provider.embed;
        let moved = false;
        h.provider.embed = async (texts, ...rest) => {
            if (!moved) {
                moved = true;
                await h.indexer.renameNote('a.md', 'Private/a.md', h.move('a.md', 'Private/a.md'));
            }
            return embed(texts, ...rest);
        };
        await h.indexer.indexSingleFile(h.files.get('a.md')!.file);
        expect(moved).toBe(true);
        expect(h.store.listNotePaths()).toEqual(['b.md']);
    });
    it('Update index clears a row collected by an earlier version', async () => {
        const h = await setup();
        h.move('a.md', 'Private/a.md');
        const vec = new Float32Array([1, 0]);
        h.store.deleteNote('a.md');
        h.store.upsertNote({ path: 'Private/a.md', mtime: 1, title: 'a', description: null, tier: 'hot', bodyVec: vec, bodyDim: 2, indexedAt: 1, descVec: null });
        await h.indexer.update();
        expect(h.store.listNotePaths()).toEqual(['b.md']);
    });
});
