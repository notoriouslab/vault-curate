import { describe, it, expect } from 'vitest';
import {
    planSelection,
    classifyDescriptionTargets,
    SELECTION_CAP,
    type SelectedEntry,
} from '../src/utils/selectionPlan';

const note = (path: string): SelectedEntry => ({ path, isFile: true, extension: 'md' });
const folder = (path: string): SelectedEntry => ({ path, isFile: false, extension: '' });
const file = (path: string, extension: string): SelectedEntry => ({ path, isFile: true, extension });
const notes = (n: number): SelectedEntry[] =>
    Array.from({ length: n }, (_, i) => note(`notes/n${String(i).padStart(2, '0')}.md`));

describe('planSelection（044 D1，A1）', () => {
    it('drops folders and non-markdown files, counting them as skipped', () => {
        const p = planSelection([note('a.md'), folder('x'), file('b.png', 'png'), note('c.md')]);
        expect(p.notes).toEqual(['a.md', 'c.md']);
        expect(p.skipped).toBe(2);
        expect(p.showPath).toBe(true);
        expect(p.showMulti).toBe(true);
        expect(p.overCap).toBe(false);
    });

    it('a folder named like a note is still a folder', () => {
        const p = planSelection([{ path: 'x.md', isFile: false, extension: 'md' }, note('a.md')]);
        expect(p.notes).toEqual(['a.md']);
        expect(p.skipped).toBe(1);
    });

    it('one note left: no path, no multi-note actions', () => {
        const p = planSelection([note('a.md'), folder('x')]);
        expect(p.notes).toEqual(['a.md']);
        expect(p.showPath).toBe(false);
        expect(p.showMulti).toBe(false);
    });

    it('no notes at all', () => {
        const p = planSelection([folder('x'), file('b.png', 'png')]);
        expect(p.notes).toEqual([]);
        expect(p.skipped).toBe(2);
        expect(p.showPath).toBe(false);
        expect(p.showMulti).toBe(false);
    });

    it('three notes: multi-note actions but no path', () => {
        const p = planSelection(notes(3));
        expect(p.showPath).toBe(false);
        expect(p.showMulti).toBe(true);
    });

    it('the cap is 12: 12 is allowed, 13 is over', () => {
        expect(SELECTION_CAP).toBe(12);
        expect(planSelection(notes(12)).overCap).toBe(false);
        expect(planSelection(notes(13)).overCap).toBe(true);
    });

    it('the cap counts notes only, not skipped entries', () => {
        const entries = [...notes(12), folder('x'), file('b.png', 'png')];
        const p = planSelection(entries);
        expect(p.notes).toHaveLength(12);
        expect(p.overCap).toBe(false);
    });

    it('sorts notes by path regardless of selection order', () => {
        expect(planSelection([note('b.md'), note('a.md')]).notes).toEqual(['a.md', 'b.md']);
        expect(planSelection([note('a.md'), note('b.md')]).notes).toEqual(['a.md', 'b.md']);
    });
});

describe('classifyDescriptionTargets（044 D2，A2）', () => {
    it('regenerates missing, empty and text descriptions; only non-blank text counts as an overwrite', () => {
        const r = classifyDescriptionTargets([
            { path: 'u.md', description: undefined },
            { path: 'n.md', description: null },
            { path: 'e.md', description: '' },
            { path: 's.md', description: '   ' },
            { path: 't.md', description: 'old description' },
        ]);
        expect(r.targets.map((x) => x.path)).toEqual(['u.md', 'n.md', 'e.md', 's.md', 't.md']);
        expect(r.overwriteCount).toBe(1);
        expect(r.skippedNonString).toBe(0);
    });

    it('records what each note holds now, with "" for none', () => {
        const r = classifyDescriptionTargets([
            { path: 'u.md', description: undefined },
            { path: 'n.md', description: null },
            { path: 's.md', description: '   ' },
            { path: 't.md', description: 'old description' },
        ]);
        expect(r.targets).toEqual([
            { path: 'u.md', expected: '' },
            { path: 'n.md', expected: '' },
            { path: 's.md', expected: '   ' },
            { path: 't.md', expected: 'old description' },
        ]);
    });

    it('leaves numbers, lists and objects alone', () => {
        const r = classifyDescriptionTargets([
            { path: 'num.md', description: 3 },
            { path: 'list.md', description: [] },
            { path: 'obj.md', description: {} },
            { path: 't.md', description: 'old description' },
        ]);
        expect(r.targets.map((x) => x.path)).toEqual(['t.md']);
        expect(r.skippedNonString).toBe(3);
        expect(r.overwriteCount).toBe(1);
    });

    it('empty input', () => {
        expect(classifyDescriptionTargets([])).toEqual({ targets: [], overwriteCount: 0, skippedNonString: 0 });
    });
});
