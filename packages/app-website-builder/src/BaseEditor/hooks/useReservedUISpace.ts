import { useEffect } from "react";
import { useRef } from "react";
import type { RefObject } from "react";

export interface Dimensions {
    width: number;
    height: number;
}

type Track = "width" | "height";

const tracksOf = (el: Element) => {
    const affects = el.getAttribute("data-affects-preview") ?? "";
    return affects.split(",").map(s => s.trim());
};

/*
 * An element inside another one that is counted for the same dimension is part of it:
 * an editor panel's content inside the panel, which animates its width.
 */
const isNested = (el: Element, track: Track) => {
    let parent = el.parentElement?.closest("[data-affects-preview]");
    while (parent) {
        if (tracksOf(parent).includes(track)) {
            return true;
        }
        parent = parent.parentElement?.closest("[data-affects-preview]");
    }
    return false;
};

export interface ReservedSpace {
    // All `data-affects-preview` elements: the space the preview can't use.
    total: Dimensions;
    // Only the elements outside the given container: the space the editor itself can't use,
    // e.g. an app's own header placed above the editor.
    outside: Dimensions;
}

/**
 * Sum the dimensions of `data-affects-preview` elements. With a container, the elements outside
 * it are also summed separately.
 */
export const measureReservedSpace = (container?: Element | null): ReservedSpace => {
    const total = { width: 0, height: 0 };
    const outside = { width: 0, height: 0 };

    document.querySelectorAll("[data-affects-preview]").forEach(el => {
        const tracks = tracksOf(el);
        const rect = el.getBoundingClientRect();
        const isOutside = container ? !container.contains(el) : false;

        (["width", "height"] as const).forEach(track => {
            if (!tracks.includes(track) || isNested(el, track)) {
                return;
            }
            total[track] += rect[track];
            if (isOutside) {
                outside[track] += rect[track];
            }
        });
    });

    return { total, outside };
};

/**
 * Observe DOM elements that affect preview container width/height.
 * Sum dimensions of all `data-affects-preview` elements and execute the callback.
 *
 * With a `container` (the editor layout), the callback also gets the space taken by the elements
 * outside it, which the layout subtracts from the window to fit below/beside them.
 */
export const useReservedUISpace = (
    callback: (dimensions: Dimensions, outside: Dimensions) => void,
    container?: RefObject<Element | null>
) => {
    // The latest callback, without re-creating the observers each time the caller renders.
    const callbackRef = useRef(callback);
    callbackRef.current = callback;

    useEffect(() => {
        const recalculate = () => {
            const { total, outside } = measureReservedSpace(container?.current);
            callbackRef.current(total, outside);
        };

        const resizeObserver = new ResizeObserver(recalculate);

        const observeExisting = () => {
            document.querySelectorAll("[data-affects-preview]").forEach(el => {
                resizeObserver.observe(el);
            });
        };

        const mutationObserver = new MutationObserver(observeExisting);
        mutationObserver.observe(document.body, { childList: true, subtree: true });

        observeExisting();
        recalculate();

        return () => {
            resizeObserver.disconnect();
            mutationObserver.disconnect();
        };
    }, [container]);
};
