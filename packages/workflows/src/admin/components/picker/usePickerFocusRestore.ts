import type React from "react";
import { useEffect } from "react";
import { useRef } from "react";

export interface PickerFocusRestoreProps {
    ref: React.RefObject<HTMLDivElement | null>;
    onFocusCapture(): void;
    onBlurCapture(event: React.FocusEvent<HTMLDivElement>): void;
}

export const usePickerFocusRestore = (remountKey: number): PickerFocusRestoreProps => {
    const ref = useRef<HTMLDivElement>(null);
    const hadFocus = useRef(false);
    const shownKey = useRef(remountKey);

    useEffect(() => {
        if (shownKey.current === remountKey) {
            return;
        }
        shownKey.current = remountKey;
        if (!hadFocus.current) {
            return;
        }
        ref.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus();
    }, [remountKey]);

    return {
        ref,
        onFocusCapture: () => {
            hadFocus.current = true;
        },
        onBlurCapture: event => {
            const next = event.relatedTarget;
            hadFocus.current = next instanceof Node && !!ref.current?.contains(next);
        }
    };
};
