/**
 * 044 T4: renderMocGrouped baseline. The first snapshot pins the output the
 * sidebar MOC produces today; later changes must not update it (A5).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderMocGrouped, type NoteForMoc } from '../src/moc-generator';
import type { MocGroupedResult } from '../src/types';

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
