/**
 * 044 T5: runMocFlow, the MOC flow moved out of SearchView. Expected flat
 * output for search / Discover is written from the pre-move buildMoc
 * (search-view.ts at 51340d1, :832-920) so the move cannot drift it.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TFile } from 'obsidian';
import { isGeneratedMoc, runMocFlow, sidebarMocSource, type MocItem, type MocSource } from '../src/moc/mocFlow';
import { DEFAULT_SETTINGS } from '../src/types';
import { t } from '../src/i18n';

const notices: string[] = [];
vi.mock('obsidian', async (orig) => ({
    ...(await orig<object>()),
    Notice: class {
        constructor(msg?: unknown) { notices.push(String(msg)); }
        setMessage() { return this; }
        hide() {}
    },
}));
// Grouped path: naming always fails (fallback names); clustering is set per test.
vi.mock('../src/utils', async (orig) => ({
    ...(await orig<object>()),
    requestLlmJson: vi.fn().mockRejectedValue(new Error('naming offline')),
}));
const clusterState: { clusters: { label: number; noteIndices: number[] }[]; degenerate: boolean; throws?: boolean } = {
    clusters: [],
    degenerate: false,
};
vi.mock('../src/clustering', async (orig) => ({
    ...(await orig<object>()),
    clusterEmbeddings: () => {
        if (clusterState.throws) throw new Error('clustering broke');
        return clusterState.clusters.map(c => ({ ...c, noteIndices: [...c.noteIndices] }));
    },
    shouldFallbackToFlat: () => clusterState.degenerate,
}));

function mkFile(path: string): TFile {
    const f = new TFile();
    f.path = path;
    f.basename = path.replace(/^.*\//, '').replace(/\.md$/, '');
    return f;
}

interface World {
    written: Map<string, string>;
    opened: string[];
    ctx: Parameters<typeof runMocFlow>[0];
}

function world(paths: string[], opts: { active?: string; indexed?: string[]; fm?: Record<string, Record<string, unknown>> } = {}): World {
    const files = new Map(paths.map(p => [p, mkFile(p)]));
    const written = new Map<string, string>();
    const opened: string[] = [];
    const indexed = new Set(opts.indexed ?? paths);
    const app = {
        vault: {
            getAbstractFileByPath: (p: string) => files.get(p) ?? (written.has(p) ? mkFile(p) : null),
            cachedRead: async (f: TFile) => `# Heading\nbody of ${f.basename}`,
            create: async (p: string, c: string) => { written.set(p, c); },
            modify: async (f: TFile, c: string) => { written.set(f.path, c); },
        },
        metadataCache: {
            getFileCache: () => ({ frontmatter: {} }),
            getCache: (p: string) => ({ frontmatter: opts.fm?.[p] ?? {} }),
        },
        workspace: {
            getActiveFile: () => (opts.active ? files.get(opts.active) ?? null : null),
            getLeaf: () => ({ openFile: async (f: TFile) => { opened.push(f.path); } }),
        },
    };
    const store = {
        getNote: (p: string) => (indexed.has(p) ? { path: p, title: `Stored ${p}`, description: null } : null),
        getNoteVec: (p: string) => (indexed.has(p) ? new Float32Array([1, 0]) : null),
    };
    return {
        written,
        opened,
        ctx: { app: app as never, store: store as never, settings: { ...DEFAULT_SETTINGS } },
    };
}

const item = (path: string, title: string, score: number, tier: 'hot' | 'cold' = 'hot'): MocItem =>
    ({ path, title, tags: [], score, tier });

const only = (w: World): string => {
    expect(w.written.size).toBe(1);
    return [...w.written.values()][0].replace(/^pubDate: .*$/m, 'pubDate: <pinned>');
};

/** The pre-move flat MOC, line for line (search-view.ts@51340d1 :866-905). */
function oldFlat(title: string, desc: string, tag: string, groups: { hot: string[]; cold: string[] }): string {
    const lines = ['---', `title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(desc)}`, 'pubDate: <pinned>',
        'category: MOC', 'tags:', '  - MOC', `  - ${tag}`, '---', '', `# ${title}`, ''];
    if (groups.hot.length) { lines.push('## Hot', ''); for (const l of groups.hot) lines.push(l, ''); }
    if (groups.cold.length) { lines.push('## Cold', ''); for (const l of groups.cold) lines.push(l, ''); }
    return lines.join('\n');
}

