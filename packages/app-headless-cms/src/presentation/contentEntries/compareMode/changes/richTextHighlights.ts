import type { IRichTextMarks } from "./richTextDiff.js";
import type { IRichTextMark } from "./richTextDiff.js";

/**
 * Marks words in a rich text editor with the CSS Custom Highlight API. The marks are painted over
 * the editor's text and are not in its DOM or its state, so the editor stays as it is, and typing
 * in it works as before.
 */

const NAMES: Record<IRichTextMark["kind"], string> = {
    added: "wby-compare-added",
    removed: "wby-compare-removed"
};

/** The same colours as the marked words of a text field. */
const STYLES = `
::highlight(${NAMES.added}) {
    background-color: var(--color-success-subtle);
}
::highlight(${NAMES.removed}) {
    background-color: var(--color-destructive-subtle);
    text-decoration: underline 2px var(--border-color-destructive-default);
}
`;

const supported = (): boolean => {
    return typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";
};

/** The ranges each editor has in the highlights. */
const owned = new Map<object, Range[]>();

const highlight = (kind: IRichTextMark["kind"]): Highlight => {
    const existing = CSS.highlights.get(NAMES[kind]);
    if (existing) {
        return existing;
    }
    if (!document.getElementById("wby-compare-highlights")) {
        const style = document.createElement("style");
        style.id = "wby-compare-highlights";
        style.textContent = STYLES;
        document.head.appendChild(style);
    }
    const created = new Highlight();
    CSS.highlights.set(NAMES[kind], created);
    return created;
};

/** Takes the marks of `owner` off. */
export const clearRichTextHighlights = (owner: object): void => {
    const ranges = owned.get(owner);
    if (!ranges || !supported()) {
        return;
    }
    for (const kind of ["added", "removed"] as const) {
        const target = CSS.highlights.get(NAMES[kind]);
        ranges.forEach(range => target?.delete(range));
    }
    owned.delete(owner);
};

/** The text nodes of an editor, in order. Text inside a decorator, like an image, is skipped. */
const textNodes = (root: HTMLElement): Text[] => {
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: node => {
            const closed = node.parentElement?.closest("[contenteditable='false']");
            return closed && closed !== root && root.contains(closed)
                ? NodeFilter.FILTER_REJECT
                : NodeFilter.FILTER_ACCEPT;
        }
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        nodes.push(node as Text);
    }
    return nodes;
};

/**
 * Marks the words of `marks` in the editor at `root`, in place of the marks `owner` had. Nothing is
 * marked when the editor's text is not the text the marks were made for, as while the form has not
 * caught up with typing yet.
 */
export const setRichTextHighlights = (
    owner: object,
    root: HTMLElement | null,
    marks: IRichTextMarks | null
): void => {
    if (!supported()) {
        return;
    }
    clearRichTextHighlights(owner);
    if (!root || !marks || marks.marks.length === 0) {
        return;
    }
    const nodes = textNodes(root);
    if (nodes.map(node => node.data).join("") !== marks.text) {
        return;
    }

    /*
     * A text offset as a node and an offset in it. An end at the edge of two nodes stays in the
     * first, so the range does not reach into the next one.
     */
    const starts: number[] = [];
    let total = 0;
    nodes.forEach(node => {
        starts.push(total);
        total += node.data.length;
    });
    const position = (offset: number, end: boolean): [Text, number] => {
        for (let index = 0; index < nodes.length; index++) {
            const length = nodes[index].data.length;
            const inside = end ? offset <= starts[index] + length : offset < starts[index] + length;
            if (inside) {
                return [nodes[index], offset - starts[index]];
            }
        }
        const last = nodes[nodes.length - 1];
        return [last, last.data.length];
    };

    const ranges: Range[] = [];
    marks.marks.forEach(mark => {
        const range = document.createRange();
        range.setStart(...position(mark.start, false));
        range.setEnd(...position(mark.end, true));
        highlight(mark.kind).add(range);
        ranges.push(range);
    });
    owned.set(owner, ranges);
};
