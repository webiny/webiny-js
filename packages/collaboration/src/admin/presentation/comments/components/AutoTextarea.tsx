import React, { useLayoutEffect, useRef } from "react";
import { TextareaPrimitive } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";

interface Props {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
    /** Height (px) at which the textarea stops growing and starts scrolling. */
    maxHeight?: number;
    /** Lines the box shows while empty. Default 1. */
    minRows?: number;
    onKeyDown?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

/**
 * A controlled textarea that grows with its content (starting at one line) up to `maxHeight`,
 * then scrolls. Keeps long comments and replies readable while typing.
 */
export const AutoTextarea = ({
    value,
    onChange,
    placeholder,
    className,
    autoFocus,
    maxHeight = 220,
    minRows = 1,
    onKeyDown
}: Props) => {
    const ref = useRef<HTMLTextAreaElement>(null);

    const resize = () => {
        const el = ref.current;
        if (!el) {
            return;
        }
        el.style.height = "auto";
        // A box inside a closed panel has no layout yet and measures 0. Keep the height its rows
        // give it instead of pinning it to 0px.
        if (el.scrollHeight === 0) {
            return;
        }
        const next = Math.min(el.scrollHeight, maxHeight);
        el.style.height = `${next}px`;
        el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    };

    useLayoutEffect(() => {
        resize();
    }, [value]);

    return (
        <TextareaPrimitive
            textareaRef={ref}
            size="md"
            className={cn("min-h-0 resize-none", className)}
            value={value}
            placeholder={placeholder}
            autoFocus={autoFocus}
            rows={minRows}
            // `TextareaPrimitive` forwards the value (not the event) to `onChange` by default,
            // which is exactly what `AutoTextarea` needs. The primitive still types the prop as a
            // native change handler, so we bridge the value-based callback here.
            onChange={onChange as unknown as React.ChangeEventHandler<HTMLTextAreaElement>}
            onKeyDown={onKeyDown}
        />
    );
};