beforeEach(() => {
    notices.length = 0;
    clusterState.clusters = [];
    clusterState.degenerate = false;
    clusterState.throws = false;
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 12, 0));
});
afterEach(() => {
    vi.useRealTimers();
});

const three = [item('a.md', 'Alpha', 0.9), item('c.md', 'Charlie', 0.8, 'cold'), item('b.md', 'Bravo', 0.7)];

describe('runMocFlow flat path, sidebar sources unchanged', () => {
    it('search, under 5 results: old title, tag, score per line, flat-file name, opened', async () => {
        const w = world(['a.md', 'b.md', 'c.md']);
        const src: MocSource = { kind: 'search', groupedQuery: 'trip', flatQuery: 'trip' };
        await runMocFlow(w.ctx, three, src);
        expect(notices).toEqual([t.mocTooFewResults, t.mocCreated('MOC-20261208-1200.md')]);
        expect([...w.written.keys()]).toEqual(['MOC-20261208-1200.md']);
        expect(w.opened).toEqual(['MOC-20261208-1200.md']);
        expect(only(w)).toBe(oldFlat(t.mocTitleSearch('trip'), t.mocDescSearch('trip'), 'search', {
            hot: ['- [[a|Alpha]] (0.90) — body of a', '- [[b|Bravo]] (0.70) — body of b'],
            cold: ['- [[c|Charlie]] (0.80) — body of c'],
        }));
    });

    it('search with an empty flat query keeps the date title (?? vs || kept apart)', async () => {
        const w = world(['a.md', 'b.md', 'c.md']);
        await runMocFlow(w.ctx, three, { kind: 'search', groupedQuery: 'Search', flatQuery: '' });
        expect(only(w)).toContain('\n# MOC 2026-12-08\n');
        expect(only(w)).toContain('description: ""\n');
    });

    it('discover current: titled by the open note, via the store title', async () => {
        const w = world(['a.md', 'b.md', 'c.md', 'open.md'], { active: 'open.md' });
        await runMocFlow(w.ctx, three, { kind: 'discover', mode: 'current' });
        expect(only(w)).toBe(oldFlat(t.mocTitleRelated('Stored open.md'), t.mocDescRelated('Stored open.md'), 'discover-current', {
            hot: ['- [[a|Alpha]] (0.90) — body of a', '- [[b|Bravo]] (0.70) — body of b'],
            cold: ['- [[c|Charlie]] (0.80) — body of c'],
        }));
    });

    it('discover global', async () => {
        const w = world(['a.md', 'b.md', 'c.md']);
        await runMocFlow(w.ctx, three, { kind: 'discover', mode: 'global' });
        expect(only(w)).toBe(oldFlat(t.mocTitleGlobal, t.mocDescGlobal, 'discover-global', {
            hot: ['- [[a|Alpha]] (0.90) — body of a', '- [[b|Bravo]] (0.70) — body of b'],
            cold: ['- [[c|Charlie]] (0.80) — body of c'],
        }));
    });

    it('search over 100: blocked with the search notice, nothing written', async () => {
        const many = Array.from({ length: 101 }, (_, i) => item(`n${i}.md`, `N${i}`, 0.5));
        const w = world(many.map(m => m.path));
        await runMocFlow(w.ctx, many, { kind: 'search', groupedQuery: 'q', flatQuery: 'q' });
        expect(notices).toEqual([t.mocTooManyResults(101)]);
        expect(w.written.size).toBe(0);
    });

    it('no results: notice only', async () => {
        const w = world([]);
        await runMocFlow(w.ctx, [], { kind: 'search', groupedQuery: 'q', flatQuery: 'q' });
        expect(notices).toEqual([t.mocNoResults]);
        expect(w.written.size).toBe(0);
    });
});

