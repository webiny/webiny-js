import type { IWordDiffPart } from "./wordDiff.js";

interface IMark {
    start: number;
    end: number;
}

/**
 * The marks of `before`, moved to the same words in `after`. The form gets typed text only after a
 * pause, and until then the marks are for the text before it. The part between the equal start and
 * the equal end of both texts is what was typed. A mark around it grows with it, and a mark on
 * text that was typed over is left out.
 */
export const moveMarks = <T extends IMark>(marks: T[], before: string, after: string): T[] => {
    if (before === after) {
        return marks;
    }
    const shorter = Math.min(before.length, after.length);
    let from = 0;
    while (from < shorter && before[from] === after[from]) {
        from++;
    }
    let same = 0;
    while (
        same < shorter - from &&
        before[before.length - 1 - same] === after[after.length - 1 - same]
    ) {
        same++;
    }
    const to = before.length - same;
    const shift = after.length - before.length;

    const moveStart = (start: number) => {
        if (start >= to) {
            return start + shift;
        }
        return start <= from ? start : to + shift;
    };
    const moveEnd = (end: number) => {
        if (end <= from) {
            return end;
        }
        return end >= to ? end + shift : from;
    };
    return marks.flatMap(mark => {
        const start = moveStart(mark.start);
        const end = moveEnd(mark.end);
        return end > start ? [{ ...mark, start, end }] : [];
    });
};

/** The parts of a text field, moved to the text its input shows now: see `moveMarks`. */
export const moveParts = (parts: IWordDiffPart[], after: string): IWordDiffPart[] => {
    const before = parts.map(part => part.text).join("");
    if (before === after) {
        return parts;
    }
    let offset = 0;
    const marks = parts.map(({ text, kind }) => {
        const start = offset;
        offset += text.length;
        return { start, end: offset, kind };
    });
    const result: IWordDiffPart[] = [];
    let at = 0;
    const changed = marks.filter(mark => mark.kind !== "same");
    for (const { start, end, kind } of moveMarks(changed, before, after)) {
        if (start > at) {
            result.push({ text: after.slice(at, start), kind: "same" });
        }
        result.push({ text: after.slice(start, end), kind });
        at = end;
    }
    if (at < after.length) {
        result.push({ text: after.slice(at), kind: "same" });
    }
    return result;
};
