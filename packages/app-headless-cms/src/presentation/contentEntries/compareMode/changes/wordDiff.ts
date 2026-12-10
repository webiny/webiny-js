export type WordDiffKind = "same" | "added" | "removed";

export interface IWordDiffPart {
    text: string;
    kind: WordDiffKind;
}

/** Above this many words on a side, the texts are shown as a whole: removed, then added. */
const MAX_WORDS = 500;

/**
 * Words, single punctuation marks and the white space between them, so joining the parts gives back
 * the text, and "demo" and "demo," share the word.
 */
const tokenize = (text: string): string[] =>
    text.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];

/**
 * The words of `before` and `after`, each marked as kept, removed or added. Runs of the same kind
 * are joined, so a changed phrase is one part.
 */
export const diffWords = (before: string, after: string): IWordDiffPart[] => {
    const a = tokenize(before);
    const b = tokenize(after);
    if (a.length > MAX_WORDS || b.length > MAX_WORDS) {
        return join([
            { text: before, kind: "removed" },
            { text: after, kind: "added" }
        ]);
    }

    // lengths[i][j]: the longest common run of tokens of a[i..] and b[j..].
    const lengths: number[][] = Array.from({ length: a.length + 1 }, () =>
        new Array<number>(b.length + 1).fill(0)
    );
    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            if (a[i] === b[j]) {
                lengths[i][j] = lengths[i + 1][j + 1] + 1;
            } else {
                lengths[i][j] = Math.max(lengths[i + 1][j], lengths[i][j + 1]);
            }
        }
    }

    const parts: IWordDiffPart[] = [];
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            parts.push({ text: a[i], kind: "same" });
            i++;
            j++;
        } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
            parts.push({ text: a[i], kind: "removed" });
            i++;
        } else {
            parts.push({ text: b[j], kind: "added" });
            j++;
        }
    }
    for (; i < a.length; i++) {
        parts.push({ text: a[i], kind: "removed" });
    }
    for (; j < b.length; j++) {
        parts.push({ text: b[j], kind: "added" });
    }
    return join(parts);
};

/**
 * Joins the token parts into runs. White space kept between two changes belongs to both texts, so
 * it goes into the change, and each changed run comes out as its removed text, then its added text.
 */
const join = (parts: IWordDiffPart[]): IWordDiffPart[] => {
    const isChange = (part: IWordDiffPart | undefined) => !!part && part.kind !== "same";
    const result: IWordDiffPart[] = [];
    let removed = "";
    let added = "";

    const flush = () => {
        // White space both changed texts end with is kept text, and goes after them.
        let kept = "";
        const trailing = removed.match(/\s+$/)?.[0];
        if (trailing && added.endsWith(trailing)) {
            kept = trailing;
            removed = removed.slice(0, -trailing.length);
            added = added.slice(0, -trailing.length);
        }
        if (removed) {
            result.push({ text: removed, kind: "removed" });
        }
        if (added) {
            result.push({ text: added, kind: "added" });
        }
        if (kept) {
            result.push({ text: kept, kind: "same" });
        }
        removed = "";
        added = "";
    };

    parts.forEach((part, index) => {
        if (part.text === "") {
            return;
        }
        const between =
            part.kind === "same" &&
            part.text.trim() === "" &&
            isChange(parts[index - 1]) &&
            isChange(parts[index + 1]);
        if (between) {
            removed += part.text;
            added += part.text;
            return;
        }
        if (part.kind === "removed") {
            removed += part.text;
            return;
        }
        if (part.kind === "added") {
            added += part.text;
            return;
        }
        flush();
        const last = result[result.length - 1];
        if (last && last.kind === "same") {
            last.text += part.text;
            return;
        }
        result.push({ ...part });
    });
    flush();
    return result;
};