describe('runMocFlow selection (044 D4)', () => {
    it('under 5: selection notice, selection title and description, no scores, by title within tier', async () => {
        const w = world(['a.md', 'b.md', 'c.md']);
        const unsorted = [three[2], three[1], three[0]];
        await runMocFlow(w.ctx, unsorted, { kind: 'selection' });
        expect(notices[0]).toBe(t.mocSelectionTooFew(3));
        expect(only(w)).toBe(oldFlat(t.mocTitleSelection(3), t.mocDescSelectionFlat(3), 'selection', {
            hot: ['- [[a|Alpha]] — body of a', '- [[b|Bravo]] — body of b'],
            cold: ['- [[c|Charlie]] — body of c'],
        }));
    });

    it('over 100: selection notice, nothing written', async () => {
        const many = Array.from({ length: 101 }, (_, i) => item(`n${i}.md`, `N${i}`, 0));
        const w = world(many.map(m => m.path));
        await runMocFlow(w.ctx, many, { kind: 'selection' });
        expect(notices).toEqual([t.mocSelectionTooMany(101)]);
        expect(w.written.size).toBe(0);
    });

    const five = ['e', 'b', 'd', 'a', 'c'].map(x => item(`${x}.md`, x.toUpperCase(), 0));

    it('grouped: label title, source: selection, groups ordered by title', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const w = world(five.map(f => f.path));
        await runMocFlow(w.ctx, five, { kind: 'selection' });
        const out = only(w);
        expect(out).toContain(`\n# ${t.mocTitleSelection(5)}\n`);
        expect(out).toContain('\nsource: selection\n');
        expect(out).not.toContain('source_query');
        expect(out).toContain('- [[b|B]]\n- [[d|D]]\n- [[e|E]]');
        expect(out).toContain('- [[a|A]]\n- [[c|C]]');
        expect([...w.written.keys()]).toEqual(['MOC-20261208-1200-grouped.md']);
    });

    it('grouped, search source: query title and source_query, score order', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const scored = five.map((f, i) => ({ ...f, score: 0.9 - i * 0.1 }));
        const w = world(five.map(f => f.path));
        await runMocFlow(w.ctx, scored, { kind: 'search', groupedQuery: 'trip', flatQuery: 'trip' });
        const out = only(w);
        expect(out).toContain(`\n# ${t.mocTitleSearch('trip')}\n`);
        expect(out).toContain('\nsource_query: "trip"\n');
        expect(out).toContain('- [[e|E]]\n- [[b|B]]\n- [[d|D]]');
        expect(notices).toEqual([
            t.mocClusteringStatus(0, 5),
            t.mocCreated('MOC-20261208-1200-grouped.md'),
            t.mocNamingFailed('naming offline'),
        ]);
        expect(w.opened).toEqual(['MOC-20261208-1200-grouped.md']);
    });

    it('degenerate clustering: degenerate notice, then the flat selection MOC', async () => {
        clusterState.degenerate = true;
        const w = world(five.map(f => f.path));
        await runMocFlow(w.ctx, five, { kind: 'selection' });
        expect(notices).toContain(t.mocClusteringDegenerate);
        expect([...w.written.keys()]).toEqual(['MOC-20261208-1200.md']);
        expect(only(w)).toBe(oldFlat(t.mocTitleSelection(5), t.mocDescSelectionFlat(5), 'selection', {
            hot: ['A', 'B', 'C', 'D', 'E'].map(x => `- [[${x.toLowerCase()}|${x}]] — body of ${x.toLowerCase()}`),
            cold: [],
        }));
    });

    it('fewer than 5 notes with vectors: no too-few notice for a selection, flat lists all items', async () => {
        const w = world(five.map(f => f.path), { indexed: ['a.md', 'b.md'] });
        await runMocFlow(w.ctx, five, { kind: 'selection' });
        expect(notices).not.toContain(t.mocTooFewResults);
        expect(notices.some(n => n === t.mocSelectionTooFew(5) || n === t.mocSelectionTooFew(2))).toBe(false);
        expect(only(w)).toContain(`\n# ${t.mocTitleSelection(5)}\n`);
    });
});

