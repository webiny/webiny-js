import { useEffect } from "react";
import { pairAnchors, planSpacers } from "./alignment.js";
import type { IAnchorMeasure } from "./alignment.js";

/** Runs of measuring and moving, at most, for one change. Two are usually enough. */
const MAX_RUNS = 6;

interface IAnchor {
    element: HTMLElement;
    spacer: HTMLElement;
    key: string;
    fill: boolean;
}

/** The anchors of one side in document order. Hidden ones, like in a closed accordion, are left out. */
const anchorsOf = (root: HTMLElement): IAnchor[] => {
    const anchors: IAnchor[] = [];
    for (const element of root.querySelectorAll<HTMLElement>("[data-compare-anchor]")) {
        const spacer = element.firstElementChild as HTMLElement | null;
        if (!spacer?.hasAttribute("data-compare-spacer") || element.getClientRects().length === 0) {
            continue;
        }
        anchors.push({
            element,
            spacer,
            key: element.dataset.compareAnchor ?? "",
            fill: element.hasAttribute("data-compare-fill")
        });
    }
    return anchors;
};

const spacerHeight = (anchor: IAnchor) => parseFloat(anchor.spacer.style.height) || 0;

/** The height of an anchor's content, without its spacer. */
const contentHeight = (anchor: IAnchor) => {
    return anchor.element.getBoundingClientRect().height - spacerHeight(anchor);
};

const measure = (root: HTMLElement, anchors: IAnchor[]): IAnchorMeasure[] => {
    const rootTop = root.getBoundingClientRect().top;
    return anchors.map(anchor => ({
        top: anchor.element.getBoundingClientRect().top - rootTop,
        spacer: spacerHeight(anchor),
        height: contentHeight(anchor)
    }));
};

/**
 * A placeholder of an item that is on one side only takes the height of the item on the other
 * side. Returns true when one changed.
 */
const fillPlaceholders = (left: IAnchor[], right: IAnchor[], pairs: [number, number][]) => {
    let changed = false;
    for (const [i, j] of pairs) {
        const [placeholder, item] = left[i].fill
            ? [left[i], right[j]]
            : right[j].fill
              ? [right[j], left[i]]
              : [];
        if (!placeholder || !item || item.fill) {
            continue;
        }
        const body = placeholder.spacer.nextElementSibling as HTMLElement | null;
        if (!body) {
            continue;
        }
        const height = `${Math.round(contentHeight(item))}px`;
        if (body.style.minHeight !== height) {
            body.style.minHeight = height;
            changed = true;
        }
    }
    return changed;
};

const writeSpacers = (anchors: IAnchor[], heights: number[]) => {
    let changed = false;
    anchors.forEach((anchor, index) => {
        const height = `${heights[index]}px`;
        if ((anchor.spacer.style.height || "0px") !== height) {
            anchor.spacer.style.height = height;
            changed = true;
        }
    });
    return changed;
};

const align = (left: HTMLElement, right: HTMLElement) => {
    for (let run = 0; run < MAX_RUNS; run++) {
        const leftAnchors = anchorsOf(left);
        const rightAnchors = anchorsOf(right);
        const pairs = pairAnchors(
            leftAnchors.map(anchor => anchor.key),
            rightAnchors.map(anchor => anchor.key)
        );
        if (fillPlaceholders(leftAnchors, rightAnchors, pairs)) {
            continue;
        }
        const plan = planSpacers(measure(left, leftAnchors), measure(right, rightAnchors), pairs);
        const leftChanged = writeSpacers(leftAnchors, plan.left);
        const rightChanged = writeSpacers(rightAnchors, plan.right);
        if (!leftChanged && !rightChanged) {
            return;
        }
    }
};

/**
 * Keeps the anchors of two sides level. It lines them up again whenever either side changes size
 * or content: typing, an accordion opening, an image loading. Its own spacers change the sizes
 * too, which runs it once more and finds nothing to move.
 */
export const useAlignment = (left: HTMLElement | null, right: HTMLElement | null) => {
    useEffect(() => {
        if (!left || !right) {
            return;
        }
        let frame = 0;
        const schedule = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => align(left, right));
        };
        schedule();
        const resize = new ResizeObserver(schedule);
        resize.observe(left);
        resize.observe(right);
        const mutation = new MutationObserver(schedule);
        mutation.observe(left, { childList: true, subtree: true });
        mutation.observe(right, { childList: true, subtree: true });
        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            mutation.disconnect();
        };
    }, [left, right]);
};
