/** 046 D3: a note moved into an excluded folder leaves the index and is not embedded again. */
import { describe, it, expect, vi } from 'vitest';
import { t as tr } from '../src/i18n';
import { makeHarness, makeProvider } from './helpers/indexerHarness';

const notices: string[] = [];
vi.mock('obsidian', async (orig) => ({
    ...(await orig<object>()),
    Notice: class {
        constructor(msg?: unknown) { notices.push(String(msg)); }
        setMessage() { return this; }
        hide() {}
    },
}));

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
    // before: b.md is still waiting its turn. during: its first batch is out.
    it.each([['rebuild', 'before'], ['update', 'before'], ['rebuild', 'during'], ['update', 'during'], ['single', 'during']] as const)(
        '%s: a note moved away %s its own embedding sends nothing more and is not counted', async (mode, when) => {
            const provider = makeProvider({ tokenPolicy: false });
            const h = await makeHarness({ 'a.md': '內容 a', 'b.md': 'SECRET '.repeat(9000) }, provider);
            h.settings.excludePatterns = ['Private/'];
            const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
            const events: string[] = [];
            h.indexer.onMutation = (type, path) => { events.push(`${type} ${path}`); };
            notices.length = 0;
            const embed = provider.embed;
            let moved = false;
            let sentAfterMove = 0;
            provider.embed = async (texts, ...rest) => {
                const secret = texts.some((x) => x.includes('SECRET'));
                if (moved && secret) sentAfterMove++;
                if (!moved && secret === (when === 'during')) {
                    moved = true;
                    const e = h.files.get('b.md')!;
                    h.files.delete('b.md');
                    e.file.path = 'Private/b.md';
                    h.files.set('Private/b.md', e);
                    await h.indexer.renameNote('b.md', 'Private/b.md', e.file);
                }
                return embed(texts, ...rest);
            };
            if (mode === 'single') await h.indexer.indexSingleFile(h.files.get('b.md')!.file);
            else await h.indexer[mode]();
            expect(moved).toBe(true);
            expect(sentAfterMove).toBe(0);
            expect(h.store.listNotePaths()).toEqual(mode === 'single' ? [] : ['a.md']);
            expect(events).not.toContain('upsert Private/b.md');
            if (mode === 'rebuild') expect(debug.mock.calls.flat().join('\n')).toContain('rebuild complete — 1 notes (0 failed');
            const hot = h.store.getNote('a.md')?.tier === 'hot' ? 1 : 0;
            if (mode === 'rebuild') expect(notices).toContain(tr.noticeIndexDone(1, hot, 1 - hot, 0));
            if (mode === 'update') expect(notices).toContain(tr.noticeUpdated(1, 1, hot));
            debug.mockRestore();
        });
    it('a move during the last embedding call does not write it', async () => {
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
    it('a move while the description is next stops before sending it', async () => {
        const provider = makeProvider({ tokenPolicy: false });
        const h = await makeHarness({ 'a.md': '內容 a' }, provider);
        h.settings.excludePatterns = ['Private/'];
        (h.indexer as unknown as { extractDescription: () => string }).extractDescription = () => '這是一段夠長的描述文字，會單獨送出';
        const embed = provider.embed;
        provider.embed = async (texts, ...rest) => {
            const e = h.files.get('a.md');
            if (e) { h.files.delete('a.md'); e.file.path = 'Private/a.md'; h.files.set('Private/a.md', e); }
            return embed(texts, ...rest);
        };
        await h.indexer.indexSingleFile(h.files.get('a.md')!.file);
        expect(provider.embedCalls).toBe(1);
        expect(h.store.listNotePaths()).toEqual([]);
    });
    // Settings saves the exclusion box on every keystroke.
    it.each(['rebuild', 'update'] as const)('%s keeps the rules it started with while the user is typing new ones', async (mode) => {
        const provider = makeProvider({ tokenPolicy: false });
        const h = await makeHarness({ 'a.md': '內容 a', 'plan.md': '內容 plan' }, provider);
        const embed = provider.embed;
        provider.embed = async (texts, ...rest) => {
            const out = await embed(texts, ...rest);
            if (provider.embedCalls === 1) h.settings.excludePatterns = ['p'];
            if (provider.embedCalls === 2) h.settings.excludePatterns = ['private/'];
            return out;
        };
        await h.indexer[mode]();
        expect(h.store.listNotePaths().sort()).toEqual(['a.md', 'plan.md']);
    });
    it('the description backfill does not send a note that moved away while it waited', async () => {
        const provider = makeProvider({ tokenPolicy: false });
        const names = Array.from({ length: 40 }, (_, i) => `n${i}.md`);
        const h = await makeHarness(Object.fromEntries(names.map((n) => [n, `內容 ${n}`])), provider);
        h.settings.excludePatterns = ['Private/'];
        await h.indexer.rebuild();
        for (const n of names) h.store.upsertNote({ ...h.store.getNote(n)!, description: `DESC-${n} 夠長的描述文字`, descVec: null });
        const last = h.store.listDescBackfillPending(1).at(-1)!.path;
        const sent: string[] = [];
        const embed = provider.embed;
        provider.embed = async (texts, ...rest) => {
            sent.push(...texts);
            const e = h.files.get(last);
            if (e) {
                h.files.delete(last);
                e.file.path = `Private/${last}`;
                h.files.set(e.file.path, e);
                await h.indexer.renameNote(last, e.file.path, e.file);
            }
            return embed(texts, ...rest);
        };
        await h.indexer.update();
        expect(sent.length).toBe(39);
        expect(sent.join()).not.toContain(`DESC-${last} `);
    });
    it('an empty note that moved away is not counted as empty or failed', async () => {
        const provider = makeProvider({ tokenPolicy: false });
        const h = await makeHarness({ 'a.md': '內容 a', 'b.md': '' }, provider);
        h.settings.excludePatterns = ['Private/'];
        notices.length = 0;
        const embed = provider.embed;
        provider.embed = async (texts, ...rest) => {
            const e = h.files.get('b.md');
            if (e) { h.files.delete('b.md'); e.file.path = 'Private/b.md'; h.files.set('Private/b.md', e); }
            return embed(texts, ...rest);
        };
        await h.indexer.rebuild();
        expect(notices).not.toContain(tr.noticeEmptySkipped(1));
        const hot = h.store.getNote('a.md')!.tier === 'hot' ? 1 : 0;
        expect(notices).toContain(tr.noticeIndexDone(1, hot, 1 - hot, 0));
    });
    it('an empty exclusion rule excludes nothing', async () => {
        const h = await setup();
        h.settings.excludePatterns = [''];
        expect(h.indexer.shouldExclude('a.md')).toBe(false);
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