describe('runMocFlow sidebar paths not reached by selection (044 T5 review)', () => {
    const five = ['e', 'b', 'd', 'a', 'c'].map((x, i) => item(`${x}.md`, x.toUpperCase(), 0.9 - i * 0.1));

    it('search, fewer than 5 with vectors: too-few notice kept, flat MOC of all results', async () => {
        const w = world(five.map(f => f.path), { indexed: ['a.md', 'b.md'] });
        await runMocFlow(w.ctx, five, { kind: 'search', groupedQuery: 'trip', flatQuery: 'trip' });
        expect(notices).toEqual([t.mocTooFewResults, t.mocCreated('MOC-20261208-1200.md')]);
        expect(only(w)).toContain(`\n# ${t.mocTitleSearch('trip')}\n`);
        expect(only(w)).toContain('- [[e|E]] (0.90) — body of e');
    });

    it('discover current, grouped: source_query is the open note basename', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const w = world([...five.map(f => f.path), 'notes/open note.md'], { active: 'notes/open note.md' });
        await runMocFlow(w.ctx, five, { kind: 'discover', mode: 'current' });
        expect(only(w)).toContain('\nsource_query: "open note"\n');
    });

    it('grouped failure other than degenerate: LLM-unavailable notice, nothing written', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const w = world(five.map(f => f.path));
        // A failure inside generation (not the write; that has its own notice).
        clusterState.throws = true;
        vi.spyOn(console, 'error').mockImplementation(() => {});
        await runMocFlow(w.ctx, five, { kind: 'search', groupedQuery: 'trip', flatQuery: 'trip' });
        expect(notices[notices.length - 1]).toBe(t.mocLlmUnavailable);
        expect(w.written.size).toBe(0);
    });
});

describe('sidebarMocSource (044 T5 review)', () => {
    it('discover tab: mode only', () => {
        expect(sidebarMocSource('discover', 'global', 'q', 'x')).toEqual({ kind: 'discover', mode: 'global' });
    });
    it('search: snapshot wins for both queries', () => {
        expect(sidebarMocSource('search', 'current', 'trip', 'typing')).toEqual({ kind: 'search', groupedQuery: 'trip', flatQuery: 'trip' });
    });
    it('empty snapshot: grouped falls through (||), flat keeps "" (??)', () => {
        expect(sidebarMocSource('search', 'current', '', 'typing')).toEqual({ kind: 'search', groupedQuery: 'typing', flatQuery: '' });
    });
    it('no snapshot: both use the input box; grouped falls back to "Search" when empty', () => {
        expect(sidebarMocSource('search', 'current', undefined, 'typing')).toEqual({ kind: 'search', groupedQuery: 'typing', flatQuery: 'typing' });
        expect(sidebarMocSource('search', 'current', undefined, '')).toEqual({ kind: 'search', groupedQuery: 'Search', flatQuery: '' });
    });
});

