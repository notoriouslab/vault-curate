// 046 D1: the month a note says it is from, shown next to a result so an old
// note is recognisable as old. Display only: Hot/Cold keeps its own
// resolveCreated, because reading file names there would turn notes cold.

const DATE_PROPERTIES = ["created", "date", "pubDate", "published"];

function month(year: string, mm: string): string | null {
    const y = Number(year);
    const m = Number(mm);
    return y >= 1900 && y <= 2100 && m >= 1 && m <= 12 ? `${year}-${mm}` : null;
}

/** `YYYY-MM` from the date properties, else from a file name that starts with
 *  a date, else null. Read as text, not through Date, so the month never
 *  shifts with the time zone. File creation time is not a fallback: copying
 *  or syncing a vault resets it. */
export function noteMonth(frontmatter: Record<string, unknown> | undefined, basename: string): string | null {
    for (const key of DATE_PROPERTIES) {
        const value = frontmatter?.[key];
        if (typeof value !== "string") continue;
        const m = /^\s*(\d{4})[-/.](\d{2})(?!\d)/.exec(value);
        const found = m ? month(m[1], m[2]) : null;
        if (found) return found;
    }
    // YYYY-MM-DD, YYYYMMDD (also with HHmm or HHmmss right after) or YYYY-MM.
    // Six bare digits could be a serial number.
    const m = /^(\d{4})(-?)(\d{2})(?:\2(\d{2})(?:\d{4}|\d{6})?(?!\d)|(?!-?\d{3}|\d))/.exec(basename);
    if (!m) return null;
    const [, year, sep, mm, day] = m;
    if (day === undefined ? sep === "" : Number(day) < 1 || Number(day) > 31) return null;
    return month(year, mm);
}
