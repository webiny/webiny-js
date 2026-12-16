/**
 * Lines up two forms that render the same model: the baseline revision on the left and the open
 * revision on the right. Every field and list item is an anchor with a key that is the same on
 * both sides. Anchors on both sides are paired, and each pair gets a spacer above the higher one,
 * so the two start at the same height. This is how a code diff lines up its two sides.
 */

/**
 * The key of a form path that is the same on both sides: a list index is replaced by the `_id`
 * of the item at it, so `content.2.title` and `content.3.title` are one key when the item moved.
 * An item without an `_id` keeps its index.
 */
export const anchorKey = (values: unknown, path: string): string => {
    let value: unknown = values;
    const parts: string[] = [];
    for (const part of path.split(".")) {
        if (Array.isArray(value) && /^\d+$/.test(part)) {
            const item: unknown = value[Number(part)];
            const id = (item as Record<string, unknown> | null | undefined)?._id;
            parts.push(typeof id === "string" && id ? `#${id}` : part);
            value = item;
            continue;
        }
        parts.push(part);
        value = (value as Record<string, unknown> | null | undefined)?.[part];
    }
    return parts.join(".");
};

/**
 * The key of a path on one side, for lining it up. A moved item, and everything inside it, gets
 * the side in its key: it lines up with the placeholder at its place on the other side, not with
 * itself there, which would cross the items around it.
 */
export const sideAnchorKey = (
    values: unknown,
    path: string,
    side: string,
    isMoved: (itemPath: string) => boolean
): string => {
    const key = anchorKey(values, path);
    const parts = path.split(".");
    for (let length = parts.length; length > 0; length--) {
        if (/^\d+$/.test(parts[length - 1]) && isMoved(parts.slice(0, length).join("."))) {
            return `${key}@${side}`;
        }
    }
    return key;
};

/**
 * Pairs the anchors that are on both sides, keeping both in order: the longest run of shared keys
 * that is in the same order on both sides. An item moved to another place is not paired, since
 * pairing it would cross the pairs around it.
 */
export const pairAnchors = (left: string[], right: string[]): [number, number][] => {
    const rightIndex = new Map<string, number>();
    right.forEach((key, index) => {
        if (!rightIndex.has(key)) {
            rightIndex.set(key, index);
        }
    });
    const candidates: [number, number][] = [];
    const used = new Set<string>();
    left.forEach((key, index) => {
        const match = rightIndex.get(key);
        if (match !== undefined && !used.has(key)) {
            used.add(key);
            candidates.push([index, match]);
        }
    });

    // The longest increasing run of right indexes, in O(n log n).
    const tails: number[] = [];
    const previous: number[] = new Array(candidates.length).fill(-1);
    candidates.forEach(([, j], c) => {
        let low = 0;
        let high = tails.length;
        while (low < high) {
            const middle = (low + high) >> 1;
            if (candidates[tails[middle]][1] < j) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }
        if (low > 0) {
            previous[c] = tails[low - 1];
        }
        tails[low] = c;
    });
    const pairs: [number, number][] = [];
    for (let c = tails.length > 0 ? tails[tails.length - 1] : -1; c !== -1; c = previous[c]) {
        pairs.unshift(candidates[c]);
    }
    return pairs;
};

export interface IAnchorMeasure {
    /** The anchor's top, from the top of its side, without its spacer. */
    top: number;
    /** The height of the spacer above the anchor's content. */
    spacer: number;
}

/**
 * The spacer heights that put each pair's content at the same height. Pairs go from the top
 * down. Moving one anchor moves everything below it on its side, which the later pairs take into
 * account. A side that is lower first loses its own spacer before the other side gets one.
 * Anchors next to each other in one row do not move each other, so a second run settles those.
 */
export const planSpacers = (
    left: IAnchorMeasure[],
    right: IAnchorMeasure[],
    pairs: [number, number][]
): { left: number[]; right: number[] } => {
    const leftSpacers = left.map(anchor => anchor.spacer);
    const rightSpacers = right.map(anchor => anchor.spacer);
    let leftShift = 0;
    let rightShift = 0;

    for (const [i, j] of pairs) {
        const leftTop = left[i].top + leftShift + leftSpacers[i];
        const rightTop = right[j].top + rightShift + rightSpacers[j];
        let difference = leftTop - rightTop;
        if (Math.abs(difference) < 0.5) {
            continue;
        }
        // The lower side gives up its own spacer first.
        const [lower, higher] =
            difference > 0 ? [leftSpacers, rightSpacers] : [rightSpacers, leftSpacers];
        const index = difference > 0 ? [i, j] : [j, i];
        difference = Math.abs(difference);
        const cut = Math.min(lower[index[0]], difference);
        lower[index[0]] -= cut;
        higher[index[1]] += difference - cut;
        if (lower === leftSpacers) {
            leftShift -= cut;
            rightShift += difference - cut;
        } else {
            rightShift -= cut;
            leftShift += difference - cut;
        }
    }

    const round = (value: number) => Math.max(0, Math.round(value));
    return { left: leftSpacers.map(round), right: rightSpacers.map(round) };
};
