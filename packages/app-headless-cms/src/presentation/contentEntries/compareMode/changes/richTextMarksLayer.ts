import { MARK_CLASSES } from "./markStyles.js";
import { REMOVED_UNDERLINE } from "./markStyles.js";
import type { IRichTextMark } from "./richTextDiff.js";
import type { IRichTextMarks } from "./richTextDiff.js";

interface IMarkedRange {
    range: Range;
    kind: IRichTextMark["kind"];
}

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
 * Where the words of `marks` are in the editor at `root`. Empty when the editor's text is not the
 * text the marks were made for, as while the form has not caught up with typing yet.
 *
 * A mark gets one range for every text node it is in. A single range over whole paragraphs also
 * reports the boxes of those paragraphs, which are as wide as the editor.
 */
export const markedRanges = (
    root: HTMLElement,
    { text, marks }: IRichTextMarks
): IMarkedRange[] => {
    const nodes = textNodes(root);
    if (nodes.map(node => node.data).join("") !== text) {
        return [];
    }
    const ranges: IMarkedRange[] = [];
    let nodeStart = 0;
    // The marks are in text order, so the ones that end before a node are never looked at again.
    let first = 0;
    for (const node of nodes) {
        const nodeEnd = nodeStart + node.data.length;
        while (first < marks.length && marks[first].end <= nodeStart) {
            first++;
        }
        for (let index = first; index < marks.length && marks[index].start < nodeEnd; index++) {
            const { start, end, kind } = marks[index];
            const range = document.createRange();
            range.setStart(node, Math.max(start, nodeStart) - nodeStart);
            range.setEnd(node, Math.min(end, nodeEnd) - nodeStart);
            ranges.push({ range, kind });
        }
        nodeStart = nodeEnd;
    }
    return ranges;
};

/** The part of `wrapper` where `root` is visible: an element that scrolls cuts off the rest. */
const visibleBox = (wrapper: HTMLElement, root: HTMLElement) => {
    const box = wrapper.getBoundingClientRect();
    let { left, top, right, bottom } = box;
    for (let el: HTMLElement | null = root; el && el !== wrapper; el = el.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(el);
        if (overflowX === "visible" && overflowY === "visible") {
            continue;
        }
        const clip = el.getBoundingClientRect();
        const clipLeft = clip.left + el.clientLeft;
        const clipTop = clip.top + el.clientTop;
        left = Math.max(left, clipLeft);
        top = Math.max(top, clipTop);
        right = Math.min(right, clipLeft + el.clientWidth);
        bottom = Math.min(bottom, clipTop + el.clientHeight);
    }
    return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
};

/** Draws a box in `layer` over every marked word of the editor at `root`, in place of the old ones. */
export const drawMarks = (
    wrapper: HTMLElement,
    root: HTMLElement | null,
    layer: HTMLElement,
    marks: IRichTextMarks
): void => {
    const ranges = root ? markedRanges(root, marks) : [];
    if (!root || ranges.length === 0) {
        layer.replaceChildren();
        return;
    }

    // Everything is measured before anything is drawn, so the browser lays the page out once.
    const wrapperBox = wrapper.getBoundingClientRect();
    const visible = visibleBox(wrapper, root);
    const boxes = document.createDocumentFragment();
    for (const { range, kind } of ranges) {
        for (const rect of range.getClientRects()) {
            if (rect.width === 0) {
                continue;
            }
            const box = document.createElement("div");
            box.dataset.compareWord = kind;
            box.className = `absolute ${MARK_CLASSES[kind]}`;
            box.style.left = `${rect.left - visible.left}px`;
            box.style.top = `${rect.top - visible.top}px`;
            box.style.width = `${rect.width}px`;
            box.style.height = `${rect.height}px`;
            if (kind === "removed") {
                Object.assign(box.style, REMOVED_UNDERLINE);
            }
            boxes.appendChild(box);
        }
    }
    layer.style.left = `${visible.left - wrapperBox.left - wrapper.clientLeft}px`;
    layer.style.top = `${visible.top - wrapperBox.top - wrapper.clientTop}px`;
    layer.style.width = `${visible.width}px`;
    layer.style.height = `${visible.height}px`;
    layer.replaceChildren(boxes);
};
