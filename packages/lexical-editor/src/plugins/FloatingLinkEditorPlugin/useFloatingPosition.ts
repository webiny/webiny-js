import { useCallback, useEffect, useRef } from "react";
import { setFloatingElemPosition } from "~/utils/setFloatingElemPosition.js";

/**
 * Keeps the popover next to a range. The popover is rendered outside the editor, so it doesn't move
 * when the page scrolls: we keep the last range around to reposition it.
 */
export function useFloatingPosition() {
    const elementRef = useRef<HTMLDivElement | null>(null);
    const rangeRef = useRef<Range | null>(null);
    const cancelPositionRef = useRef<(() => void) | null>(null);

    /** Moves the popover to the range, or out of the screen when there's no range. */
    const setRange = useCallback((range: Range | null) => {
        rangeRef.current = range;
        if (elementRef.current) {
            cancelPositionRef.current?.();
            cancelPositionRef.current = setFloatingElemPosition(range, elementRef.current);
        }
    }, []);

    // A position still waiting on its timer would write to a popover that is gone.
    useEffect(() => {
        return () => cancelPositionRef.current?.();
    }, []);

    useEffect(() => {
        const reposition = () => {
            if (rangeRef.current) {
                setRange(rangeRef.current);
            }
        };

        // Capture scroll events from any scrollable ancestor, not only the window.
        window.addEventListener("scroll", reposition, true);
        window.addEventListener("resize", reposition);

        return () => {
            window.removeEventListener("scroll", reposition, true);
            window.removeEventListener("resize", reposition);
        };
    }, [setRange]);

    return { elementRef, setRange };
}
