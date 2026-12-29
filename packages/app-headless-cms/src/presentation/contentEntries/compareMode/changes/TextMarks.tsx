import React from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import type { IWordDiffPart } from "./wordDiff.js";
import { firstMarkScroll } from "./textMarksLayer.js";
import { matchingInput } from "./textMarksLayer.js";
import { placeLayer } from "./textMarksLayer.js";

/** A red line under a removed word, drawn inside it so it does not shift the text. */
const REMOVED_UNDERLINE: React.CSSProperties = {
    boxShadow: "inset 0 -2px 0 var(--border-color-destructive-default)"
};

const PART_CLASSES: Record<IWordDiffPart["kind"], string | undefined> = {
    same: undefined,
    added: "rounded-xs bg-success-subtle",
    removed: "rounded-xs bg-destructive-subtle"
};

interface TextMarksProps {
    /** The input's text in parts. */
    parts: IWordDiffPart[];
}

/**
 * Colours the changed words of a text field over its own input. It goes next to the input, in an
 * element that is `relative`. An input cannot style single
 * words, so this lays the same text over it, transparent, with a background on the changed words.
 * The input is not touched, except that a textarea grows to show its whole text.
 *
 * Nothing is marked when no input in the field shows the text, as while the form has not caught up
 * with typing yet, or in a custom renderer that draws the value in another way.
 */
export const TextMarks = ({ parts }: TextMarksProps) => {
    const layerRef = useRef<HTMLDivElement>(null);
    /** The textarea that was made as tall as its text. */
    const grownRef = useRef<HTMLTextAreaElement | null>(null);
    const text = parts.map(part => part.text).join("");
    // Typing on one side can move the first change on the other, where the text stays the same.
    const firstMark = parts.findIndex(part => part.kind !== "same");

    useLayoutEffect(() => {
        const layer = layerRef.current;
        const wrapper = layer?.parentElement;
        if (!wrapper || !layer) {
            return;
        }

        const place = () => {
            const input = matchingInput(wrapper, text);
            layer.style.display = input ? "block" : "none";
            if (!input) {
                return;
            }
            placeLayer(wrapper, input, layer);
            if (input instanceof HTMLTextAreaElement) {
                grownRef.current = input;
            }
        };
        /** Brings the first change of a long text into view. Not while the user is in the input. */
        const showFirstMark = () => {
            const input = matchingInput(wrapper, text);
            const mark = layer.querySelector<HTMLElement>("[data-compare-word]");
            if (!input || !mark || input === document.activeElement) {
                return;
            }
            input.scrollLeft = firstMarkScroll(mark, input.clientWidth);
            place();
        };

        place();
        // The input can get its new value after this effect: it keeps the typed text itself.
        const frame = requestAnimationFrame(() => {
            place();
            showFirstMark();
        });

        const resize = new ResizeObserver(place);
        resize.observe(wrapper);
        const mutation = new MutationObserver(place);
        mutation.observe(wrapper, { childList: true, subtree: true });
        wrapper.addEventListener("input", place);
        // `scroll` does not bubble, so it is caught on the way down.
        wrapper.addEventListener("scroll", place, true);
        // The browser scrolls an input back to its start when focus leaves it.
        wrapper.addEventListener("focusout", showFirstMark);
        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            mutation.disconnect();
            wrapper.removeEventListener("input", place);
            wrapper.removeEventListener("scroll", place, true);
            wrapper.removeEventListener("focusout", showFirstMark);
        };
    }, [text, firstMark]);

    // Only once the marks are gone: between two edits the textarea would shrink and grow again.
    useLayoutEffect(() => {
        return () => {
            if (grownRef.current) {
                grownRef.current.style.minHeight = "";
            }
        };
    }, []);

    return (
        <div
            ref={layerRef}
            aria-hidden={true}
            data-compare-text-marks={true}
            style={{ display: "none" }}
            // `multiply` keeps the input's own text dark under the colours.
            className={
                "pointer-events-none absolute select-none overflow-hidden text-transparent mix-blend-multiply"
            }
        >
            {parts.map((part, index) => (
                <span
                    key={index}
                    data-compare-word={part.kind === "same" ? undefined : part.kind}
                    className={PART_CLASSES[part.kind]}
                    style={part.kind === "removed" ? REMOVED_UNDERLINE : undefined}
                >
                    {part.text}
                </span>
            ))}
            {/* Gives a line break at the end of the text its empty line, as a textarea does. */}
            {"\u200b"}
        </div>
    );
};