describe('044 dogfood fixes', () => {
    const five = ['e', 'b', 'd', 'a', 'c'].map(x => item(`${x}.md`, x.toUpperCase(), 0));

    it('file name and date title use the local date, not UTC (00:37 local)', async () => {
        vi.setSystemTime(new Date(2026, 11, 9, 0, 37));
        const w = world(['a.md', 'b.md', 'c.md']);
        await runMocFlow(w.ctx, three, { kind: 'search', groupedQuery: 'Search', flatQuery: '' });
        expect([...w.written.keys()]).toEqual(['MOC-20261209-0037.md']);
        expect(only(w)).toContain('\n# MOC 2026-12-09\n');
    });

    it('grouped file name uses the local date too', async () => {
        vi.setSystemTime(new Date(2026, 11, 9, 0, 37));
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const w = world(five.map(f => f.path));
        await runMocFlow(w.ctx, five, { kind: 'selection' });
        expect([...w.written.keys()]).toEqual(['MOC-20261209-0037-grouped.md']);
    });

    it('flat preview is one line, so each note stays one list item', async () => {
        const w = world(['a.md', 'b.md', 'c.md']);
        (w.ctx.app.vault as { cachedRead: unknown }).cachedRead =
            async () => '# Heading\nFirst paragraph.\n\nSecond   paragraph.\nThird line.';
        await runMocFlow(w.ctx, three, { kind: 'selection' });
        expect(only(w)).toContain('- [[a|Alpha]] — First paragraph. Second paragraph. Third line.\n');
    });

    it('selection, grouped: unnamed group has no intro; "other" says nothing about a query', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: -1, noteIndices: [3, 4] }];
        const w = world(five.map(f => f.path));
        await runMocFlow(w.ctx, five, { kind: 'selection' });
        const out = only(w);
        expect(out).not.toContain(t.mocMiscIntro);
        expect(out).toContain(`## ${t.mocFallbackGroup(1)}: B\n- [[b|B]]`);
        expect(out).toContain(`## ${t.mocMiscellaneous}\n${t.mocMiscIntroSelection}\n`);
    });

    it('search, grouped: intros keep the query wording', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: -1, noteIndices: [3, 4] }];
        const w = world(five.map(f => f.path));
        await runMocFlow(w.ctx, five, { kind: 'search', groupedQuery: 'trip', flatQuery: 'trip' });
        const out = only(w);
        expect(out).toContain(`: E\n${t.mocMiscIntro}\n`);
        expect(out).toContain(`## ${t.mocMiscellaneous}\n${t.mocMiscIntro}\n`);
        expect(out).not.toContain(t.mocMiscIntroSelection);
    });

    it('cluster naming waits 60 s', async () => {
        const { requestLlmJson } = await import('../src/utils');
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const w = world(five.map(f => f.path));
        await runMocFlow(w.ctx, five, { kind: 'selection' });
        const calls = vi.mocked(requestLlmJson).mock.calls;
        expect(calls.length).toBeGreaterThan(0);
        expect(calls.at(-1)?.[3]).toEqual({ timeoutMs: 60000 });
    });
});

describe('flat MOC write failure (044, before ship)', () => {
    it('says so instead of rejecting; no created notice, nothing opened', async () => {
        const w = world(['a.md', 'b.md', 'c.md']);
        (w.ctx.app.vault as { create: unknown }).create = async () => { throw new Error('disk full'); };
        const err = vi.spyOn(console, 'error').mockImplementation(() => {});
        await expect(runMocFlow(w.ctx, three, { kind: 'selection' })).resolves.toBeUndefined();
        expect(notices).toContain(t.mocWriteFailed);
        expect(notices).not.toContain(t.mocCreated('MOC-20261208-1200.md'));
        expect(w.opened).toEqual([]);
        expect(err).toHaveBeenCalled();
        err.mockRestore();
    });
});

describe('grouped MOC write failure (044, before ship)', () => {
    it('says the write failed, not that AI curation is unavailable', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const five = ['e', 'b', 'd', 'a', 'c'].map(x => item(`${x}.md`, x.toUpperCase(), 0));
        const w = world(five.map(f => f.path));
        (w.ctx.app.vault as { create: unknown }).create = async () => { throw new Error('disk full'); };
        const err = vi.spyOn(console, 'error').mockImplementation(() => {});
        await runMocFlow(w.ctx, five, { kind: 'selection' });
        expect(notices).toContain(t.mocWriteFailed);
        expect(notices).not.toContain(t.mocLlmUnavailable);
        expect(notices).not.toContain(t.mocCreated('MOC-20261208-1200-grouped.md'));
        expect(w.opened).toEqual([]);
        err.mockRestore();
    });
});

