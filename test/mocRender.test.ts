/**
 * 044 T4: renderMocGrouped baseline. The first snapshot pins the output the
 * sidebar MOC produces today; later changes must not update it (A5).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderMocGrouped, generateMocGrouped, type NoteForMoc } from '../src/moc-generator';
import { DEFAULT_SETTINGS, type MocGroupedResult } from '../src/types';

// A6: naming always fails (fallback names), clustering returns one fixed
// group. Partial mock keeps toWikilink / formatLocalDateTime real, which the
// A5 baseline renders with. clusterEmbeddings returns a fresh object per call
// because generateMocGrouped sorts noteIndices in place.
vi.mock('../src/utils', async (orig) => ({
    ...(await orig<object>()),
    requestLlmJson: vi.fn().mockRejectedValue(new Error('naming offline')),
}));
vi.mock('../src/clustering', () => ({
    clusterEmbeddings: () => [{ label: 0, noteIndices: [0, 1, 2] }],
    shouldFallbackToFlat: () => false,
}));

const mkNote = (i: number, title: string): NoteForMoc => ({
    path: `notes/n${i}.md`,
    title,
    description: '',
    score: 0.9 - i * 0.1,
    embedding: [1, 0],
    tier: 'hot',
    tags: [],
});

const notes: NoteForMoc[] = [
    mkNote(0, 'Trail shoes'),
    mkNote(1, 'Rain shell'),
    mkNote(2, 'Sourdough starter'),
    mkNote(3, 'Oven temperature'),
    mkNote(4, 'Loose idea'),
];

/** pubDate carries the machine's UTC offset; pin it so the snapshot holds in any time zone. */
const render = (...args: Parameters<typeof renderMocGrouped>) =>
    renderMocGrouped(...args).replace(/^pubDate: .*$/m, 'pubDate: "<pinned>"');

const result: MocGroupedResult = {
    clusters: [
        { label: 0, noteIndices: [0, 1], title: 'Hiking gear', intro: 'What to bring on the trail.', isFallback: false },
        { label: 1, noteIndices: [2, 3], title: 'Baking', intro: '', isFallback: true },
    ],
    miscellaneous: { label: -1, noteIndices: [4], title: 'Other', intro: 'Notes that fit no group.', isFallback: false },
    totalNotes: 5,
    query: 'weekend plans',
};

describe('renderMocGrouped（044 T4）', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 8, 12, 0));
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('A5 基準：不給 label 的輸出（側邊欄 MOC 現況）', () => {
        expect(render(result, notes)).toMatchInlineSnapshot(`
          "---
          pubDate: "<pinned>"
          description: "Topic-grouped MOC from query: weekend plans"
          source_query: "weekend plans"
          moc_version: 2
          cluster_count: 3
          total_notes: 5
          ---

          # MOC: weekend plans

          ## Hiking gear
          What to bring on the trail.

          - [[notes/n0|Trail shoes]]
          - [[notes/n1|Rain shell]]

          ## Baking
          - [[notes/n2|Sourdough starter]]
          - [[notes/n3|Oven temperature]]

          ---

          ## Other
          Notes that fit no group.

          - [[notes/n4|Loose idea]]
          "
        `);
    });
});

describe('renderMocGrouped label（044 D4，A5）', () => {
    it('給 label 時換掉標題與描述，不寫 source_query，改寫 source: selection', () => {
        const out = render(result, notes, { title: 'MOC：選取的 5 篇筆記', description: '主題分群的 MOC，來自選取的 5 篇筆記' });
        expect(out).toContain('# MOC：選取的 5 篇筆記\n');
        expect(out).toContain('description: "主題分群的 MOC，來自選取的 5 篇筆記"\n');
        expect(out).toContain('\nsource: selection\n');
        expect(out).not.toContain('source_query');
        expect(out).not.toContain('weekend plans');
    });
});

describe('generateMocGrouped order（044 D4，A6）', () => {
    const fruit: NoteForMoc[] = [
        { ...mkNote(0, 'cherry'), score: 0.9 },
        { ...mkNote(1, 'apple'), score: 0.5 },
        { ...mkNote(2, 'banana'), score: 0.7 },
    ];
    const run = (order?: 'score' | 'title') => generateMocGrouped({
        notes: fruit,
        query: 'selection',
        settings: { ...DEFAULT_SETTINGS },
        ...(order ? { order } : {}),
    });
    const titles = (r: MocGroupedResult) => r.clusters[0].noteIndices.map(i => fruit[i].title);

    it('order: "title" → 群內按標題', async () => {
        expect(titles(await run('title'))).toEqual(['apple', 'banana', 'cherry']);
    });
    it('不給 order → 依分數高到低（搜尋現況）', async () => {
        expect(titles(await run())).toEqual(['cherry', 'banana', 'apple']);
    });
    it('order: "score" 與不給相同', async () => {
        expect(titles(await run('score'))).toEqual(['cherry', 'banana', 'apple']);
    });
});
