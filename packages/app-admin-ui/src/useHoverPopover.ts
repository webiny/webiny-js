import { useCallback } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";

// Long enough to move the mouse from the icon onto the popover, and to ignore a mouse passing by.
const HOVER_DELAY_MS = 200;

type PopoverMode = "closed" | "hover" | "pinned";

/**
 * A popover that opens on hover and closes when the mouse leaves. A press pins it, so it stays open
 * until it's dismissed.
 */
export const useHoverPopover = () => {
    const [mode, setMode] = useState<PopoverMode>("closed");
    const timerRef = useRef<number | undefined>(undefined);

    const change = useCallback((next: PopoverMode) => {
        window.clearTimeout(timerRef.current);
        setMode(next);
    }, []);

    const onMouseEnter = useCallback(() => {
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            setMode(current => (current === "closed" ? "hover" : current));
        }, HOVER_DELAY_MS);
    }, []);

    const onMouseLeave = useCallback(() => {
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            setMode(current => (current === "hover" ? "closed" : current));
        }, HOVER_DELAY_MS);
    }, []);

    useEffect(() => {
        return () => window.clearTimeout(timerRef.current);
    }, []);

    const close = useCallback(() => change("closed"), [change]);
    const togglePinned = useCallback(() => {
        change(mode === "pinned" ? "closed" : "pinned");
    }, [change, mode]);

    return {
        isOpen: mode !== "closed",
        isPinned: mode === "pinned",
        close,
        togglePinned,
        hoverProps: { onMouseEnter, onMouseLeave }
    };
};
