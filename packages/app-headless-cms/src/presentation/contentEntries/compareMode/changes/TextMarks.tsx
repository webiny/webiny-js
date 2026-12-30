import React from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { cn } from "@webiny/admin-ui";
import type { IWordDiffPart } from "./wordDiff.js";
import { LAYER_CLASSES } from "./markStyles.js";
import { MARK_CLASSES } from "./markStyles.js";
import { REMOVED_UNDERLINE } from "./markStyles.js";
import { moveParts } from "./moveMarks.js";
import { firstMarkScroll } from "./textMarksLayer.js";
import { firstMarkScrollTop } from "./textMarksLayer.js";
import { matchingInput } from "./textMarksLayer.js";
import { placeLayer } from "./textMarksLayer.js";

interface TextMarksProps {
    /** The input's text in parts. */
    parts: IWordDiffPart[];
}

/**
 * Colours the changed words of a text field over its own input. It goes next to the input, in an
 * element that is `relative`. An input cannot style single words, so this lays the same text over
 * it, transparent, with a background on the changed words. The input is not touched, except that a
 * textarea grows to show its whole text, where there is room.
 *
 * The form gets typed text only after a pause. Until then the marks move along with their words.
 * Nothing is marked when no input in the field has shown the text, as in a custom renderer that
 * draws the value in another way.
 */
export const TextMarks = ({ parts: ownParts }: TextMarksProps) => {
    const layerRef = useRef<HTMLDivElement>(null);
    /** The textarea that was made as tall as its text. */
    const grownRef = useRef<HTMLTextAreaElement | null>(null);
    /** The input that has shown the text of the marks. */
    const matchedRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
    /** The text in that input while the form does not have it yet. */
    const [typed, setTyped] = useState<string | null>(null);
    const ownText = ownParts.map(part => part.text).join("");
    const parts = typed === null ? ownParts : moveParts(ownParts, typed);
    const text = parts.map(part => part.text).join("");
    // Typing on one side can move the first change on the other, where the text stays the same.
    const firstMark = parts.findIndex(part => part.kind !== "same");

    useLayoutEffect(() => {
        const layer = layerRef.current;
        const wrapper = layer?.parentElement;
        if (!wrapper || !layer) {
            return;
        }

        /** Finds the input again, and the text it shows now. */
        const follow = () => {
            const exact = matchingInput(wrapper, ownText);
            if (exact) {
                matchedRef.current = exact;
                setTyped(null);
                return;
            }
            const matched = matchedRef.current;
            setTyped(matched && wrapper.contains(matched) ? matched.value : null);
        };
        const place = () => {
            follow();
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
        /** The same for a textarea that could not grow. */
        const showFirstLine = () => {
            const input = matchingInput(wrapper, text);
            const mark = layer.querySelector<HTMLElement>("[data-compare-word]");
            if (
                input instanceof HTMLTextAreaElement &&
                mark &&
                input !== document.activeElement &&
                input.scrollHeight > input.clientHeight
            ) {
                input.scrollTop = firstMarkScrollTop(mark, input.clientHeight);
                place();
            }
        };

        place();
        // The input can get its new value after this effect: it keeps the typed text itself.
        const frame = requestAnimationFrame(() => {
            place();
            showFirstMark();
            showFirstLine();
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
    }, [ownText, text, firstMark]);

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
            className={cn(LAYER_CLASSES, "select-none text-transparent")}
        >
            {parts.map((part, index) => (
                <span
                    key={index}
                    data-compare-word={part.kind === "same" ? undefined : part.kind}
                    className={MARK_CLASSES[part.kind]}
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
