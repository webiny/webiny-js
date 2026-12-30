import { diffArrays } from "diff";

export type WordDiffKind = "same" | "added" | "removed";

export interface IWordDiffPart {
    text: string;
    kind: WordDiffKind;
}

/**
 * Above this many removed and added pieces together, the texts are shown as a whole: removed, then
 * added. A piece is a word, a punctuation mark or white space. The length of the texts does not
 * count, only how much of them changed.
 */
const MAX_CHANGES = 1000;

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
    const changes = diffArrays(tokenize(before), tokenize(after), { maxEditLength: MAX_CHANGES });
    if (!changes) {
        return join([
            { text: before, kind: "removed" },
            { text: after, kind: "added" }
        ]);
    }

    const parts = changes.map<IWordDiffPart>(({ value, added, removed }) => ({
        text: value.join(""),
        kind: added ? "added" : removed ? "removed" : "same"
    }));
    return join(parts);
};

/**
 * Joins the parts into runs. White space kept between two changes belongs to both texts, so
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
