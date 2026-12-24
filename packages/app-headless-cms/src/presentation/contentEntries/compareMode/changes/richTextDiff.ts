import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import { diffWords } from "./wordDiff.js";

export interface IRichTextMark {
    /** Offsets in the side's text, as the editor's text nodes have it: no breaks between blocks. */
    start: number;
    end: number;
    kind: "added" | "removed";
}

export interface IRichTextMarks {
    /** The side's text as its editor's text nodes have it, joined. */
    text: string;
    marks: IRichTextMark[];
}

/** Element nodes that sit inside a line of text. Every other element node is a block. */
const INLINE_TYPES = ["link", "autolink", "wby-link"];

interface ILexicalNode {
    type?: string;
    text?: unknown;
    children?: unknown;
}

/** The Lexical state of a rich text value: `{ state, html }`, the state itself, or its JSON. */
const lexicalRoot = (value: unknown): ILexicalNode | null => {
    let state: unknown = value;
    if (state && typeof state === "object" && "state" in state) {
        state = (state as { state: unknown }).state;
    }
    if (typeof state === "string") {
        try {
            state = JSON.parse(state);
        } catch {
            return null;
        }
    }
    if (!state || typeof state !== "object" || !("root" in state)) {
        return null;
    }
    const root = (state as { root: unknown }).root;
    return root && typeof root === "object" ? (root as ILexicalNode) : null;
};

/**
 * True when a rich text value holds nothing: no Lexical state, or only empty paragraphs, which is
 * what the editor keeps after all of its text is deleted. An image or another node without text
 * is content.
 */
export const isEmptyRichText = (value: unknown): boolean => {
    const root = lexicalRoot(value);
    if (!root) {
        return true;
    }
    const blocks = Array.isArray(root.children) ? (root.children as ILexicalNode[]) : [];
    return blocks.every(block => {
        const children = Array.isArray(block.children) ? block.children : [];
        // Lexical's `paragraph`, or Webiny's own `wby-paragraph`.
        return !!block.type?.endsWith("paragraph") && children.length === 0;
    });
};

/**
 * The text of a rich text value, with a line break after every block and in place of every
 * `linebreak` node. `breaks[i]` is true where `text[i]` is such a break: the editor draws it with
 * elements, not text. `null` when the value is not a Lexical state.
 */
export const richTextToText = (value: unknown): { text: string; breaks: boolean[] } | null => {
    if (value === null || value === undefined || value === "") {
        return { text: "", breaks: [] };
    }
    const root = lexicalRoot(value);
    if (!root) {
        return null;
    }
    let text = "";
    const breaks: boolean[] = [];
    const addBreak = () => {
        text += "\n";
        breaks.push(true);
    };
    const visit = (node: ILexicalNode) => {
        if (typeof node.text === "string") {
            text += node.text;
            node.text.split("").forEach(() => breaks.push(false));
            return;
        }
        if (node.type === "linebreak") {
            addBreak();
            return;
        }
        if (!Array.isArray(node.children)) {
            return;
        }
        node.children.forEach(child => {
            if (child && typeof child === "object") {
                visit(child as ILexicalNode);
            }
        });
        if (node.type !== "root" && !INLINE_TYPES.includes(node.type ?? "")) {
            addBreak();
        }
    };
    visit(root);
    return { text, breaks };
};

/**
 * The words one side of a changed rich text field has and the other does not: removed words on the
 * baseline, added words on the open revision. `null` when either value is not a Lexical state.
 */
export const richTextMarks = (
    side: EntryDiffSide,
    before: unknown,
    after: unknown
): IRichTextMarks | null => {
    const a = richTextToText(before);
    const b = richTextToText(after);
    if (!a || !b) {
        return null;
    }
    const own = side === "baseline" ? a : b;
    const hidden = side === "baseline" ? "added" : "removed";

    // plain[i]: the offset of own.text[i] in the text without the breaks.
    const plain: number[] = [];
    let count = 0;
    own.breaks.forEach(isBreak => {
        plain.push(count);
        if (!isBreak) {
            count++;
        }
    });
    plain.push(count);

    const marks: IRichTextMark[] = [];
    let offset = 0;
    diffWords(a.text, b.text).forEach(part => {
        if (part.kind === hidden) {
            return;
        }
        const start = offset;
        offset += part.text.length;
        if (part.kind === "same") {
            return;
        }
        const mark = { start: plain[start], end: plain[offset], kind: part.kind };
        // A part of breaks only, like an emptied line, has no text to mark.
        if (mark.end > mark.start) {
            marks.push(mark);
        }
    });

    const text = own.text
        .split("")
        .filter((_, index) => !own.breaks[index])
        .join("");
    return { text, marks };
};
