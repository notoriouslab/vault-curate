/** 046 D1: the month shown next to a result. Display only, never Hot/Cold. */
import { describe, it, expect } from 'vitest';
import { noteMonth } from '../src/utils/noteMonth';
import { renderResultItem } from '../src/utils';
import type { SearchResult } from '../src/types';

describe('noteMonth', () => {
    it('reads the properties in order, before the file name', () => {
        const fm = { published: '2004-04-01', pubDate: '2003-03-01', date: '2002-02-01', created: '2001-01-01' };
        expect(noteMonth(fm, '2010-10-10 x')).toBe('2001-01');
        expect(noteMonth({ ...fm, created: undefined }, 'x')).toBe('2002-02');
        expect(noteMonth({ ...fm, created: undefined, date: undefined }, 'x')).toBe('2003-03');
        expect(noteMonth({ published: '2004-04-01' }, 'x')).toBe('2004-04');
    });
    it('takes the month as written, whatever the time zone', () => {
        expect(noteMonth({ pubDate: '2009-08-31 23:30-08:00' }, 'x')).toBe('2009-08');
        expect(noteMonth({ pubDate: '2009-09-01T00:30:00+14:00' }, 'x')).toBe('2009-09');
        expect(noteMonth({ date: '2009/08/22' }, 'x')).toBe('2009-08');
        expect(noteMonth({ date: '2009.08' }, 'x')).toBe('2009-08');
    });
    it.each([['template', '{{date:YYYY-MM-DD}}'], ['number', 20090822], ['list', ['2009-08-22']], ['null', null], ['month 13', '2009-13-01'], ['month 00', '2009-00-01'], ['year', '1234-05-01'], ['3-digit month', '2009-081']])(
        'an unusable property (%s) falls through to the next source', (_n, bad) => {
            expect(noteMonth({ created: bad, date: '2011-02-03' }, 'x')).toBe('2011-02');
            expect(noteMonth({ created: bad }, '2012-03-04 y')).toBe('2012-03');
            expect(noteMonth({ created: bad }, 'x')).toBeNull();
        });
    it.each([['2009-08-22-7ec34687', '2009-08'], ['20260415-trailpaint', '2026-04'], ['20260415', '2026-04'], ['20260415-1234', '2026-04'], ['202604151230 idea', '2026-04'], ['20260415123000', '2026-04'], ['2009-08-22-1234abcd', '2009-08'], ['2026-04 月記', '2026-04'], ['2026-01-18 Trip', '2026-01']])(
        'file name %s', (name, month) => expect(noteMonth(undefined, name)).toBe(month));
    it.each(['202608', '202608 x', '20261332-x', '20260800', '1234-05-01', '2026-123', '202604151', 'v2026-04-15', '2026-04-99 x', '2026-04-123', '2026-0415', '2101-01-01', '筆記'])(
        'file name %s has no date', (name) => expect(noteMonth(undefined, name)).toBeNull());
});

describe('result row', () => {
    const row = (frontmatter: Record<string, unknown> | undefined, path = 'f/a.md') => {
        const el = document.createElement('div');
        const r: SearchResult = { path, title: 'a', tags: [], score: 1, tier: 'hot', snippet: { text: 'x', ranges: [], source: 'semantic', anchor: null, chunkIndex: 0, chunkCount: 1, anchorRatio: 0 } };
        renderResultItem(el, r, { metadataCache: { getCache: () => (frontmatter ? { frontmatter } : null) } } as never);
        return el.querySelector('.vault-curate-meta')!;
    };
    it('starts the last line with the month', () => {
        const meta = row({ pubDate: '2009-08-22' });
        expect(meta.firstElementChild!.className).toBe('vault-curate-date');
        expect(meta.firstElementChild!.textContent).toBe('2009-08');
    });
    it('uses the file name, without its folder, when no property has a date', () => {
        expect(row(undefined, '2001-01/20260415-x.md').querySelector('.vault-curate-date')!.textContent).toBe('2026-04');
    });
    it('shows nothing when the note has no date', () => {
        expect(row({}).querySelector('.vault-curate-date')).toBeNull();
    });
});
