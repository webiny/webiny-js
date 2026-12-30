import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/*
 * Grows a textarea with its text up to `maxHeight`, then lets it scroll. A box inside a closed
 * panel has no layout yet and measures 0, so it keeps the height its rows give it.
 */
export const useAutoGrow = (
    ref: RefObject<HTMLTextAreaElement | null>,
    value: string,
    maxHeight: number
) => {
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) {
            return;
        }
        el.style.height = "auto";
        if (el.scrollHeight === 0) {
            return;
        }
        el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
        el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    }, [ref, value, maxHeight]);
};