describe('earlier MOC files are left out (046 D2)', () => {
    /** Just enough YAML for what the two writers emit: `key: value` and `  - item`. */
    const parse = (md: string): Record<string, unknown> => {
        const fm: Record<string, unknown> = {};
        let list: string[] = [];
        for (const l of md.split('\n---')[0].split('\n').slice(1)) {
            const li = /^ {2}- (.*)$/.exec(l);
            if (li) { list.push(li[1]); continue; }
            const kv = /^(\w+):\s*(.*)$/.exec(l);
            if (!kv) throw new Error(`unparsed line: ${l}`);
            if (kv[2] === '') fm[kv[1]] = list = [];
            else fm[kv[1]] = /^["\d]/.test(kv[2]) && !/^\d+-/.test(kv[2]) ? JSON.parse(kv[2]) : kv[2];
        }
        return fm;
    };
    const notes = ['a', 'b', 'c', 'd', 'e'].map((x) => item(`${x}.md`, x.toUpperCase(), 0.9));
    const mocs = [1, 2, 3, 4, 5].map((i) => item(`old${i}.md`, `Old ${i}`, 0.8));
    const mixed = mocs.flatMap((m, i) => [m, notes[i]]);
    const fm = Object.fromEntries(mocs.map((m, i) => [m.path, i % 2 ? { moc_version: 2 } : { category: 'MOC', tags: ['MOC', 'search'] }]));
    const search: MocSource = { kind: 'search', groupedQuery: 'q', flatQuery: 'q' };
    const paths = mixed.map((m) => m.path);

    it.each<[string, MocSource]>([['search', search], ['discover current', { kind: 'discover', mode: 'current' }], ['discover global', { kind: 'discover', mode: 'global' }], ['selection', { kind: 'selection' }]])(
        'recognises what the flat and grouped writers really produce (%s)', async (_n, src) => {
            clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
            for (const items of [notes.slice(0, 3), notes]) {
                const w = world(notes.map((n) => n.path));
                await runMocFlow(w.ctx, items, src);
                expect([...w.written.keys()][0].includes('grouped')).toBe(items.length === 5);
                expect(isGeneratedMoc(parse([...w.written.values()][0]))).toBe(true);
            }
        });
    it('keeps MOCs people wrote themselves', () => {
        for (const own of [undefined, {}, { category: 'MOC' }, { tags: ['MOC'] }, { category: 'MOC', tags: ['search'] }, { category: 'MOC', tags: ['MOC', '旅遊'] }, { category: 'note', tags: ['MOC', 'search'] }, { tags: 'MOC, search' }])
            expect(isGeneratedMoc(own)).toBe(false);
    });
    it('search: 5 of 10 are earlier MOCs, so only the 5 notes are grouped and it says so', async () => {
        clusterState.clusters = [{ label: 0, noteIndices: [0, 1, 2] }, { label: 1, noteIndices: [3, 4] }];
        const w = world(paths, { fm });
        await runMocFlow(w.ctx, mixed, search);
        expect(notices[0]).toBe(t.mocSkippedGenerated(5));
        expect(notices).toContain(t.mocClusteringStatus(0, 5));
        expect(only(w)).toContain('[[a|A]]');
        expect(only(w)).not.toContain('old');
    });
    it('the size limits count what is left', async () => {
        const w = world(paths, { fm });
        await runMocFlow(w.ctx, mixed.slice(0, 6), search);
        expect(notices.slice(0, 2)).toEqual([t.mocSkippedGenerated(3), t.mocTooFewResults]);
        expect(only(w)).not.toContain('old');
    });
    it('nothing but earlier MOCs: both notices, nothing written', async () => {
        const w = world(paths, { fm });
        await runMocFlow(w.ctx, mocs, search);
        expect(notices).toEqual([t.mocSkippedGenerated(5), t.mocNoResults]);
        expect(w.written.size).toBe(0);
    });
    it('a selection keeps every note the user picked', async () => {
        clusterState.degenerate = true;
        const w = world(paths, { fm });
        await runMocFlow(w.ctx, mixed, { kind: 'selection' });
        expect(notices).not.toContain(t.mocSkippedGenerated(5));
        expect(only(w).match(/^- /gm)).toHaveLength(10);
    });
});
