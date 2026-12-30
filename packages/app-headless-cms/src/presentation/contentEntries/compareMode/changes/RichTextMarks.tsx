import React from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import type { IRichTextMarks } from "./richTextDiff.js";
import { LAYER_CLASSES } from "./markStyles.js";
import { drawMarks } from "./richTextMarksLayer.js";
import { editorText } from "./richTextMarksLayer.js";

interface RichTextMarksProps {
    marks: IRichTextMarks;
}

/**
 * Colours the changed words of a rich text field over its own editor. It goes next to the editor,
 * in an element that is `relative`. The editor's text is on the page, so the browser tells where
 * each word is, and a box is drawn there. The editor's elements and state are not touched.
 *
 * The form gets typed text only after a pause. Until then the boxes move along with their words.
 *
 * The CSS Custom Highlight API is not used: Safari does not paint its marks on text that cannot be
 * selected, which is all text in the `inert` baseline (https://webkit.org/b/278455).
 */
export const RichTextMarks = ({ marks }: RichTextMarksProps) => {
    const layerRef = useRef<HTMLDivElement>(null);
    /** The editor that has shown the text of its marks. Only then can the marks follow typing. */
    const matchedRef = useRef<HTMLElement | null>(null);

    useLayoutEffect(() => {
        const layer = layerRef.current;
        const wrapper = layer?.parentElement;
        if (!layer || !wrapper) {
            return;
        }

        let observed: HTMLElement | null = null;
        const draw = () => {
            const root = wrapper.querySelector<HTMLElement>("[data-lexical-editor]");
            // The editor can mount later, or again. An image that loads changes only its height.
            if (root !== observed) {
                if (observed) {
                    resize.unobserve(observed);
                }
                if (root) {
                    resize.observe(root);
                }
                observed = root;
            }
            if (root && matchedRef.current !== root && editorText(root) === marks.text) {
                matchedRef.current = root;
            }
            drawMarks(wrapper, root, layer, marks, !!root && matchedRef.current === root);
        };

        const resize = new ResizeObserver(draw);
        resize.observe(wrapper);
        // The editor draws its text after it mounts, and again on every edit.
        const mutation = new MutationObserver(records => {
            // The boxes are in the wrapper too. Drawing them must not draw them again.
            if (records.some(record => !layer.contains(record.target))) {
                draw();
            }
        });
        mutation.observe(wrapper, { childList: true, subtree: true, characterData: true });
        // `scroll` does not bubble, so it is caught on the way down.
        wrapper.addEventListener("scroll", draw, true);
        draw();
        return () => {
            resize.disconnect();
            mutation.disconnect();
            wrapper.removeEventListener("scroll", draw, true);
        };
    }, [marks]);

    return (
        <div
            ref={layerRef}
            aria-hidden={true}
            data-compare-rich-text-marks={true}
            className={LAYER_CLASSES}
        />
    );
};
